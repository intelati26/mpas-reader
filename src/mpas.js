// NOAA MPAS catalog + PNG helpers. Deliberately gentle with NOAA's server:
// one request at a time, a pause between them, cached answers, back-off.
// Each installed app talks to NOAA from the user's own IP (no shared backend).

const NOAA = 'https://rapidrefresh.noaa.gov/hrrr/MPAS/';
export const DEFAULT_MODEL = 'mpas_rrfsv2b_ursa';
export const DEFAULT_DOMAIN = 'full';
export const DOMAINS = [
  ['full', 'Full'], ['NW', 'NW'], ['NC', 'NC'], ['NE', 'NE'], ['SW', 'SW'], ['SC', 'SC'], ['SE', 'SE'],
  ['EastCO', 'East CO'], ['CentralCA', 'Central CA (FireWx)'], ['SouthCA', 'South CA (FireWx)'],
];

const tauri = () => typeof window !== 'undefined' && !!window.__TAURI_INTERNALS__;
const capacitor = () => typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();
// In a plain browser NOAA's missing CORS headers block us, so `npm run dev` proxies /noaa.
export const baseUrl = () => (tauri() || capacitor() ? NOAA : '/noaa/');

let tauriFetch;
async function rawFetch(url, init) {
  if (tauri()) {
    tauriFetch ??= (await import('@tauri-apps/plugin-http')).fetch;
    return tauriFetch(url, init);
  }
  return fetch(url, init); // Capacitor patches fetch natively (CapacitorHttp)
}

export const imageUrl = (model, run, domain, plot, hour) =>
  `${baseUrl()}for_web/${model}/${run}/${domain}/${plot}_f${String(hour).padStart(3, '0')}.png`;
export const formatRun = run => `${run.slice(0, 4)}-${run.slice(4, 6)}-${run.slice(6, 8)} ${run.slice(8, 10)}Z`;

/** Android only: hand the PNG to the system share sheet (which also covers "save to Files"). */
export const canShare = capacitor;
export async function shareImage(url, filename, text) {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  setActivity('Preparing the image to share');
  try {
    // Native download (no browser CORS); the file goes to the app's cache, which the share sheet can read.
    // Same polite queue as every other NOAA request, and a frame shared before is reused, not fetched again.
    const have = await Filesystem.stat({ path: filename, directory: Directory.Cache }).then(() => true, () => false);
    if (!have) await queue(async () => { await gate(); await Filesystem.downloadFile({ url, path: filename, directory: Directory.Cache }); });
    const { uri } = await Filesystem.getUri({ path: filename, directory: Directory.Cache }); // file:// URI, which Share requires
    await Share.share({ title: filename, text, files: [uri], dialogTitle: 'Share image' });
  } finally {
    setActivity('');
  }
}

