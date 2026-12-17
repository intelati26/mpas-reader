import { useSyncExternalStore } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import './style.css';
import {
  DEFAULT_DOMAIN, DEFAULT_MODEL, canShare, shareImage, DOMAINS, fetchCatalog, fetchLatestRuns, fetchModels, findRunWithFrames, formatRun, getStatus, imageUrl, noteImage, subscribeStatus, verifyRun,
} from './mpas.js';
import { BUCKETS, bucketOf, favKey } from './buckets.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = n => String(n).padStart(2, '0');

/** Valid time of forecast hour `h` of run `YYYYMMDDHH`, as { day: "Thu 17 Dec", time: "05Z" }. */
function validTime(run, h) {
  const d = new Date(Date.UTC(+run.slice(0, 4), +run.slice(4, 6) - 1, +run.slice(6, 8), +run.slice(8, 10) + h));
  return { day: `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`, time: `${pad(d.getUTCHours())}Z` };
}

/** Age and local clock time of a run 'YYYYMMDDHH' (UTC), e.g. "Thu 8 AM CST · 5 h ago". */
function runAge(run) {
  const t = Date.UTC(+run.slice(0, 4), +run.slice(4, 6) - 1, +run.slice(6, 8), +run.slice(8, 10));
  const local = new Date(t).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', timeZoneName: 'short' }).replace(',', '');
  const h = Math.max(0, Math.round((Date.now() - t) / 3600_000));
  return `${local} · ${h < 48 ? `${h} h` : `${Math.round(h / 24)} d`} ago`;
}

const loadFavs = () => { try { return new Set(JSON.parse(localStorage.getItem('mpas.favs') || '[]')); } catch { return new Set(); } };

