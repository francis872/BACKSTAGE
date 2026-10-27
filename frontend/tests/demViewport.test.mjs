import test from 'node:test';
import assert from 'node:assert/strict';
import { demViewport, combineDemSurfaces } from '../src/lib/demViewport.mjs';

test('regional camera bounds preserve CRS84 axis order and exact source coordinates', () => {
  assert.deepEqual(demViewport([-74.2, 4.5, -74, 4.8]), { boxes: [[-74.2, 4.5, -74, 4.8]], coverage: 'full' });
});
test('actual Mercator and globe polar bounds are clipped to the DEM contract', () => {
  assert.deepEqual(demViewport([-80, 49, 80, 85.051129]), { boxes: [[-80, 49, 80, 85]], coverage: 'latitude_clipped' });
  assert.deepEqual(demViewport([-180, -61, 180, 90]), { boxes: [[-180, -61, 180, 85]], coverage: 'latitude_clipped' });
  assert.deepEqual(demViewport([-180, -90, 180, 90]).boxes, [[-180, -85, 180, 85]]);
});
test('wrapped and unwrapped antimeridian cameras keep both hemispheres without covering Greenwich', () => {
  for (const bounds of [[170,-10,190,10],[170,-10,-170,10],[-190,-10,-170,10]]) {
    assert.deepEqual(demViewport(bounds).boxes, [[170,-10,180,10],[-180,-10,-170,10]]);
  }
  assert.throws(() => demViewport([530,-10,550,10]), TypeError);
});
test('polar-only coverage produces no provider request or fabricated grid', () => {
  const result = demViewport([-20,86,20,90]);
  assert.deepEqual(result.boxes, []); assert.equal(result.coverage, 'outside_dem_coverage');
});
test('invalid, projected, empty, and reversed latitude bounds are rejected', () => {
  for (const b of [[],[0,0,1],[0,0,1,NaN],[0,0,0,1],[0,5,1,4],[0,-91,1,1],[500000,4649776,501000,4650776],['0',0,1,1]]) assert.throws(() => demViewport(b), TypeError);
});
test('split surfaces retain two independent matrices and the true range of both parts', () => {
  const viewport = demViewport([170,-10,-170,10]);
  const parts = [{ bbox: viewport.boxes[0], dataMode:'dem', source:{name:'Declared unit fixture'}, resolution:2, elevation:[[10,20],[20,30]], statistics:{minElevation:10,maxElevation:30} }, { bbox:viewport.boxes[1], dataMode:'dem', resolution:2, elevation:[[-5,2],[2,3]], statistics:{minElevation:-5,maxElevation:3} }];
  const result = combineDemSurfaces(parts, viewport);
  assert.deepEqual(result.statistics,{minElevation:-5,maxElevation:30,relief:35});
  assert.equal(result.parts,parts); assert(!Object.hasOwn(result,'elevation')); assert(!Object.hasOwn(result,'bbox'));
  assert.throws(() => combineDemSurfaces([parts[0]],viewport));
});
