import { Platform } from 'react-native';

const NOAA_BASE = 'https://rapidrefresh.noaa.gov/hrrr/MPAS/';
// NOAA sends no CORS headers, so on web everything goes through the proxy in
// server/serve.js (same origin by default). Override with EXPO_PUBLIC_MPAS_BASE
// when running the Expo dev server, e.g. http://localhost:8787/noaa/
export const BASE_URL: string =
  (process.env as { EXPO_PUBLIC_MPAS_BASE?: string }).EXPO_PUBLIC_MPAS_BASE || (Platform.OS === 'web' ? '/noaa/' : NOAA_BASE);
export const DEFAULT_MODEL = 'mpas_rrfsv2b_ursa';
export const DEFAULT_DOMAIN = 'full';

export const DOMAINS: { id: string; label: string }[] = [
  { id: 'full', label: 'Full' },
  { id: 'NW', label: 'NW' },
  { id: 'NC', label: 'NC' },
  { id: 'NE', label: 'NE' },
  { id: 'SW', label: 'SW' },
  { id: 'SC', label: 'SC' },
  { id: 'SE', label: 'SE' },
  { id: 'EastCO', label: 'East CO' },
  { id: 'CentralCA', label: 'Central CA (FireWx)' },
  { id: 'SouthCA', label: 'South CA (FireWx)' },
];

export interface MPASModel {
  key: string;
  label: string;
}

export interface MPASPlot {
  name: string; // e.g. cref_full_sfc
  label: string; // e.g. composite reflectivity
  hours: number[]; // forecast hours that exist
}

export interface MPASCatalog {
  model: string;
  domain: string;
  run: string; // YYYYMMDDHH
  plots: MPASPlot[];
}

const decode = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&#160;?/g, ' ').replace(/\s+/g, ' ').trim();

export function imageUrl(model: string, run: string, domain: string, plot: string, hour: number): string {
  const fff = hour.toString().padStart(3, '0');
  return `${BASE_URL}for_web/${model}/${run}/${domain}/${plot}_f${fff}.png`;
}

export function formatRun(run: string): string {
  return `${run.slice(0, 4)}-${run.slice(4, 6)}-${run.slice(6, 8)} ${run.slice(8, 10)}Z`;
}

/** Single-model entries only (the site also lists "A / B" comparison entries). */
export function parseModels(html: string): MPASModel[] {
  const select = html.match(/<select name="dsKey"[^>]*>([\s\S]*?)<\/select>/i);
  if (!select) return [];
  const out: MPASModel[] = [];
  const re = /<option value="([^"]+)"[^>]*>([^<]*)<\/option>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(select[1]))) {
    if (!m[1].includes(':')) out.push({ key: m[1], label: decode(m[2]) });
  }
  return out;
}

export function parseCatalog(model: string, domain: string, html: string): MPASCatalog {
  const run = html.match(/runtime=(\d{10})/i)?.[1] ?? html.match(/runTime=(\d{10})/i)?.[1];
  if (!run) throw new Error('This model has no current run or no plots for this domain');

  const plots: MPASPlot[] = [];
  for (const row of html.split(/<tr[\s>]/i)) {
    const label = row.match(/<td class="fieldName">([\s\S]*?)<\/td>/i);
    if (!label) continue;
    const hours = new Set<number>();
    let name = '';
    const re = /plot_type=([^&"]+)&fcst=(\d+)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(row))) {
      if (m[1].startsWith('all')) continue; // "all forecast hours" link, not a plot
      name = m[1];
      hours.add(parseInt(m[2], 10));
    }
    if (name && hours.size) {
      plots.push({ name, label: decode(label[1]), hours: [...hours].sort((a, b) => a - b) });
    }
  }
  return { model, domain, run, plots };
}

// ---------------------------------------------------------------------------
// Be gentle with NOAA's server: one request at a time, a pause between them,
// cached answers, and back-off when it pushes back.
// ---------------------------------------------------------------------------
const MIN_GAP_MS = 750; // minimum pause between any two requests
const MAX_RETRIES = 2;
const CATALOG_TTL = 10 * 60_000;
const MODELS_TTL = 60 * 60_000;
const FOUND_TTL = 10 * 60_000;
const MISSING_TTL = 3 * 60_000;
const MIN_REFRESH_MS = 60_000; // pull-to-refresh can't re-fetch faster than this

let chain: Promise<unknown> = Promise.resolve();
let lastStart = 0;
let pausedUntil = 0;

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('aborted'));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new Error('aborted'));
    });
  });

/** Queue a request; cancelled (aborted) requests never reach the network. */
function politeFetch(url: string, init: RequestInit = {}, signal?: AbortSignal): Promise<Response> {
  const run = async (): Promise<Response> => {
    for (let attempt = 0; ; attempt++) {
      if (signal?.aborted) throw new Error('aborted');
      const wait = Math.max(lastStart + MIN_GAP_MS, pausedUntil) - Date.now();
      if (wait > 0) await sleep(wait, signal);
      lastStart = Date.now();
      const res = await fetch(url, { ...init, signal });
      if (res.status !== 429 && res.status < 500) return res;
      // Server is struggling: honour Retry-After (else exponential), for everyone.
      const retryAfter = Number(res.headers.get('retry-after'));
      const backoff = retryAfter > 0 ? retryAfter * 1000 : 5000 * 2 ** attempt;
      pausedUntil = Date.now() + Math.min(backoff, 120_000);
      if (attempt >= MAX_RETRIES) return res;
    }
  };
  const result = chain.then(run, run);
  chain = result.catch(() => undefined);
  return result;
}

