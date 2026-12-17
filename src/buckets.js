// Picker buckets, in order, like simplemodelviewer's product pickers.
export const BUCKETS = ['Radar', 'Storms', 'Temperature', 'Rain and snow', 'Wind', 'Moisture and pressure', 'Clouds and visibility', 'Upper air', 'Surface and soil'];

const PREFIX = {
  Radar: ['1ref', 'cref', 'mref', 'ref', 'echotop', 'vil', 'rvil'],
  Storms: ['cape', 'cin', 'li', 'lcl', 'shear', 'hlcy', 'hlcytot', 'vvort', 'hail'],
  Temperature: ['temp', 'ptmp'],
  'Rain and snow': ['weasd', 'snoliqr', 'snod', 'acsnod', 'totp', 'acpcp', 'ptyp', 'cpofp', 'acfrzr', 'acfrozr', 'ssrun'],
  Wind: ['wspeed', 'gust'],
  'Moisture and pressure': ['dewp', 'rh', 'pres', 'pwtr'],
  'Clouds and visibility': ['vis', 'cloudcover', 'cloudbase', 'ctop', 'ceil', 'ceilexp', 'ceilexp2', 'flru'],
};

/** Bucket of a plot name such as `cref_full_sfc` (second token is the domain). */
export function bucketOf(name) {
  const [prefix, , level = ''] = name.split('_');
  if (/^(250|500|700|850|925)mb$|^(mean|pw|mup)$/.test(level)) return 'Upper air';
  for (const [bucket, prefixes] of Object.entries(PREFIX)) if (prefixes.includes(prefix)) return bucket;
  return 'Surface and soil';
}

/** Domain-independent key so favorites survive a domain change: `cref_NW_sfc` -> `cref_sfc`. */
export const favKey = name => name.split('_').filter((_, i) => i !== 1).join('_');
