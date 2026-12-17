import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCatalog, parseModels, parseRuns } from '../src/mpas.js';
import { bucketOf, favKey } from '../src/buckets.js';

const html = `<select name="run_time"><option selected>16 Dec 2026 - 04Z</option><option>5 Dec 2026 - 00Z</option></select><select name="dsKey"><option value="a_jet" selected>A</option><option value="a_jet:b_jet">A / B</option></select>
<tr><td class="fieldName">composite reflectivity
</td><td><a href="x?runtime=2026121604&plot_type=allcref_full_sfc&fcst=000">all</a>
<a href="x?keys=a:&runtime=2026121604&plot_type=cref_full_sfc&fcst=001&x">1</a><a href="x?runtime=2026121604&plot_type=cref_full_sfc&fcst=000&x">0</a></td></tr>`;

test('parseModels skips comparison entries', () => assert.deepEqual(parseModels(html), [{ key: 'a_jet', label: 'A' }]));
test('parseCatalog reads run, plots and sorted hours', () => {
  const c = parseCatalog('a_jet', 'full', html);
  assert.equal(c.run, '2026121604');
  assert.deepEqual(c.plots, [{ name: 'cref_full_sfc', label: 'composite reflectivity', hours: [0, 1] }]);
});
test('buckets and favorite keys', () => {
  assert.equal(bucketOf('cref_full_sfc'), 'Radar');
  assert.equal(bucketOf('temp_full_850mb'), 'Upper air');
  assert.equal(bucketOf('wspeed_full_10m'), 'Wind');
  assert.equal(bucketOf('soilt_full_1m'), 'Surface and soil');
  assert.equal(favKey('cref_NW_sfc'), 'cref_sfc');
});
test('parseRuns converts labels to YYYYMMDDHH', () =>
  assert.deepEqual(parseRuns(html), [
    { label: '16 Dec 2026 - 04Z', run: '2026121604', selected: true },
    { label: '5 Dec 2026 - 00Z', run: '2026120500', selected: false },
  ]));

test('parseDomains reads the page domain list', async () => {
  const { parseDomains } = await import('../src/mpas.js');
  const html = '<select name="domain" onChange="x"><option value="full" selected>Full</option><option value="EastCO">East CO</option></select>';
  assert.deepEqual(parseDomains(html), [['full', 'Full'], ['EastCO', 'East CO']]);
  assert.deepEqual(parseDomains('<p>none</p>'), []);
});