const cache = new Map<string, { at: number; ttl: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

function cached<T>(key: string, ttl: number, minAge: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < Math.max(Math.min(hit.ttl, ttl), minAge)) return Promise.resolve(hit.value as T);
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;
  const p = load()
    .then(value => {
      cache.set(key, { at: Date.now(), ttl, value });
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

async function getText(url: string, signal?: AbortSignal): Promise<string> {
  let res: Response;
  try {
    res = await politeFetch(url, {}, signal);
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error(
      Platform.OS === 'web'
        ? 'Cannot reach the local server. Run `npm run start:web` on this machine'
        : 'Network error talking to NOAA'
    );
  }
  if (!res.ok) throw new Error(`NOAA returned HTTP ${res.status}`);
  return res.text();
}

export function fetchModels(): Promise<MPASModel[]> {
  return cached('models', MODELS_TTL, 0, async () => parseModels(await getText(`${BASE_URL}Welcome.cgi`)));
}

/** `force` (pull-to-refresh) is still rate-limited to once a minute. */
export function fetchCatalog(
  model: string,
  domain: string = DEFAULT_DOMAIN,
  opts: { force?: boolean; signal?: AbortSignal } = {}
): Promise<MPASCatalog> {
  const url = `${BASE_URL}Welcome.cgi?dsKey=${encodeURIComponent(model)}&domain=${encodeURIComponent(domain)}`;
  return cached(`cat:${model}:${domain}`, CATALOG_TTL, opts.force ? MIN_REFRESH_MS : 0, async () =>
    parseCatalog(model, domain, await getText(url, opts.signal))
  );
}

/**
 * The catalog page advertises plots and hours whose PNGs were never written,
 * so check which ones exist: HEAD, strictly one at a time, results reported as
 * they arrive. Stops early if the server is erroring.
 */
export async function probeHours(
  catalog: MPASCatalog,
  plot: MPASPlot,
  onFound: (hour: number) => void,
  signal?: AbortSignal
): Promise<void> {
  let failures = 0;
  for (const h of plot.hours) {
    if (signal?.aborted || failures >= 3) return;
    const url = imageUrl(catalog.model, catalog.run, catalog.domain, plot.name, h);
    try {
      const exists = await cached(`img:${url}`, FOUND_TTL, 0, async () => {
        const res = await politeFetch(url, { method: 'HEAD' }, signal);
        if (res.status >= 500 || res.status === 429) throw new Error(`HTTP ${res.status}`);
        return res.ok;
      });
      failures = 0;
      if (exists) onFound(h);
      else cache.set(`img:${url}`, { at: Date.now(), ttl: MISSING_TTL, value: false });
    } catch {
      if (signal?.aborted) return;
      failures++;
    }
  }
}

// ---------------------------------------------------------------------------
// Native thumbnails: the web build gets one-at-a-time loading from the proxy,
// but on the phone the image views hit NOAA directly, all at once. Queue them
// so each waits for the previous one to finish (or fail) plus a short pause.
// ---------------------------------------------------------------------------
const IMG_GAP_MS = 300;
let imgChain: Promise<unknown> = Promise.resolve();

/** Resolves when it is this image's turn; call the returned `done` when it loaded or failed. */
export function waitForImageTurn(signal: AbortSignal): Promise<() => void> {
  return new Promise((resolve, reject) => {
    imgChain = imgChain.then(
      () =>
        new Promise<void>(release => {
          if (signal.aborted) return release();
          let finished = false;
          const done = () => {
            if (finished) return;
            finished = true;
            setTimeout(release, IMG_GAP_MS);
          };
          signal.addEventListener('abort', done);
          setTimeout(done, 15_000); // never let one stuck image block the rest
          resolve(done);
        })
    );
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  });
}

/**
 * The catalog page can advertise a newest run whose PNGs were never written
 * (the site's own viewer says "could not display images"). Step back an hour
 * at a time, one HEAD each, to the newest earlier run that really has them.
 */
export async function findRunWithImages(
  catalog: MPASCatalog,
  plot: MPASPlot,
  maxHoursBack = 30,
  signal?: AbortSignal
): Promise<string | null> {
  const r = catalog.run;
  const t0 = Date.UTC(+r.slice(0, 4), +r.slice(4, 6) - 1, +r.slice(6, 8), +r.slice(8, 10));
  const hour = plot.hours[Math.min(3, plot.hours.length - 1)];
  for (let back = 1; back <= maxHoursBack; back++) {
    if (signal?.aborted) return null;
    const d = new Date(t0 - back * 3_600_000);
    const run = d.toISOString().replace(/\D/g, '').slice(0, 10);
    const url = imageUrl(catalog.model, run, catalog.domain, plot.name, hour);
    try {
      const exists = await cached(`img:${url}`, FOUND_TTL, 0, async () => {
        const res = await politeFetch(url, { method: 'HEAD' }, signal);
        if (res.status >= 500 || res.status === 429) throw new Error(`HTTP ${res.status}`);
        return res.ok;
      });
      if (exists) return run;
    } catch {
      if (signal?.aborted) return null;
      return null;
    }
  }
  return null;
}
