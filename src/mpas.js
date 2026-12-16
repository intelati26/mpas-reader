export const MODELS = [
  { id: 'mpas_physics_dev2_jet', label: 'MPAS Physics dev2 Jet' },
  { id: 'mpas_physics_dev1_jet', label: 'MPAS Physics dev1 Jet' },
];

export const CYCLE_HOURS = ['00', '06', '12', '18'];

export const REGIONS = [
  { id: 'Full', code: 'full', label: 'Full' },
  { id: 'NW', label: 'NW' },
  { id: 'NC', label: 'NC' },
  { id: 'NE', label: 'NE' },
  { id: 'SW', label: 'SW' },
  { id: 'SC', label: 'SC' },
  { id: 'SE', label: 'SE' },
  { id: 'East_CO', code: 'EastCO', label: 'East CO' },
];

export const VARIABLE_GROUPS = [
  {
    label: 'Radar (simulated)',
    variables: [
      { id: 'cref', label: 'Composite reflectivity' },
      { id: '1ref', label: '1 km reflectivity', level: '1000m', regions: ['NC', 'East_CO'] },
    ],
  },
  {
    label: 'Temperature',
    variables: [
      { id: 'tmp_2m', label: '2 m temperature' },
      { id: 'tmp_500', label: '500 mb temperature' },
      { id: 'tmp_700', label: '700 mb temperature' },
      { id: 'tmp_850', label: '850 mb temperature' },
    ],
  },
  {
    label: 'Pressure and moisture',
    variables: [
      { id: 'dpt_2m', label: '2 m dewpoint', file: 'dewp', level: '2m' },
      { id: 'pwat', label: 'Precipitable water' },
      { id: 'rh_700', label: '700 mb relative humidity' },
      { id: 'rh_850', label: '850 mb relative humidity' },
      { id: 'hgt_500', label: '500 mb height' },
      { id: 'hgt_700', label: '700 mb height' },
      { id: 'hgt_850', label: '850 mb height' },
    ],
  },
  {
    label: 'Wind',
    variables: [
      { id: 'gust_sfc', label: 'Surface wind gust' },
      { id: 'wspd_10m', label: '10 m wind speed' },
      { id: 'wspd_80m', label: '80 m wind speed' },
    ],
  },
  {
    label: 'Storms',
    variables: [
      { id: 'cape_sfc', label: 'Surface CAPE', file: 'cape' },
      { id: 'cin_sfc', label: 'Surface CIN' },
      { id: 'lcl_sfc', label: 'Surface LCL' },
      { id: 'lfc_sfc', label: 'Surface LFC' },
      { id: 'uh_03', label: '0-3 km updraft helicity' },
      { id: 'uh_25', label: '0-2.5 km updraft helicity' },
    ],
  },
];

export const HOURS = Array.from({ length: 49 }, (_, index) =>
  String(index).padStart(2, '0')
);

export const ALL_VARIABLES = VARIABLE_GROUPS.flatMap(group => group.variables);

export function getVariableGroupsForRegion(region) {
  return VARIABLE_GROUPS
    .map(group => ({
      ...group,
      variables: group.variables.filter(product => !product.regions || product.regions.includes(region)),
    }))
    .filter(group => group.variables.length > 0);
}

export function isVariableAvailableForRegion(variable, region) {
  const product = ALL_VARIABLES.find(item => item.id === variable);
  return Boolean(product && (!product.regions || product.regions.includes(region)));
}

export function getImageUrl({ model, region, variable, date, cycle, hour }) {
  const runtime = `${date}${cycle}`;
  const forecastHour = String(Number(hour)).padStart(3, '0');
  const regionCode = REGIONS.find(item => item.id === region)?.code ?? region;
  const product = ALL_VARIABLES.find(item => item.id === variable);
  const variableCode = product?.file ?? variable;
  const level = product?.level ?? 'sfc';
  return `https://rapidrefresh.noaa.gov/hrrr/MPAS/for_web/${model}/${runtime}/${regionCode}/${variableCode}_${regionCode}_${level}_f${forecastHour}.png`;
}

export function getTodayUtc() {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}
