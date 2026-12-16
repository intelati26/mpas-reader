// Serves the Expo web export (dist/) and proxies /noaa/* to NOAA, which sends
// no CORS headers. Node built-ins only.
//   npm run start:web   -> http://localhost:8787
//
// SELF-SERVE ONLY: each person runs this on their own machine so NOAA sees one
// polite client per user. It binds to 127.0.0.1 and refuses other Host headers
// and cross-site origins. Hosting one copy for many people would funnel them all
// through a single IP, which is exactly what this project avoids.
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8787;
const HOST = process.env.HOST || '127.0.0.1';
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const DIST = path.join(__dirname, '..', 'dist');
const UPSTREAM = 'rapidrefresh.noaa.gov';
const PREFIX = '/noaa/';
const UPSTREAM_PATH = '/hrrr/MPAS/';
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.ttf': 'font/ttf', '.woff2': 'font/woff2',
};

// --- Be gentle with NOAA: one upstream request at a time, a pause between them,
// cached + de-duplicated answers, and back-off when it pushes back. ----------
const UP = new URL(process.env.MPAS_UPSTREAM || 'https://rapidrefresh.noaa.gov');
const MIN_GAP_MS = Number(process.env.MIN_GAP_MS || 750);
const MAX_CACHE = 300;
const TTL = { ok: 5 * 60_000, html: 5 * 60_000, missing: 2 * 60_000 };
const cache = new Map(); // key -> { exp, status, headers, body }
const inflight = new Map(); // key -> Promise<entry>
let chain = Promise.resolve();
let lastStart = 0;
let pausedUntil = 0;

const sleep = ms => new Promise(r => setTimeout(r, ms));

function fetchUpstream(method, pathAndQuery) {
  return new Promise((resolve, reject) => {
    const lib = UP.protocol === 'http:' ? http : https;
    const up = lib.request(
      { host: UP.hostname, port: UP.port || undefined, path: pathAndQuery, method, headers: { 'user-agent': 'mpas-reader (polite proxy)' } },
      r => {
        const chunks = [];
        r.on('data', c => chunks.push(c));
        r.on('end', () => resolve({ status: r.statusCode || 502, headers: r.headers, body: Buffer.concat(chunks) }));
        r.on('error', reject);
      }
    );
    up.setTimeout(20000, () => up.destroy(new Error('timeout')));
    up.on('error', reject);
    up.end();
  });
}

function schedule(task) {
  const run = async () => {
    const wait = Math.max(lastStart + MIN_GAP_MS, pausedUntil) - Date.now();
    if (wait > 0) await sleep(wait);
    lastStart = Date.now();
    return task();
  };
  const result = chain.then(run, run);
  chain = result.catch(() => undefined);
  return result;
}

function getEntry(method, pathAndQuery) {
  const key = method + ' ' + pathAndQuery;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return Promise.resolve(hit);
  if (Date.now() < pausedUntil) {
    // Upstream asked us to back off: don't even queue, tell the client to wait.
    return Promise.resolve({ status: 503, headers: { 'retry-after': String(Math.ceil((pausedUntil - Date.now()) / 1000)) }, body: Buffer.alloc(0), exp: 0 });
  }
  if (inflight.has(key)) return inflight.get(key);
  const p = schedule(() => fetchUpstream(method, pathAndQuery))
    .then(e => {
      if (e.status === 429 || e.status >= 500) {
        const ra = Number(e.headers['retry-after']);
        pausedUntil = Date.now() + Math.min((ra > 0 ? ra : 30) * 1000, 120000);
        return { ...e, exp: 0 };
      }
      const isHtml = /html/.test(String(e.headers['content-type']));
      const entry = { ...e, exp: Date.now() + (e.status === 200 ? (isHtml ? TTL.html : TTL.ok) : TTL.missing) };
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
      cache.set(key, entry);
      return entry;
    })
    .catch(() => ({ status: 502, headers: {}, body: Buffer.alloc(0), exp: 0 }))
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

async function proxy(req, res) {
  // Only GET/HEAD, only under /hrrr/MPAS/ (no open proxy).
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end();
  }
  const target = new URL(UPSTREAM_PATH + req.url.slice(PREFIX.length), UP);
  if (!target.pathname.startsWith(UPSTREAM_PATH)) {
    res.writeHead(400);
    return res.end('bad path');
  }
  const e = await getEntry(req.method, target.pathname + target.search);
  const headers = {
    'content-type': e.headers['content-type'] || 'application/octet-stream',
    'content-length': e.body.length || e.headers['content-length'] || 0,
    'cache-control': 'public, max-age=60',
  };
  // Only the user's own local pages (e.g. the Expo dev server) may read this.
  if (LOCAL_ORIGIN.test(req.headers.origin || '')) headers['access-control-allow-origin'] = req.headers.origin;
  if (e.headers['retry-after']) headers['retry-after'] = e.headers['retry-after'];
  res.writeHead(e.status, headers);
  res.end(req.method === 'HEAD' ? undefined : e.body);
}

function serveStatic(req, res) {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  let file = path.join(DIST, path.normalize(rel));
  if (!file.startsWith(DIST)) {
    res.writeHead(403);
    return res.end();
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  if (!fs.existsSync(file)) {
    res.writeHead(500);
    return res.end('dist/ missing: run `npm run build:web` first');
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

http
  .createServer((req, res) => {
    // Blocks DNS-rebinding and anyone else reaching this machine's proxy.
    if (!LOCAL_HOST.test(req.headers.host || '')) {
      res.writeHead(421);
      return res.end('local use only');
    }
    return req.url.startsWith(PREFIX) ? proxy(req, res) : serveStatic(req, res);
  })
  .listen(PORT, HOST, () => {
    console.log(`MPAS Reader on http://localhost:${PORT}${LOCAL_HOST.test(HOST) ? ' (local only)' : ''}`);
    if (!LOCAL_HOST.test(HOST)) {
      console.warn('WARNING: HOST is not loopback. Everyone using this server shares one IP towards NOAA.');
    }
  });