export default function Reader() {
  const [models, setModels] = useState([]);
  const savedModel = useRef(localStorage.getItem('mpas.model')); // set once the user has picked a model themselves
  const [model, setModel] = useState(savedModel.current || DEFAULT_MODEL);
  const [domain, setDomain] = useState(DEFAULT_DOMAIN);
  const [runLabel, setRunLabel] = useState(null); // null = latest run
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState(null);
  const [plotName, setPlotName] = useState(null);
  const [hours, setHours] = useState([]);
  const [probing, setProbing] = useState(false);
  const [hour, setHour] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [favs, setFavs] = useState(loadFavs);

  useEffect(() => { fetchModels().then(setModels).catch(() => {}); }, []);

  // Optional quick check: newest run of every model (one polite request each, only when asked).
  const [latest, setLatest] = useState({});
  const [checkingAll, setCheckingAll] = useState(false);
  const checkAll = () => {
    setCheckingAll(true);
    const ctl = new AbortController();
    checkRef.current = ctl;
    fetchLatestRuns(models, domain, (key, run) => setLatest(p => ({ ...p, [key]: run })), ctl.signal)
      .finally(() => setCheckingAll(false));
  };
  const checkRef = useRef(null);

  // Never picked a model? If the starting model's newest run is stale, look at all models once and switch to the newest.
  const autoTried = useRef(false);
  useEffect(() => {
    if (autoTried.current || savedModel.current || !catalog || !models.length) return;
    autoTried.current = true;
    const t = Date.UTC(+catalog.run.slice(0, 4), +catalog.run.slice(4, 6) - 1, +catalog.run.slice(6, 8), +catalog.run.slice(8, 10));
    if (Date.now() - t < 12 * 3600_000) return;
    const ctl = new AbortController();
    checkRef.current = ctl;
    const seen = {};
    fetchLatestRuns(models, domain, (key, run) => { seen[key] = run; setLatest(p => ({ ...p, [key]: run })); }, ctl.signal).then(() => {
      if (ctl.signal.aborted) return;
      const best = Object.entries(seen).filter(([, r]) => r).sort((a, b) => b[1].localeCompare(a[1]))[0];
      if (best && best[1] > catalog.run) { setModel(best[0]); setRunLabel(null); }
    });
  }, [catalog, models]);
  useEffect(() => () => checkRef.current?.abort(), []);

  // Catalog (debounced so changing model/domain quickly doesn't queue requests).
  useEffect(() => {
    setError(null);
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetchCatalog(model, domain, runLabel, ctl.signal)
        .then(c => {
          setCatalog(c);
          setPlotName(prev => {
            const keep = prev && c.plots.find(p => favKey(p.name) === favKey(prev));
            return (keep ?? c.plots.find(p => p.name.startsWith('cref')) ?? c.plots[0])?.name ?? null;
          });
        })
        .catch(e => { if (!ctl.signal.aborted) { setCatalog(null); setError(e.message); } });
    }, 400);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [model, domain, runLabel]);

  const plot = catalog?.plots.find(p => p.name === plotName) ?? null;

  // Which frames really exist (the catalog lists PNGs that were never written).
  useEffect(() => {
    setHours([]);
    if (!catalog || !plot) { setProbing(false); return; }
    setProbing(true);
    const ctl = new AbortController();
    const t = setTimeout(() => {
      let found = 0, switched = false;
      verifyRun(catalog, plot, {
        onAll: hs => { found = hs.length; setHours(hs); },
        onFound: h => { found++; setHours(prev => [...prev, h].sort((a, b) => a - b)); },
        onMissing: h => setHours(prev => prev.filter(x => x !== h)),
        getFocus: () => hourRef.current,
        signal: ctl.signal,
      })
        .then(async () => {
          // Newest run has no images at all: switch to the newest older run that does (only when on "latest").
          if (found || ctl.signal.aborted || runLabel) return;
          const label = await findRunWithFrames(catalog, plot, ctl.signal);
          if (label && !ctl.signal.aborted) { switched = true; setRunLabel(label); }
        })
        // When switching runs, stay in "checking" until the new run's catalog arrives (no "nothing published" flash).
        .finally(() => { if (!ctl.signal.aborted && !switched) setProbing(false); });
    }, 600);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [catalog, plot]);

  // Keep the shown hour if it still exists; if it was just found missing, move to the next one (else the last).
  useEffect(() => {
    setHour(h => (hours.includes(h) ? h : h == null ? hours[0] ?? null : hours.find(x => x > h) ?? hours[hours.length - 1] ?? null));
  }, [hours]);
  const hourRef = useRef(null);
  useEffect(() => { hourRef.current = hour; }, [hour]);

  const idx = hours.indexOf(hour);
  const go = i => setHour(hours[Math.max(0, Math.min(hours.length - 1, i))]);
  const when = hour != null && catalog ? validTime(catalog.run, hour) : null;
  const src = hour != null && catalog && plot ? imageUrl(catalog.model, catalog.run, catalog.domain, plot.name, hour) : null;

  const [shareError, setShareError] = useState(null);
  const share = async () => {
    setShareError(null);
    const v = new Date(Date.UTC(+catalog.run.slice(0, 4), +catalog.run.slice(4, 6) - 1, +catalog.run.slice(6, 8), +catalog.run.slice(8, 10) + hour));
    const local = v.toLocaleString('en-US', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', timeZoneName: 'short' }).replace(',', '');
    const name = `${catalog.model}_${plot.name}_${catalog.run}_f${String(hour).padStart(3, '0')}.png`;
    try { await shareImage(src, name, `${plot.label} · ${catalog.model} · valid ${local}`); }
    catch (e) { if (!/cancel/i.test(String(e?.message ?? e))) setShareError('Could not share the image'); }
  };

  const toggleFav = name => {
    const next = new Set(favs);
    next.has(favKey(name)) ? next.delete(favKey(name)) : next.add(favKey(name));
    setFavs(next);
    localStorage.setItem('mpas.favs', JSON.stringify([...next]));
  };

  return (
    <div className="app">
      <header>
        <h1>MPAS Reader</h1>
        <div className="sub">{catalog ? `RUN ${formatRun(catalog.run)}` : 'NOAA RAPID REFRESH'}</div>
        <div className="row">
          <select value={model} onChange={e => { savedModel.current = e.target.value; localStorage.setItem('mpas.model', e.target.value); setModel(e.target.value); setRunLabel(null); }} aria-label="Model">
            {(models.length ? models : [{ key: DEFAULT_MODEL, label: DEFAULT_MODEL }]).map(m => (
              <option key={m.key} value={m.key}>
                {m.label}{m.key in latest ? ` — ${latest[m.key] ? runAge(latest[m.key]) : 'no run'}` : ''}
              </option>
            ))}
          </select>
          <button disabled={checkingAll || !models.length} onClick={checkAll} title="Look up the newest run of every model">
            {checkingAll ? 'Checking…' : 'Latest runs'}
          </button>
          <select value={runLabel ?? catalog?.runs.find(r => r.selected)?.label ?? ''} onChange={e => setRunLabel(e.target.value)}
            disabled={!catalog?.runs.length} aria-label="Run">
            {(catalog?.runs ?? []).slice(0, 80).map(r => <option key={r.run} value={r.label}>{r.label}</option>)}
          </select>
          <select value={domain} onChange={e => setDomain(e.target.value)} aria-label="Domain">
            {(catalog?.domains?.length ? catalog.domains : DOMAINS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <button className="primary" disabled={!catalog} onClick={() => setPickerOpen(true)}>{plot ? plot.label : 'Product'} ▾</button>
        </div>
      </header>

      <div className="viewer">
        {src ? (
          <img key={src} src={src} alt={plot.label}
            onLoad={() => noteImage(catalog.model, catalog.run, catalog.domain, plot.name, hour, true)}
            onError={() => { noteImage(catalog.model, catalog.run, catalog.domain, plot.name, hour, false); setHours(prev => prev.filter(x => x !== hour)); }} />
        ) : (
          <div className="note">
            {error ? `${error}.` : !catalog ? 'Loading…' : probing ? 'Checking which images NOAA has published…'
              : "NOAA hasn't published any images for this product yet. Try another product, domain or model."}
          </div>
        )}
      </div>

      {canShare() && <button className="share" disabled={!src} onClick={share}>Share image</button>}
      {shareError && <div className="status">{shareError}</div>}
      <StatusLine />

      <div className="timeline">
        <button disabled={idx <= 0} onClick={() => go(idx - 1)}>◀</button>
        <input type="range" min={0} max={Math.max(0, hours.length - 1)} value={Math.max(0, idx)} disabled={hours.length < 2}
          onChange={e => go(+e.target.value)} aria-label="Forecast time" />
        <button disabled={idx < 0 || idx >= hours.length - 1} onClick={() => go(idx + 1)}>▶</button>
        <span className="when">{when ? `${when.day} ${when.time} · f${pad(hour)}` : probing ? '…' : '—'}</span>
        <button disabled={!hours.length} onClick={() => setTimeOpen(o => !o)}>Time ▾</button>
        {timeOpen && <TimeMenu run={catalog.run} hours={hours} hour={hour} onPick={h => { setHour(h); setTimeOpen(false); }} onClose={() => setTimeOpen(false)} />}
      </div>

      {pickerOpen && catalog && (
        <ProductPicker plots={catalog.plots} current={plotName} favs={favs} onToggle={toggleFav}
          onPick={name => { setPlotName(name); setPickerOpen(false); }} onClose={() => setPickerOpen(false)} />
      )}
    </div>
  );
}

/** "Time": every valid time of the run, grouped by day, the shown one bold and scrolled into view. */
function TimeMenu({ run, hours, hour, onPick, onClose }) {
  const on = useRef(null);
  useEffect(() => { on.current?.scrollIntoView({ block: 'center' }); }, []);
  useEffect(() => {
    const esc = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  let last = '';
  return (
    <div className="menu" role="listbox">
      {hours.map(h => {
        const { day, time } = validTime(run, h);
        const header = day !== last ? <div className="day">{day}</div> : null;
        last = day;
        return (
          <div key={h}>
            {header}
            <button className={`item${h === hour ? ' on' : ''}`} ref={h === hour ? on : null} onClick={() => onPick(h)}>
              {time} · f{pad(h)}
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** Bucketed, searchable product picker with favorites on top (like simplemodelviewer's). */
function ProductPicker({ plots, current, favs, onToggle, onPick, onClose }) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const shown = plots.filter(p => !needle || p.label.toLowerCase().includes(needle) || p.name.toLowerCase().includes(needle));
    const out = [];
    const f = shown.filter(p => favs.has(favKey(p.name)));
    if (f.length) out.push(['★ Favorites', f]);
    for (const b of BUCKETS) {
      const items = shown.filter(p => bucketOf(p.name) === b);
      if (items.length) out.push([b, items]);
    }
    return out;
  }, [plots, q, favs]);

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" onClick={e => e.stopPropagation()}>
        <input autoFocus placeholder="Search products" value={q} onChange={e => setQ(e.target.value)}
          onKeyDown={e => e.key === 'Escape' && onClose()} />
        <div className="list">
          {groups.map(([title, items]) => (
            <div key={title}>
              <div className="group">{title}</div>
              {items.map(p => (
                <div className="pick" key={title + p.name}>
                  <button className={`star${favs.has(favKey(p.name)) ? ' on' : ''}`} aria-label="Favorite" onClick={() => onToggle(p.name)}>★</button>
                  <button className={`item${p.name === current ? ' on' : ''}`} onClick={() => onPick(p.name)}>{p.label}</button>
                </div>
              ))}
            </div>
          ))}
          {!groups.length && <div className="note">No products match.</div>}
        </div>
      </div>
    </div>
  );
}

/** What we're asking NOAA for, and a countdown to the next request (hidden when idle). */
function StatusLine() {
  const st = useSyncExternalStore(subscribeStatus, getStatus);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!st.until) return;
    const t = setInterval(() => tick(n => n + 1), 100);
    return () => clearInterval(t);
  }, [st.until]);
  const left = Math.max(0, st.until - Date.now());
  if (!st.label && !left) return <div className="status" aria-live="polite" />;
  const wait = left
    ? st.backoff ? ` · NOAA asked us to slow down, retrying in ${Math.ceil(left / 1000)} s` : ` · next request in ${(left / 1000).toFixed(1)} s`
    : '';
  return <div className="status active" aria-live="polite"><span className="dot" />{st.label || 'Waiting'}{wait}</div>;
}
