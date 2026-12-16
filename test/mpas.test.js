import assert from 'node:assert/strict';
import test from 'node:test';
import { getImageUrl, HOURS } from '../src/mpas.js';

test('builds a NOAA MPAS image URL for the selected forecast', () => {
  assert.equal(
    getImageUrl({ region: 'conus', variable: 'cref', date: '20261216', hour: '09' }),
    'https://rapidrefresh.noaa.gov/hrrr/MPAS/conus/cref/20261216/cref_conus_20261216_09.png'
  );
});

test('lists all forecast hours from F00 to F48 in three-hour steps', () => {
  assert.equal(HOURS.length, 17);
  assert.equal(HOURS[0], '00');
  assert.equal(HOURS.at(-1), '48');
  assert.ok(HOURS.every(hour => Number(hour) % 3 === 0));
});
