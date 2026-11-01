const test=require('node:test'),assert=require('node:assert/strict');
const {createOfficialLayersService}=require('../services/officialLayers.service');
const {inspectGeoJSON,relationship}=require('./geographicCoverage');
const fc={type:'FeatureCollection',features:[{type:'Feature',properties:{MpNombre:'Isolated provider fixture',Depto:'Test'},geometry:{type:'Point',coordinates:[-76.65,5.69]}}]};
test('official spatial queries use fixed URLs, declared source CRS and explicit server reprojection, with bounded cache and originals',async()=>{
 const calls=[],service=createOfficialLayersService({fetchImpl:async url=>{calls.push(new URL(url));return Response.json(String(url).includes('/query')?fc:{id:1,geometryType:'esriGeometryPolygon',sourceSpatialReference:{wkid:9377},fields:[{name:'MpNombre',alias:'Municipio'}]});}});
 const geometry={type:'Point',coordinates:[-76.65,5.69]},r=await service.query('igac-municipalities',{geometry});assert.equal(r.source.source_crs,'EPSG:9377');assert.equal(r.source.response_crs,'OGC:CRS84');assert.equal(r.source.updated_at,null);assert.equal(r.source.provider_version,null);assert.equal(calls[1].searchParams.get('geometryType'),'esriGeometryPoint');assert.equal(calls[1].searchParams.get('outSR'),'4326');assert.equal(calls[1].searchParams.get('inSR'),'4326');assert.equal(calls[1].hostname,'mapas2.igac.gov.co');assert.equal(calls[1].searchParams.get('resultRecordCount'),'100');
 const cached=await service.query('igac-municipalities',{geometry});assert.equal(cached.cache,'hit');assert.equal(cached.originalText,r.originalText);assert.equal(calls.length,2);assert(!Object.keys(cached).includes('originalText'));
 await assert.rejects(service.query('https://private.invalid',{geometry}),{statusCode:404});await assert.rejects(service.query('igac-municipalities',{bbox:[-80,-5,-60,15]}),{statusCode:422});assert.equal(calls.length,2);
});
test('official sources fail independently; an unavailable layer never creates invented attributes or prevents other layers',async()=>{
 const service=createOfficialLayersService({fetchImpl:async url=>{if(String(url).includes('/15'))return new Response('offline',{status:503});return Response.json(String(url).includes('/query')?fc:{id:String(url).includes('/25')?25:1,geometryType:'esriGeometryPolygon',sourceSpatialReference:{wkid:9377},fields:[]});}});
 const result=await service.context({type:'Point',coordinates:[-76.65,5.69]});assert.equal(result.complete,false);assert.equal(result.layers.filter(r=>r.status==='available').length,2);const failed=result.layers.find(r=>r.layer_id==='igac-roads');assert.equal(failed.status,'unavailable');assert(!failed.geojson);
});
test('a provider body interrupted after successful headers produces a specific recoverable error and is not cached',async()=>{
 let broken=true;
 const service=createOfficialLayersService({fetchImpl:async url=>String(url).includes('/query')&&broken?new Response(new ReadableStream({start(controller){controller.error(new TypeError('provider transport details must stay private'));}})):Response.json(String(url).includes('/query')?fc:{id:1,geometryType:'esriGeometryPolygon',fields:[]})});
 const input={geometry:{type:'Point',coordinates:[-76.65,5.69]}};
 await assert.rejects(service.query('igac-municipalities',input),e=>e.statusCode===503&&e.message.includes('interrumpió')&&!e.message.includes('transport details'));
 broken=false;assert.equal((await service.query('igac-municipalities',input)).cache,'miss');
});
test('coverage comes from geometry, not a provider name or active city; projected, unclosed and unknown geometries are rejected',()=>{
 const medellin=inspectGeoJSON({type:'FeatureCollection',features:[{type:'Feature',properties:{city:'Pereira',provider:'GeoMedellin'},geometry:{type:'Point',coordinates:[-75.58,6.24]}}]});assert.deepEqual(medellin.bbox,[-75.58,6.24,-75.58,6.24]);assert.equal(relationship(medellin.bbox,[-75.8,4.7,-75.5,4.9]).status,'incompatible');assert.equal(relationship(null,[0,0,1,1]).status,'coverage_unknown');assert.equal(relationship([0,0,1,1],[0,0,2,2]).status,'requires_validation');
 assert.throws(()=>inspectGeoJSON({...fc,crs:{properties:{name:'EPSG:9377'}}}),{statusCode:422});assert.throws(()=>inspectGeoJSON({type:'FeatureCollection',features:[{type:'Feature',geometry:{type:'Polygon',coordinates:[[[0,0],[1,0],[1,1],[0,1]]]},properties:{}}]}),{statusCode:422});
});
