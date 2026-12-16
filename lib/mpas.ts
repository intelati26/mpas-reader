export const BASE_URL = 'https://rapidrefresh.noaa.gov/hrrr/MPAS/';
export const DEFAULT_MODEL = 'mpas_rrfsv2b_ursa';
const DOMAIN = 'full';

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
  run: string; // YYYYMMDDHH
  plots: MPASPlot[];
}

const decode = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&#160;?/g, ' ').replace(/\s+/g, ' ').trim();

export function imageUrl(model: string, run: string, plot: string, hour: number): string {
  const fff = hour.toString().padStart(3, '0');
  return `${BASE_URL}for_web/${model}/${run}/${DOMAIN}/${plot}_f${fff}.png`;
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

export function parseCatalog(model: string, html: string): MPASCatalog {
  const run = html.match(/runtime=(\d{10})/i)?.[1] ?? html.match(/runTime=(\d{10})/i)?.[1];
  if (!run) throw new Error('No forecast run found on the MPAS page');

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
  return { model, run, plots };
}

async function getText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`NOAA returned HTTP ${res.status}`);
  return res.text();
}

export async function fetchModels(): Promise<MPASModel[]> {
  return parseModels(await getText(`${BASE_URL}Welcome.cgi`));
}

export async function fetchCatalog(model: string): Promise<MPASCatalog> {
  return parseCatalog(model, await getText(`${BASE_URL}Welcome.cgi?dsKey=${encodeURIComponent(model)}`));
}
