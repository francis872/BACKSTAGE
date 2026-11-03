import test from 'node:test';import assert from 'node:assert/strict';
import{drawingGeometry,drawingCollection,attachDrawingInteraction}from'../src/lib/mapDrawing.mjs';
import{terrainPreferences,effectiveTerrainMode,captureMapCamera}from'../src/lib/mapPresentation.mjs';
test('terrain preferences retain valid exaggeration and camera information without changing the DEM source',()=>{
  assert.deepEqual(terrainPreferences(null),{mode:'none',exaggeration:1});assert.deepEqual(terrainPreferences({terrainMode:'slope',terrainExaggeration:2.5}),{mode:'slope',exaggeration:2.5});
  assert.deepEqual(terrainPreferences({terrainMode:'fake',terrainExaggeration:Infinity}),{mode:'none',exaggeration:1});assert.equal(effectiveTerrainMode('3d','slope'),'3d');assert.equal(effectiveTerrainMode('globe','slope'),'slope');
  const map={getCenter:()=>({lng:-76.66,lat:5.69}),getZoom:()=>12,getPitch:()=>42,getBearing:()=>27,getBounds:()=>({getWest:()=>-77,getSouth:()=>5,getEast:()=>-76,getNorth:()=>6})};
  assert.deepEqual(captureMapCamera(map,{mode:'contours',exaggeration:2}),{center:[-76.66,5.69],zoom:12,pitch:42,bearing:27,bounds:[-77,5,-76,6],terrainMode:'contours',terrainExaggeration:2});
});
test('drawing publishes only complete valid geometry and closes circles and polygons using the existing geodesic model',()=>{
  const points=[[-76.66,5.69],[-76.65,5.69],[-76.65,5.70]];
  assert.equal(drawingGeometry('polygon',points),null);const polygon=drawingGeometry('polygon',points,true);assert.deepEqual(polygon.coordinates[0][0],polygon.coordinates[0].at(-1));
  const circle=drawingGeometry('circle',points.slice(0,2));assert.equal(circle.type,'Polygon');assert.equal(circle.coordinates[0].length,65);assert.deepEqual(circle.coordinates[0][0],circle.coordinates[0].at(-1));
  assert.equal(drawingGeometry('line',points,true).type,'LineString');assert.equal(drawingGeometry('point',[points[0]]).type,'Point');
  assert.throws(()=>drawingGeometry('circle',[points[0],points[0]]));assert.throws(()=>drawingGeometry('polygon',[[0,0],[1,1],[0,1],[1,0]],true));assert.throws(()=>drawingCollection('point',[[null,0]]));
});
test('vertex repositioning changes only the selected coordinate and hidden editors release map clicks',()=>{
  const events=new Map(),canvas={style:{cursor:'grab'}},navigation={zoom:true};let points=[[-76.66,5.69],[-76.64,5.70]],hits=0;
  const map={getCanvas:()=>canvas,on:(name,fn)=>events.set(name,fn),off:(name,fn)=>{if(events.get(name)===fn)events.delete(name);},doubleClickZoom:{isEnabled:()=>navigation.zoom,disable:()=>navigation.zoom=false,enable:()=>navigation.zoom=true}};
  const cleanup=attachDrawingInteraction(map,{mode:'line',finished:true,editing:true,getCoordinates:()=>points,getVertex:()=>1,onCoordinates:value=>{points=value;hits++;}});
  assert.equal(navigation.zoom,false);events.get('click')({lngLat:{lng:-76.65,lat:5.7}});assert.equal(hits,1);assert.deepEqual(points[0],[-76.66,5.69]);assert(Math.abs(points[1][0]+76.65)<1e-10);
  cleanup();assert.equal(events.size,0);assert.equal(navigation.zoom,true);assert.equal(canvas.style.cursor,'grab');
});
