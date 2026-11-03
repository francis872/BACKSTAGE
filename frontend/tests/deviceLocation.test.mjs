import test from 'node:test';
import assert from 'node:assert/strict';
import { deviceTerritory, requestDeviceLocation } from '../src/lib/deviceLocation.mjs';

test('device location retains exact longitude/latitude, zero coordinates and supplied accuracy without inventing a municipality', () => {
  const actual=deviceTerritory({coords:{latitude:0,longitude:0,accuracy:14},timestamp:0});
  assert.deepEqual(actual.geometry.coordinates,[0,0]);assert.equal(actual.accuracyM,14);assert.equal(actual.capturedAt,'1970-01-01T00:00:00.000Z');
  assert.equal(actual.city,undefined);assert.equal(actual.municipality,undefined);assert.equal(actual.source,'device');
  const incomplete=deviceTerritory({coords:{latitude:6.2,longitude:-75.5}});assert.equal(incomplete.accuracyM,undefined);assert.equal(incomplete.capturedAt,undefined);
  for(const coords of [{latitude:null,longitude:0},{latitude:91,longitude:0},{latitude:0,longitude:181},{latitude:NaN,longitude:0}])assert.throws(()=>deviceTerritory({coords}),/coordenadas/);
});

test('cancelled device requests ignore late coordinates and permission callbacks, preserving the selected territory', () => {
  let success,error;const positions=[],errors=[];
  const geolocation={getCurrentPosition(onSuccess,onError){success=onSuccess;error=onError;}};
  const cancel=requestDeviceLocation(geolocation,p=>positions.push(p),e=>errors.push(e));cancel();
  success({coords:{latitude:5,longitude:-76},timestamp:0});error({code:1,message:'private native detail'});
  assert.deepEqual(positions,[]);assert.deepEqual(errors,[]);
});

test('a denied, unavailable or malformed device location never emits replacement coordinates', () => {
  const positions=[],errors=[];
  requestDeviceLocation({getCurrentPosition(_success,error){error({code:1,message:'private native detail'});}},p=>positions.push(p),e=>errors.push(e));
  requestDeviceLocation({getCurrentPosition(success){success({coords:{latitude:200,longitude:0}});}},p=>positions.push(p),e=>errors.push(e));
  requestDeviceLocation(null,p=>positions.push(p),e=>errors.push(e));
  assert.deepEqual(positions,[]);assert.equal(errors.length,3);assert.match(errors[0],/No se concedió/);assert(!errors.join(' ').includes('private native detail'));
});