const decode = s => s.replace(/&amp;/g, '&').replace(/&#160;?/g, ' ').replace(/\s+/g, ' ').trim();

/** Single-model entries only (the site also lists "A / B" comparison entries). */
export function parseModels(html) {
  const select = html.match(/<select name="dsKey"[^>]*>([\s\S]*?)<\/select>/i);
  if (!select) return [];
  return [...select[1].matchAll(/<option value="([^"]+)"[^>]*>([^<]*)<\/option>/gi)]
    .filter(m => !m[1].includes(':'))
    .map(m => ({ key: m[1], label: decode(m[2]) }));
}

const MON = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

/** The page's "Date" list, newest first: [{ label: '16 Dec 2026 - 02Z', run: '2026121602', selected }]. */
export function parseRuns(html) {
  const select = html.match(/<select name="run_time"[^>]*>([\s\S]*?)<\/select>/i);
  if (!select) return [];
  const out = [];
  for (const m of select[1].matchAll(/<option( selected)?[^>]*>([^<]*)<\/option>/gi)) {
    const label = decode(m[2]);
    const d = label.match(/^(\d{1,2}) (\w{3}) (\d{4}) - (\d{2})Z$/);
    if (d && MON[d[2]]) out.push({ label, run: `${d[3]}${MON[d[2]]}${d[1].padStart(2, '0')}${d[4]}`, selected: !!m[1] });
  }
  return out;
}

/** The page's "Domain" list: [['full', 'Full'], ['NW', 'NW'], ...]; empty if the page has none. */
export function parseDomains(html) {
  const select = html.match(/<select name="domain"[^>]*>([\s\S]*?)<\/select>/i);
  if (!select) return [];
  return [...select[1].matchAll(/<option value="([^"]+)"[^>]*>([^<]*)<\/option>/gi)].map(m => [m[1], decode(m[2])]);
}

export function parseCatalog(model, domain, html) {
  const run = html.match(/runtime=(\d{10})/i)?.[1] ?? html.match(/runTime=(\d{10})/i)?.[1];
  if (!run) throw new Error('This model has no current run or no plots for this domain');
  const plots = [];
  for (const row of html.split(/<tr[\s>]/i)) {
    const label = row.match(/<td class="fieldName">([\s\S]*?)<\/td>/i);
    if (!label) continue;
    const hours = new Set();
    let name = '';
    for (const m of row.matchAll(/plot_type=([^&"]+)&fcst=(\d+)/gi)) {
      if (m[1].startsWith('all')) continue; // "all forecast hours" link, not a plot
      name = m[1];
      hours.add(parseInt(m[2], 10));
    }
    if (name && hours.size) plots.push({ name, label: decode(label[1]), hours: [...hours].sort((a, b) => a - b) });
  }
  return { model, domain, run, plots, runs: parseRuns(html), domains: parseDomains(html) };
}

// ---- polite request layer ----------------------------------------------
const MIN_GAP_MS = 500;
const MAX_RETRIES = 2;
// Some models only publish every 6th hour (f000, f006, ...): up to 5 misses in a row are normal between real
// frames, so 6 in a row after a found frame means the run has ended. With nothing found yet, f000 can be missing
// and f006 present, so allow 7 (f000-f006).
export const MAX_MISS_AFTER_FOUND = 6;
export const MAX_MISS_AT_START = 7;
let chain = Promise.resolve();
let lastStart = 0;
let pausedUntil = 0;

// ---- user-visible status: what we're asking NOAA for, and how long until the next request ----------
let status = { label: '', until: 0, backoff: false };
const listeners = new Set();
const emit = patch => { status = { ...status, ...patch }; listeners.forEach(f => f()); };
export const subscribeStatus = f => { listeners.add(f); return () => listeners.delete(f); };
export const getStatus = () => status;
/** Describe the current activity ('' = idle). */
export const setActivity = label => { if (status.label !== label) emit({ label }); };

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('aborted'));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); reject(new Error('aborted')); });
  });

/** Wait our turn (minimum gap, any back-off pause), then mark a request as started. */
async function gate(signal) {
  if (signal?.aborted) throw new Error('aborted');
  const wait = Math.max(lastStart + MIN_GAP_MS, pausedUntil) - Date.now();
  if (wait > 0) {
    emit({ until: Date.now() + wait, backoff: pausedUntil > lastStart + MIN_GAP_MS });
    try { await sleep(wait, signal); } finally { emit({ until: 0, backoff: false }); }
  }
  lastStart = Date.now();
}

function queue(run) {
  const result = chain.then(run, run);
  chain = result.catch(() => undefined);
  return result;
}

function politeFetch(url, init = {}, signal) {
  const run = async () => {
    for (let attempt = 0; ; attempt++) {
      await gate(signal);
      const res = await rawFetch(url, { ...init, signal });
      if (res.status !== 429 && res.status < 500) return res;
      const retryAfter = Number(res.headers.get('retry-after'));
      pausedUntil = Date.now() + Math.min(retryAfter > 0 ? retryAfter * 1000 : 5000 * 2 ** attempt, 120000);
      if (attempt >= MAX_RETRIES) return res;
    }
  };
  return queue(run);
}

/** Does this PNG load? Same mechanism as showing it, so it works the same on every platform. */
function politeImageExists(url, signal) {
  return queue(async () => {
    await gate(signal);
    return new Promise((resolve, reject) => {
      const img = new Image();
      const done = ok => { signal?.removeEventListener('abort', onAbort); img.onload = img.onerror = null; resolve(ok); };
      // Abort rejects (never resolves false) so a cancelled check isn't cached as "missing".
      const onAbort = () => { img.onload = img.onerror = null; img.src = ''; reject(new Error('aborted')); };
      signal?.addEventListener('abort', onAbort);
      img.onload = () => done(true);
      img.onerror = () => done(false);
      img.src = url;
    });
  });
}

