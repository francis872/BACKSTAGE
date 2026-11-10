const ApiError=require('../utils/ApiError');
const {inspectGeoJSON}=require('./geographicCoverage');
const {pointInPolygon,haversineDistance}=require('../spatial/core');
const {studyGeometry}=require('../../shared/territorialStudy.mjs');
const CITY_BOUNDS=Object.freeze([-75.82,6.02,-75.38,6.42]);
const intersects=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
function bboxOf(geometry){let b=[Infinity,Infinity,-Infinity,-Infinity];const walk=value=>{if(typeof value?.[0]==='number'){b=[Math.min(b[0],value[0]),Math.min(b[1],value[1]),Math.max(b[2],value[0]),Math.max(b[3],value[1])];}else value?.forEach(walk);};walk(geometry.coordinates);return b;}
function validateSelection(geometry){
 if(!geometry||!['Point','Polygon'].includes(geometry.type))throw new ApiError(400,'Selecciona un punto o un área en Medellín.');
 try{studyGeometry(geometry);}catch(error){throw new ApiError(400,error.message);}
 inspectGeoJSON({type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry}]},{maxBytes:20000,maxFeatures:1,maxVertices:200});
 const bbox=bboxOf(geometry);if(bbox[0]<CITY_BOUNDS[0]||bbox[1]<CITY_BOUNDS[1]||bbox[2]>CITY_BOUNDS[2]||bbox[3]>CITY_BOUNDS[3])throw new ApiError(400,'La cobertura de esta demo corresponde a Medellín.');
 if(geometry.type==='Polygon'&&((bbox[2]-bbox[0])*(bbox[3]-bbox[1])>.035))throw new ApiError(413,'Reduce el área de estudio para consultar la cartografía.');
 return bbox;
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function onSegment(p,a,b){return Math.abs(cross(a,b,p))<1e-11&&p[0]>=Math.min(a[0],b[0])-1e-10&&p[0]<=Math.max(a[0],b[0])+1e-10&&p[1]>=Math.min(a[1],b[1])-1e-10&&p[1]<=Math.max(a[1],b[1])+1e-10;}
function ringsOf(g){if(g.type==='Polygon')return g.coordinates;if(g.type==='MultiPolygon')return g.coordinates.flat();if(g.type==='LineString')return[g.coordinates];if(g.type==='MultiLineString')return g.coordinates;return[];}
function contains(g,p){
 const polygons=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
 return polygons.some(rings=>{if(rings.some(r=>r.slice(1).some((b,i)=>onSegment(p,r[i],b))))return true;return pointInPolygon({lng:p[0],lat:p[1]},rings[0])&&!rings.slice(1).some(h=>pointInPolygon({lng:p[0],lat:p[1]},h));});
}
function geometryIntersects(a,b){
 if(!intersects(bboxOf(a),bboxOf(b)))return false;
 if(a.type==='Point')return b.type==='Point'?a.coordinates[0]===b.coordinates[0]&&a.coordinates[1]===b.coordinates[1]:contains(b,a.coordinates)||ringsOf(b).some(r=>r.slice(1).some((p,i)=>onSegment(a.coordinates,r[i],p)));
 if(b.type==='Point')return geometryIntersects(b,a);
 const ar=ringsOf(a),br=ringsOf(b);
 if(ar.some(r=>r.some(p=>contains(b,p)))||br.some(r=>r.some(p=>contains(a,p))))return true;
 for(const r of ar)for(let i=1;i<r.length;i++)for(const s of br)for(let j=1;j<s.length;j++){
  const a1=r[i-1],a2=r[i],b1=s[j-1],b2=s[j],c1=cross(a1,a2,b1),c2=cross(a1,a2,b2),c3=cross(b1,b2,a1),c4=cross(b1,b2,a2);
  if(c1*c2<0&&c3*c4<0||onSegment(a1,b1,b2)||onSegment(a2,b1,b2)||onSegment(b1,a1,a2)||onSegment(b2,a1,a2))return true;
 }
 return false;
}
function distanceToGeometry(p,g){
 if(contains(g,p))return 0;
 if(g.type==='Point')return haversineDistance({lng:p[0],lat:p[1]},{lng:g.coordinates[0],lat:g.coordinates[1]});
 const sx=111195.08*Math.cos(p[1]*Math.PI/180),sy=111195.08;
 let nearest=Infinity;
 for(const ring of ringsOf(g))for(let i=1;i<ring.length;i++){const a=[(ring[i-1][0]-p[0])*sx,(ring[i-1][1]-p[1])*sy],b=[(ring[i][0]-p[0])*sx,(ring[i][1]-p[1])*sy],d=[b[0]-a[0],b[1]-a[1]],den=d[0]**2+d[1]**2,t=den?Math.max(0,Math.min(1,-(a[0]*d[0]+a[1]*d[1])/den)):0;nearest=Math.min(nearest,Math.hypot(a[0]+t*d[0],a[1]+t*d[1]));}
 return nearest;
}
class CoverageIndex{
 constructor(features){this.features=features;this.bounds=features.map(f=>bboxOf(f.geometry));this.cells=new Map();this.bounds.forEach((b,index)=>{for(let x=Math.floor(b[0]*100);x<=Math.floor(b[2]*100);x++)for(let y=Math.floor(b[1]*100);y<=Math.floor(b[3]*100);y++){const key=x+','+y;if(!this.cells.has(key))this.cells.set(key,[]);this.cells.get(key).push(index);}});}
 query(bbox){const indices=new Set();for(let x=Math.floor(bbox[0]*100);x<=Math.floor(bbox[2]*100);x++)for(let y=Math.floor(bbox[1]*100);y<=Math.floor(bbox[3]*100);y++)for(const index of this.cells.get(x+','+y)||[])indices.add(index);return[...indices].filter(i=>intersects(this.bounds[i],bbox)).map(i=>this.features[i]);}
}
module.exports={CITY_BOUNDS,intersects,bboxOf,validateSelection,contains,geometryIntersects,distanceToGeometry,CoverageIndex};
