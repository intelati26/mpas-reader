import assert from 'node:assert/strict';
import test from 'node:test';
import { CYCLE_HOURS, getImageUrl, HOURS, MODELS, REGIONS } from '../src/mpas.js';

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

test('lists all forecast hours from F00 to F48 in three-hour steps', () => {
  assert.equal(HOURS.length, 17);
  assert.equal(HOURS[0], '00');
  assert.equal(HOURS.at(-1), '48');
  assert.ok(HOURS.every(hour => Number(hour) % 3 === 0));
});
