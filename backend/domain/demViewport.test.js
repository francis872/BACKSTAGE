const test=require('node:test'),assert=require('node:assert/strict');
const {createGeographyService}=require('../services/geography.service');
test('camera adapter produces only accepted DEM boxes and requests the exact intended longitude intervals',async()=>{
 const {demViewport}=await import('../../frontend/src/lib/demViewport.mjs');let requested=[];
 const service=createGeographyService({fetchImpl:async target=>{
  const u=new URL(target),lat=u.searchParams.get('latitude').split(',').map(Number),lng=u.searchParams.get('longitude').split(',').map(Number);requested.push({lat,lng});
  return {ok:true,json:async()=>({elevation:lat.map((y,i)=>lng[i]+y)})};
 }});
 for(const bounds of [[-87,49,87,85.051129],[-180,-61,180,90],[170,-10,-170,10],[-74.2,4.5,-74,4.8]]) {
  for(const bbox of demViewport(bounds).boxes){const result=await service.surface(1,{bbox:bbox.join(','),resolution:2});assert.deepEqual(result.bbox,bbox);const call=requested.at(-1);assert.deepEqual(call.lng,[bbox[0],bbox[2],bbox[0],bbox[2]]);assert.deepEqual(call.lat,[bbox[1],bbox[1],bbox[3],bbox[3]]);assert.equal(result.dataMode,'dem');assert.equal(result.provenance.validated,false);}
 }
 assert.equal(requested.length,5);
});
test('surface still rejects polar, unwrapped, projected, reversed and blank direct inputs before any provider request',async()=>{
 let calls=0;const service=createGeographyService({fetchImpl:async()=>{calls++;throw Error('No upstream request allowed');}});
 for(const bbox of ['-80,49,80,85.051129','-180,-61,180,90','170,-10,190,10','500000,4649776,501000,4650776','10,0,0,1','0,,1,2'])await assert.rejects(service.surface(1,{bbox}),{statusCode:400});
 assert.equal(calls,0);await assert.rejects(service.surface(null,{bbox:'0,0,1,1'}),{statusCode:401});
});