const cache = new Map();
const inflight = new Map();
function cached(key, ttl, load) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return Promise.resolve(hit.value);
  if (inflight.has(key)) return inflight.get(key);
  const p = load()
    .then(value => { cache.set(key, { at: Date.now(), ttl, value }); return value; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

async function getText(url, signal) {
  let res;
  try {
    res = await politeFetch(url, {}, signal);
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error('Could not reach NOAA');
  }
  if (!res.ok) throw new Error(`NOAA returned HTTP ${res.status}`);
  return res.text();
}

export const fetchModels = () =>
  cached('models', 60 * 60_000, async () => parseModels(await getText(`${baseUrl()}Welcome.cgi`)));

/** `runLabel` is a label from the run list (e.g. '16 Dec 2026 - 02Z'); omit for the latest run. */
export const fetchCatalog = (model, domain = DEFAULT_DOMAIN, runLabel = null, signal, activity = 'Loading the product list from NOAA') =>
  cached(`cat:${model}:${domain}:${runLabel}`, 10 * 60_000, async () => {
    setActivity(activity);
    const q = `dsKey=${encodeURIComponent(model)}&domain=${encodeURIComponent(domain)}` + (runLabel ? `&run_time=${encodeURIComponent(runLabel)}` : '');
    try {
      return parseCatalog(model, domain, await getText(`${baseUrl()}Welcome.cgi?${q}`, signal));
    } finally {
      setActivity('');
    }
  });

/**
 * Newest advertised run of every model, one catalog page each (the same polite queue and 10-minute cache the
 * reader uses, so re-checking costs nothing). Reports each model as it arrives: run 'YYYYMMDDHH', or null when
 * the model has no current run. This is what NOAA advertises; the frames themselves are checked on opening.
 */
export async function fetchLatestRuns(models, domain, onResult, signal) {
  for (let i = 0; i < models.length; i++) {
    if (signal?.aborted) return;
    try {
      const c = await fetchCatalog(models[i].key, domain, null, signal, `Checking newest run (${i + 1} of ${models.length}): ${models[i].label}`);
      onResult(models[i].key, c.run);
    } catch (e) {
      if (signal?.aborted) return;
      onResult(models[i].key, null);
    }
  }
}

/**
 * The catalog lists PNGs that were never written (and the real ones are sparse, e.g. f008 and f018 but not
 * f009), so try loading each frame, one at a time, reporting each hour as it is confirmed.
 * The browser keeps what it loaded, so showing a found frame costs no second download.
 */
export async function probeHours(catalog, plot, onFound, signal) {
  try {
    await probeAll(catalog, plot, onFound, signal);
  } finally {
    setActivity('');
  }
}

async function probeAll(catalog, plot, onFound, signal) {
  let n = 0, found = 0, miss = 0;
  for (const h of plot.hours) {
    if (signal?.aborted) return;
    if (miss >= (found ? MAX_MISS_AFTER_FOUND : MAX_MISS_AT_START)) return; // run has ended / nothing here
    setActivity(`Checking f${String(h).padStart(3, '0')} (${++n} of ${plot.hours.length}) · ${found} ready to view, keep browsing`);
    const url = imageUrl(catalog.model, catalog.run, catalog.domain, plot.name, h);
    let exists;
    try {
      exists = await cached(`img:${url}`, 10 * 60_000, () => politeImageExists(url, signal));
    } catch {
      return; // aborted
    }
    if (exists) { found++; miss = 0; onFound(h); }
    else { miss++; cache.set(`img:${url}`, { at: Date.now(), ttl: 3 * 60_000, value: false }); }
  }
}

/**
 * The newest run on the catalog page can have no PNGs at all (NOAA's own viewer then says "could not display
 * images"). Walk back through the page's run list, newest first, and return the label of the first older run
 * that has a frame for this product. One frame per run, one request at a time.
 */
export async function findRunWithFrames(catalog, plot, signal, maxRuns = 30) {
  const i = Math.max(0, catalog.runs.findIndex(r => r.run === catalog.run));
  // One frame per run keeps this to at most ~30 requests (the run list is hourly; the newest run with images
  // can be a dozen runs back).
  const probe = [3, 6, 1].filter(h => plot.hours.includes(h)).slice(0, 1);
  if (!probe.length) probe.push(plot.hours[0]);
  const older = catalog.runs.slice(i + 1, i + 1 + maxRuns);
  let k = 0;
  try {
  for (const r of older) {
    k++;
    for (const h of probe) {
      if (signal?.aborted) return null;
      setActivity(`Newest run has no images: trying ${r.label} (${k} of ${older.length})`);
      const url = imageUrl(catalog.model, r.run, catalog.domain, plot.name, h);
      try {
        if (await cached(`img:${url}`, 10 * 60_000, () => politeImageExists(url, signal))) return r.label;
      } catch {
        return null; // aborted
      }
      cache.set(`img:${url}`, { at: Date.now(), ttl: 3 * 60_000, value: false });
    }
  }
  return null;
  } finally {
    setActivity('');
  }
}

/** The displayed <img> already knows whether its frame exists: record that so no request is repeated. */
export function noteImage(model, run, domain, plotName, hour, ok) {
  const url = imageUrl(model, run, domain, plotName, hour);
  cache.set(`img:${url}`, { at: Date.now(), ttl: ok ? 10 * 60_000 : 3 * 60_000, value: ok });
}

/**
 * Check the FIRST hour only. If it exists, assume the run is real: report every advertised hour at once
 * (`onAll`), then verify the rest in the background, nearest to what the user is looking at first
 * (`getFocus()`), reporting gaps via `onMissing`. If the first hour is missing, fall back to the full
 * one-by-one check (`onFound` per hour). Returns the number of frames believed to exist.
 */
export async function verifyRun(catalog, plot, { onAll, onFound, onMissing, getFocus, signal }) {
  const first = plot.hours[0];
  const url0 = imageUrl(catalog.model, catalog.run, catalog.domain, plot.name, first);
  setActivity(`Checking the first frame (f${String(first).padStart(3, '0')})`);
  let ok;
  try {
    ok = await cached(`img:${url0}`, 10 * 60_000, () => politeImageExists(url0, signal));
  } catch {
    setActivity('');
    return 0; // aborted
  }
  if (!ok) {
    cache.set(`img:${url0}`, { at: Date.now(), ttl: 3 * 60_000, value: false });
    await probeHours(catalog, plot, onFound, signal);
    return -1; // caller decides (it re-probed everything; it counts via onFound)
  }
  onAll(plot.hours);
  const todo = new Set(plot.hours.filter(h => h !== first));
  const known = new Map([[first, true]]); // hour -> exists, for runs of misses
  const total = todo.size;
  try {
    while (todo.size && !signal?.aborted) {
      // Frames the user is already looking at are verified by the <img> itself (noteImage): skip those.
      const focus = getFocus?.() ?? first;
      let h = null;
      for (const c of todo) {
        const u = imageUrl(catalog.model, catalog.run, catalog.domain, plot.name, c);
        const hit = cache.get(`img:${u}`);
        if (hit && Date.now() - hit.at < hit.ttl) { todo.delete(c); known.set(c, !!hit.value); if (!hit.value) onMissing(c); continue; }
        if (h === null || Math.abs(c - focus) < Math.abs(h - focus)) h = c;
      }
      if (h === null) break;
      todo.delete(h);
      setActivity(`Verifying frames in the background (${total - todo.size} of ${total}) · browse freely`);
      const url = imageUrl(catalog.model, catalog.run, catalog.domain, plot.name, h);
      let exists;
      try {
        exists = await cached(`img:${url}`, 10 * 60_000, () => politeImageExists(url, signal));
      } catch {
        return plot.hours.length; // aborted
      }
      known.set(h, !!exists);
      if (!exists) {
        cache.set(`img:${url}`, { at: Date.now(), ttl: 3 * 60_000, value: false });
        onMissing(h);
        // 6 misses in a row (as listed) means the run ends here: stop checking, and drop, the hours after them.
        const i = plot.hours.indexOf(h);
        let end = i;
        while (end + 1 < plot.hours.length && known.get(plot.hours[end + 1]) === false) end++;
        let start = i;
        while (start > 0 && known.get(plot.hours[start - 1]) === false) start--;
        if (end - start + 1 >= MAX_MISS_AFTER_FOUND) {
          for (const later of plot.hours.slice(end + 1)) {
            if (todo.delete(later)) { known.set(later, false); onMissing(later); }
          }
        }
      }
    }
  } finally {
    setActivity('');
  }
  return plot.hours.length;
}
