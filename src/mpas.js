export const REGIONS = [
  { id: 'conus', label: 'CONUS' },
  { id: 'alaska', label: 'Alaska' },
  { id: 'hawaii', label: 'Hawaii' },
  { id: 'prico', label: 'Puerto Rico' },
];

export const VARIABLE_GROUPS = [
  {
    label: 'Radar (simulated)',
    variables: [{ id: 'cref', label: 'Composite reflectivity' }],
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
      { id: 'dpt_2m', label: '2 m dewpoint' },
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
      { id: 'cape_sfc', label: 'Surface CAPE' },
      { id: 'cin_sfc', label: 'Surface CIN' },
      { id: 'lcl_sfc', label: 'Surface LCL' },
      { id: 'lfc_sfc', label: 'Surface LFC' },
      { id: 'uh_03', label: '0-3 km updraft helicity' },
      { id: 'uh_25', label: '0-2.5 km updraft helicity' },
    ],
  },
];

export const HOURS = Array.from({ length: 17 }, (_, index) =>
  String(index * 3).padStart(2, '0')
);

export const ALL_VARIABLES = VARIABLE_GROUPS.flatMap(group => group.variables);

export function getImageUrl({ region, variable, date, hour }) {
  return `https://rapidrefresh.noaa.gov/hrrr/MPAS/${region}/${variable}/${date}/${variable}_${region}_${date}_${hour}.png`;
}

export function getTodayUtc() {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}
