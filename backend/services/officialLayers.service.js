const crypto=require('node:crypto'),ApiError=require('../utils/ApiError');
const {inspectGeoJSON}=require('../domain/geographicCoverage');
const BASE='https://mapas2.igac.gov.co/server/rest/services/';
const LICENSE_POLICY='https://sigi.igac.gov.co/colombia-mapas/preguntas-frecuentes-faq/index.html';
const LAYERS=Object.freeze([
 {id:'igac-municipalities',label:'Municipios · IGAC',path:'limites/limites/MapServer/1',fields:'MpCodigo,MpNombre,Depto,MpAltitud,MpNorma',scale:null,period:null,color:'#e5e7eb',theme:'administrative'},
 {id:'igac-departments',label:'Departamentos · IGAC',path:'limites/limites/MapServer/2',fields:'DeCodigo,DeNombre,DeNorma',scale:null,period:null,color:'#9298a2',theme:'administrative'},
 {id:'igac-roads',label:'Vías · IGAC (2019)',path:'carto/carto100000colombia2019/MapServer/15',fields:'NOMBRE_GEOGRAFICO,TIPO_VIA,ESTADO_SUPERFICIE,NUMERO_CARRILES,ACCESIBILIDAD,FECHA',scale:100000,period:'2019',color:'#f4d58d',theme:'roads'},
 {id:'igac-hydrography',label:'Hidrografía · IGAC (2019)',path:'carto/carto100000colombia2019/MapServer/25',fields:'NOMBRE_GEOGRAFICO,ESTADO_DRENAJE,FECHA',scale:100000,period:'2019',color:'#9bc8ef',theme:'hydrography'},
]);
function box(value){const b=Array.isArray(value)?value:typeof value==='string'?value.split(',').map(Number):null;if(!b||b.length!==4||!b.every(Number.isFinite)||b[0]<-180||b[2]>180||b[1]<-90||b[3]>90||b[0]>=b[2]||b[1]>=b[3])throw new ApiError(400,'La extensión de consulta no es válida.');if(b[2]-b[0]>.5||b[3]-b[1]>.5)throw new ApiError(422,'Acerca el mapa para consultar capas oficiales de una zona de hasta medio grado.');return b;}
function selection(value){const g=value?.type==='Feature'?value.geometry:value;const collection={type:'FeatureCollection',features:[{type:'Feature',geometry:g,properties:{}}]};const coverage=inspectGeoJSON(collection,{maxBytes:100000,maxFeatures:1,maxVertices:1000});if(!['Point','Polygon'].includes(g.type)||!coverage.bbox)throw new ApiError(422,'Selecciona un punto, polígono o círculo terminado.');const b=coverage.bbox;
 if(g.type==='Point'){const[x,y]=g.coordinates,dx=.0025/Math.max(.1,Math.cos(y*Math.PI/180));return{geometry:g,bbox:box([Math.max(-180,x-dx),Math.max(-90,y-.0025),Math.min(180,x+dx),Math.min(90,y+.0025)]),mode:'nearby_approximately_280m'};}
 return{geometry:g,bbox:box(b),mode:'intersects_selected_area'};
}
function createOfficialLayersService({fetchImpl=globalThis.fetch,now=Date.now,timeoutMs=10000}={}){
 const cache=new Map(),metadata=new Map();let active=0;
 async function json(url,signal,maxBytes=2000000){const timeout=AbortSignal.timeout(timeoutMs),combined=signal?AbortSignal.any([signal,timeout]):timeout;let response;
  try{response=await fetchImpl(url,{redirect:'error',signal:combined,headers:{Accept:'application/json, application/geo+json','User-Agent':'BACKSTAGE/3.1.0 official-layer-query'}});}catch(e){if(signal?.aborted)throw signal.reason||e;throw new ApiError(503,'El servicio oficial del IGAC no respondió a tiempo. El mapa sigue disponible.');}
  if(!response.ok)throw new ApiError(503,`El IGAC respondió con estado ${response.status}. Intenta consultar la capa más tarde.`);
  const reader=response.body?.getReader();let bytes=0,text='';
  try{
   if(reader){const chunks=[];try{for(;;){const{value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes){await reader.cancel();throw new ApiError(413,'La respuesta oficial supera 2 MB. Acerca el mapa.');}chunks.push(Buffer.from(value));}text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Buffer.concat(chunks));}finally{reader.releaseLock();}}
   else{text=await response.text();if(Buffer.byteLength(text)>maxBytes)throw new ApiError(413,'La respuesta oficial es demasiado grande.');}
  }catch(e){
   if(signal?.aborted)throw signal.reason||e;
   if(e instanceof ApiError)throw e;
   throw new ApiError(503,'Se interrumpió la descarga de la capa oficial del IGAC. El mapa sigue disponible.');
  }
  let data;try{data=JSON.parse(text.replace(/^\uFEFF/,''));}catch{throw new ApiError(502,'El IGAC devolvió una respuesta que no se puede interpretar.');}if(data.error)throw new ApiError(503,'La capa oficial no pudo resolver esta consulta. El mapa y las demás herramientas siguen disponibles.');return{data,text,sha256:crypto.createHash('sha256').update(text).digest('hex'),url:String(url)};
 }
 async function layerMetadata(layer,signal){let value=metadata.get(layer.id);if(value&&value.until>now())return value;const r=await json(BASE+layer.path+'?f=json',signal,200000);if(!r.data.geometryType||r.data.id!==Number(layer.path.split('/').at(-1)))throw new ApiError(502,'Los metadatos oficiales de la capa cambiaron y requieren revisión.');value={...r,until:now()+3600000};metadata.set(layer.id,value);return value;}
 async function query(id,{bbox,geometry,signal}={}){
  const layer=LAYERS.find(l=>l.id===id);if(!layer)throw new ApiError(404,'Capa oficial no registrada.');const selected=geometry?selection(geometry):null,b=selected?.bbox||box(bbox),key=id+':'+JSON.stringify(selected?.geometry||b);const cached=cache.get(key);if(cached&&cached.until>now()){const hit={...cached.result,cache:'hit'};Object.defineProperty(hit,'originalText',{value:cached.result.originalText,enumerable:false});return hit;}
  // Cancelled callers never cancel another user's request; only finished public results are cached.
  if(active>=4)throw new ApiError(429,'Hay varias consultas oficiales en curso. Espera un momento.');active++;
  try{const meta=await layerMetadata(layer,signal),url=new URL(BASE+layer.path+'/query');const point=selected?.geometry.type==='Point'&&layer.theme==='administrative',polygon=selected?.geometry.type==='Polygon';
   const params={f:'geojson',where:'1=1',geometry:point?JSON.stringify({x:selected.geometry.coordinates[0],y:selected.geometry.coordinates[1],spatialReference:{wkid:4326}}):polygon?JSON.stringify({rings:selected.geometry.coordinates,spatialReference:{wkid:4326}}):b.join(','),geometryType:point?'esriGeometryPoint':polygon?'esriGeometryPolygon':'esriGeometryEnvelope',inSR:'4326',outSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:layer.fields,resultRecordCount:'100',returnGeometry:'true',geometryPrecision:'5',maxAllowableOffset:'0.0001'};
   for(const[k,v]of Object.entries(params))url.searchParams.set(k,v);const r=await json(url,signal),coverage=inspectGeoJSON(r.data,{maxFeatures:100});
   const fields=(meta.data.fields||[]).filter(f=>layer.fields.split(',').some(name=>name.toLowerCase()===f.name.toLowerCase())).map(f=>({name:f.name,alias:f.alias,domain:f.domain?.codedValues||null}));
   const source={id:layer.id,name:layer.label,provider:'Instituto Geográfico Agustín Codazzi (IGAC)',url:BASE+layer.path,license:'CC-BY-4.0',license_evidence:LICENSE_POLICY,attribution:'© IGAC · datos abiertos, CC BY 4.0',source_crs:'EPSG:'+(meta.data.sourceSpatialReference?.wkid||meta.data.extent?.spatialReference?.wkid||'unknown'),response_crs:'OGC:CRS84',provider_version:null,metadata_sha256:meta.sha256,reference_period:layer.period,updated_at:meta.data.editingInfo?.lastEditDate?new Date(meta.data.editingInfo.lastEditDate).toISOString():null,scale:layer.scale,transformations:['Reproyección por el servicio oficial: outSR=4326','Generalización de visualización: maxAllowableOffset=0.0001 grados; geometryPrecision=5'],limitations:['Consulta parcial limitada a 100 elementos; no es una descarga nacional.','La fecha de consulta no acredita la fecha de actualización de los datos.','No acredita titularidad predial, precisión catastral ni riesgos.']};
   const result={layer_id:id,label:layer.label,geojson:r.data,coverage,fields,source,fetched_at:new Date(now()).toISOString(),response_sha256:r.sha256,query_url:r.url,query_bbox:b,selection_mode:point?'contains_selected_point':selected?.mode||'intersects_viewport',truncated:r.data.exceededTransferLimit===true||r.data.features.length>=100,data_mode:'official',cache:'miss'};
   Object.defineProperty(result,'originalText',{value:r.text,enumerable:false});cache.set(key,{until:now()+300000,result});while(cache.size>60)cache.delete(cache.keys().next().value);return result;
  }finally{active--;}
 }
 return{catalog(){return{layers:LAYERS.map(l=>({id:l.id,label:l.label,theme:l.theme,color:l.color,source:BASE+l.path,queryable:true,default_on:false,reference_period:l.period})),unavailable:[{id:'igac-cadastre',label:'Catastro público',status:'requires_source_and_access_verification'},{id:'igac-elevation',label:'Elevación IGAC',status:'not_connected'}],license_policy:LICENSE_POLICY};},query,async context(geometry,{signal}={}){selection(geometry);const layers=await Promise.all(LAYERS.filter(l=>l.id!=='igac-departments').map(async l=>{try{return{status:'available',...await query(l.id,{geometry,signal})};}catch(e){if(signal?.aborted)throw signal.reason||e;return{layer_id:l.id,label:l.label,status:'unavailable',message:e.message};}}));return{layers,queried_at:new Date(now()).toISOString(),complete:layers.every(l=>l.status==='available'),limitations:'Los elementos intersectan la selección o están cerca de ella; no prueban cobertura completa.'};}};
}
module.exports={LAYERS,box,selection,createOfficialLayersService,service:createOfficialLayersService()};
