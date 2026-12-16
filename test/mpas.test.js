import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CYCLE_HOURS,
  getImageUrl,
  getVariableGroupsForRegion,
  HOURS,
  isVariableAvailableForRegion,
  MODELS,
  REGIONS,
} from '../src/mpas.js';

test('builds the NOAA MPAS URL format shown for the selected model cycle', () => {
  assert.equal(
    getImageUrl({
      model: 'mpas_physics_dev2_jet',
      region: 'NC',
      variable: 'cref',
      date: '20261216',
      cycle: '06',
      hour: '18',
    }),
    'https://rapidrefresh.noaa.gov/hrrr/MPAS/for_web/mpas_physics_dev2_jet/2026121606/NC/cref_NC_sfc_f018.png'
  );
});

test('builds the East CO 1 km reflectivity URL using its published path tokens', () => {
  assert.equal(
    getImageUrl({
      model: 'mpas_physics_dev2_jet',
      region: 'East_CO',
      variable: '1ref',
      date: '20261216',
      cycle: '06',
      hour: '20',
    }),
    'https://rapidrefresh.noaa.gov/hrrr/MPAS/for_web/mpas_physics_dev2_jet/2026121606/EastCO/1ref_EastCO_1000m_f020.png'
  );
  assert.equal(isVariableAvailableForRegion('1ref', 'East_CO'), true);
  assert.equal(isVariableAvailableForRegion('1ref', 'NW'), false);
  assert.ok(getVariableGroupsForRegion('East_CO').some(group =>
    group.variables.some(product => product.id === '1ref')
  ));
});

test('builds and offers the 1 km reflectivity URL for NC', () => {
  assert.equal(
    getImageUrl({
      model: 'mpas_physics_dev1_jet',
      region: 'NC',
      variable: '1ref',
      date: '20261216',
      cycle: '06',
      hour: '18',
    }),
    'https://rapidrefresh.noaa.gov/hrrr/MPAS/for_web/mpas_physics_dev1_jet/2026121606/NC/1ref_NC_1000m_f018.png'
  );
  assert.equal(isVariableAvailableForRegion('1ref', 'NC'), true);
});

test('uses lowercase full in the NOAA region path', () => {
  assert.equal(
    getImageUrl({
      model: 'mpas_physics_dev1_jet',
      region: 'Full',
      variable: 'cref',
      date: '20261216',
      cycle: '06',
      hour: '00',
    }),
    'https://rapidrefresh.noaa.gov/hrrr/MPAS/for_web/mpas_physics_dev1_jet/2026121606/full/cref_full_sfc_f000.png'
  );
});

test('uses NOAA dewpoint filename and level tokens', () => {
  assert.equal(
    getImageUrl({
      model: 'mpas_physics_dev2_jet',
      region: 'NC',
      variable: 'dpt_2m',
      date: '20261216',
      cycle: '06',
      hour: '00',
    }),
    'https://rapidrefresh.noaa.gov/hrrr/MPAS/for_web/mpas_physics_dev2_jet/2026121606/NC/dewp_NC_2m_f000.png'
  );
});

test('uses the NOAA surface CAPE filename token', () => {
  assert.equal(
    getImageUrl({
      model: 'mpas_physics_dev2_jet',
      region: 'NC',
      variable: 'cape_sfc',
      date: '20261216',
      cycle: '06',
      hour: '00',
    }),
    'https://rapidrefresh.noaa.gov/hrrr/MPAS/for_web/mpas_physics_dev2_jet/2026121606/NC/cape_NC_sfc_f000.png'
  );
});

test('offers both MPAS jet model variants', () => {
  assert.deepEqual(MODELS.map(model => model.id), [
    'mpas_physics_dev2_jet',
    'mpas_physics_dev1_jet',
  ]);
});

test('offers the NOAA regions and supported six-hour cycle choices', () => {
  assert.deepEqual(REGIONS.map(region => region.id), [
    'Full',
    'NW',
    'NC',
    'NE',
    'SW',
    'SC',
    'SE',
    'East_CO',
  ]);
  assert.deepEqual(CYCLE_HOURS, ['00', '06', '12', '18']);
});

test('lists all forecast hours from F00 to F48 in one-hour steps', () => {
  assert.equal(HOURS.length, 49);
  assert.equal(HOURS[0], '00');
  assert.equal(HOURS.at(-1), '48');
  assert.ok(HOURS.every((hour, index) => Number(hour) === index));
});
