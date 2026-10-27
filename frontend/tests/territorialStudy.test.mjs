import test from 'node:test';import assert from 'node:assert/strict';
import{newStudy,normalizeStudy,studyGeometry,studyMapClick,appendSelection,removeSelection,studyFeatures,circleFromPoints}from'../../shared/territorialStudy.mjs';
import{historySafeOperationalContext,setStoredOperationalContext,getStoredOperationalContext}from'../src/lib/operationalContext.js';
import{setSession}from'../src/lib/auth.js';
test('financial drafts are omitted from browser history and local storage without mutating the active study',()=>{
 const values=new Map();globalThis.window={localStorage:{setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)??null,removeItem:k=>values.delete(k)}};setSession('isolated-fixture',{user_id:1,organization_id:2});
 const context={organization_id:2,territorialStudy:studyMapClick(newStudy(),{mode:'point',points:[]},[0,0],'a').study};context.territorialStudy.declared_metrics={a:{monthly_revenue:'123456789',currency:'COP'}};
 assert.deepEqual(historySafeOperationalContext(context).territorialStudy.declared_metrics,{});assert.equal(context.territorialStudy.declared_metrics.a.monthly_revenue,'123456789');
 setStoredOperationalContext(context);assert.deepEqual(getStoredOperationalContext().territorialStudy.declared_metrics,{});assert(!values.get('backstage_operational_context:1:2').includes('123456789'));
});
test('map point selection, individual replacement and removal retain unrelated alternatives and clear stale property assumptions',()=>{
 let r=studyMapClick(newStudy(),{mode:'point',points:[]},[-74,4],'one');r=studyMapClick(r.study,r.tool,[-75,5],'two');assert.equal(r.study.selections.length,2);assert.equal(studyFeatures(r.study).features.length,2);
 r.study.declared_metrics={one:{monthly_rent:'100',currency:'COP'}};r=studyMapClick(r.study,{mode:'point',points:[],replace_id:'one'},[-73,3],'ignored');assert.equal(r.study.selections[0].id,'one');assert.deepEqual(r.study.selections[0].geometry.coordinates,[-73,3]);assert.equal(r.study.declared_metrics.one,undefined);assert.equal(r.study.selections[1].id,'two');assert.equal(removeSelection(r.study,'one').selections[0].id,'two');
});
test('polygon and geodesic circle drawing keep point and area selections in one model',()=>{
 const p=[[-74,4],[-73.99,4],[-73.99,4.01]];let r={study:newStudy(),tool:{mode:'polygon',points:[]}};for(const point of p)r=studyMapClick(r.study,r.tool,point,'unused');assert.equal(r.tool.points.length,3);const area=studyGeometry({type:'Polygon',coordinates:[[...r.tool.points,p[0]]]});let s=appendSelection(r.study,{id:'area',name:'Área de ensayo',geometry:area});
 r=studyMapClick(s,{mode:'circle',points:[]},[-74,4],'circle');r=studyMapClick(r.study,r.tool,[-74,4.01],'circle');assert.equal(r.study.selections.length,2);assert.equal(r.study.selections[1].drawn_as,'circle');assert.equal(r.study.selections[1].geometry.coordinates[0].length,65);assert.equal(studyFeatures(r.study).features[1].geometry.type,'Polygon');
});
test('projected coordinates, self crossings, antimeridian polygons, non-finite inputs and malicious identifiers cannot enter the study',()=>{
 for(const g of [{type:'Point',coordinates:[500000,4000000]},{type:'Point',coordinates:[null,0]},{type:'Polygon',coordinates:[[[0,0],[1,1],[1,0],[0,1],[0,0]]]},{type:'Polygon',coordinates:[[[170,0],[-170,0],[-170,1],[170,0]]]}])assert.throws(()=>studyGeometry(g));
 const s=newStudy();assert.equal(normalizeStudy(s).coordinate_reference_system,'EPSG:4326');assert.throws(()=>normalizeStudy({...s,coordinate_reference_system:'EPSG:3116'}));assert.throws(()=>appendSelection(s,{id:'__proto__',name:'Invalid',geometry:{type:'Point',coordinates:[0,0]}}));assert.throws(()=>normalizeStudy({...s,category:'__proto__'}));assert.throws(()=>normalizeStudy({...s,weights:{gross_yield_pct:true}}));assert.throws(()=>circleFromPoints([0,0],[0,0]));
});
