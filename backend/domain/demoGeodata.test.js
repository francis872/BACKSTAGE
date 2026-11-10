const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {createDemoGeodataService}=require('../services/demoGeodata.service');
const {geometryIntersects,distanceToGeometry,validateSelection}=require('./demoGeodata.contract');
const polygon=coordinates=>({type:'Polygon',coordinates});
test('public geographic adapter distinguishes holes, boundaries and crossing areas without centroid shortcuts',()=>{
 const a=polygon([[[0,0],[4,0],[4,4],[0,4],[0,0]],[[1,1],[3,1],[3,3],[1,3],[1,1]]]);
 assert.equal(geometryIntersects({type:'Point',coordinates:[2,2]},a),false);
 assert.equal(geometryIntersects({type:'Point',coordinates:[.5,.5]},a),true);
 assert.equal(geometryIntersects({type:'Point',coordinates:[1,2]},a),true);
 assert.equal(geometryIntersects(polygon([[[0,1],[4,1],[4,2],[0,2],[0,1]]]),polygon([[[1,0],[2,0],[2,4],[1,4],[1,0]]])),true);
 assert(distanceToGeometry([-75.57,6.24],{type:'LineString',coordinates:[[-75.58,6.24],[-75.56,6.24]]})<.01);
 assert.throws(()=>validateSelection({type:'Point',coordinates:[0,0]}),{statusCode:400});
 assert.throws(()=>validateSelection(polygon([[[-75.58,6.23],[-75.56,6.25],[-75.58,6.25],[-75.56,6.23],[-75.58,6.23]]])),{statusCode:400});
});
test('real curated public data locate a free Medellin point and retain census scale, licenses and historical dates',()=>{
 const service=createDemoGeodataService(),catalog=service.catalog();assert.equal(catalog.datasets.length,6);assert.equal(catalog.statistics.length,1);assert(catalog.datasets.every(row=>row.count>0&&row.source.classification==='OFICIAL'&&row.license));
 const result=service.context({geometry:{type:'Point',coordinates:[-75.5687,6.2519]},radius_m:750});
 assert.equal(result.coverage.status,'available');assert(result.administrative.some(row=>row.geographic_level==='comuna_corregimiento'&&row.feature.properties.codigo==='10'));
 assert.equal(result.demographics[0].metrics.population.value,2372330);assert.equal(result.demographics[0].geography_level,'municipality');assert.equal(result.demographics[0].reference_period,'2018');assert.match(result.demographics[0].warning,/No representa/);
 assert(result.nearby.equipment.length>0);assert(result.sources.every(source=>source.license&&source.fetched_at&&source.url.startsWith('https://')));
 result.administrative[0].feature.properties.nombre='caller mutation';assert.notEqual(service.context({geometry:{type:'Point',coordinates:[-75.5687,6.2519]},radius_m:750}).administrative[0].feature.properties.nombre,'caller mutation');
});
test('bounded map extraction reports truncation and official search never invents an address',()=>{
 const service=createDemoGeodataService(),small=service.layer('medellin-equipamientos',{limit:1});assert.equal(small.geojson.features.length,1);assert.equal(small.truncated,true);assert(small.matched>1);
 assert(service.search({q:'Laureles'}).results.some(row=>/Laureles/.test(row.name)));
 assert.equal(service.search({q:'Dirección inexistente fixture 909009'}).results.length,0);
 assert(service.search({q:'Medellin'}).results.some(row=>row.dataset_id==='dane-poblacion-2018'));
 assert.throws(()=>service.layer('../../identity_users'),{statusCode:404});assert.throws(()=>service.context({geometry:{type:'Point',coordinates:[-75.57,6.24]},radius_m:999999}),{statusCode:400});
});
test('selected area uses actual geometry intersections and does not apportion municipal demographics to a parcel',()=>{
 const service=createDemoGeodataService(),geometry=polygon([[[-75.573,6.247],[-75.566,6.247],[-75.566,6.254],[-75.573,6.254],[-75.573,6.247]]]),result=service.context({geometry});
 assert(result.area_features.equipment.intersecting>0);assert(result.area_features.blocks.intersecting>0);assert.match(result.area_features.blocks.unit,/no unidades censales/);assert(result.administrative.length>0);assert.equal(result.demographics[0].metrics.population.value,2372330);assert(result.limitations.some(text=>text.includes('no se distribuyen')));
});
test('public dataset integrity is checked before queries, independently of organization credentials',t=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'backstage-public-geodata-'));t.after(()=>{for(const name of ['manifest.json','test.geojson'])fs.unlinkSync(path.join(directory,name));fs.rmdirSync(directory);});
 const bytes=Buffer.from(JSON.stringify({type:'FeatureCollection',features:[{type:'Feature',id:1,geometry:{type:'Point',coordinates:[-75.57,6.24]},properties:{name:'controlled fixture'}}]}));
 fs.writeFileSync(path.join(directory,'test.geojson'),bytes);fs.writeFileSync(path.join(directory,'manifest.json'),JSON.stringify({version:'isolated fixture',datasets:[{id:'test',file:'test.geojson',feature_count:1,sha256:crypto.createHash('sha256').update(bytes).digest('hex')}]}));
 assert.equal(createDemoGeodataService({dataDirectory:directory}).layer('test').geojson.features.length,1);
 fs.writeFileSync(path.join(directory,'test.geojson'),Buffer.concat([bytes,Buffer.from(' ')]));assert.throws(()=>createDemoGeodataService({dataDirectory:directory}).layer('test'),{statusCode:503});
});
