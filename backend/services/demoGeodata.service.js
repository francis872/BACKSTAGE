// Public, immutable curated-data adapter. No identity, organization or Mongo access.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ApiError=require('../utils/ApiError');
const {inspectGeoJSON}=require('../domain/geographicCoverage');
const {CITY_BOUNDS,bboxOf,validateSelection,contains,geometryIntersects,distanceToGeometry,CoverageIndex,intersects}=require('../domain/demoGeodata.contract');
const fold=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const nameOf=feature=>feature.properties.nombre||feature.properties.name||feature.properties.MPIO_CNMBR||feature.properties.corredor_vial||feature.properties.via_gen||feature.properties.cobama||'Elemento cartográfico';
function createDemoGeodataService({dataDirectory=path.resolve(__dirname,'../data/demo-medellin'),now=Date.now}={}){
 let loaded=null;const cache=new Map();
 function database(){
  if(loaded)return loaded;
  let manifest;try{manifest=JSON.parse(fs.readFileSync(path.join(dataDirectory,'manifest.json'),'utf8'));}catch{throw new ApiError(503,'Los datos públicos de la demo no están preparados.');}
  const datasets=new Map(),statistics=[];
  for(const entry of manifest.datasets){
   if(!/^[a-z0-9-]+$/.test(entry.id)||entry.file!==entry.id+(entry.format==='table'?'.json':'.geojson'))throw new ApiError(503,'El catálogo público no supera la validación.');
   const bytes=fs.readFileSync(path.join(dataDirectory,entry.file));if(crypto.createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw new ApiError(503,'La integridad de un conjunto público no coincide.');
   const collection=JSON.parse(bytes);if(entry.format==='table'){if(collection.records?.length!==entry.feature_count)throw new ApiError(503,'La tabla estadística pública no supera la validación.');statistics.push({entry,records:collection.records});continue;}inspectGeoJSON(collection,{maxBytes:12000000,maxFeatures:6500,maxVertices:1500000});
   if(collection.features.length!==entry.feature_count)throw new ApiError(503,'El catálogo público contiene un recuento incompatible.');
   for(const feature of collection.features)feature.id=entry.id+':'+String(feature.id??feature.properties.objectid??feature.properties.OBJECTID_1);
   datasets.set(entry.id,{entry,collection,index:new CoverageIndex(collection.features)});
  }
  loaded={manifest,datasets,statistics};return loaded;
 }
 function catalog(){const db=database();return{version:db.manifest.version,coverage:{label:'Medellín, Colombia',bbox:CITY_BOUNDS},datasets:[...db.datasets.values()].map(({entry})=>({id:entry.id,label:entry.label,theme:entry.theme,count:entry.feature_count,feature_count:entry.feature_count,geographic_level:entry.geographic_level,coverage:entry.coverage,coverage_status:entry.coverage_status,license:entry.source.license,source:entry.source})),statistics:db.statistics.map(({entry})=>({id:entry.id,label:entry.label,record_count:entry.feature_count,geographic_level:entry.geographic_level,source:entry.source})),limitations:db.manifest.limitations};}
 function layer(id,{bbox=CITY_BOUNDS,limit=300}={}){
  const dataset=database().datasets.get(id);if(!dataset)throw new ApiError(404,'Esta capa pública no está disponible.');
  if(!Array.isArray(bbox)||bbox.length!==4||!bbox.every(Number.isFinite)||bbox[0]>bbox[2]||bbox[1]>bbox[3]||bbox[0]<-180||bbox[2]>180||bbox[1]<-90||bbox[3]>90)throw new ApiError(400,'La extensión de consulta no es válida.');
  if(!Number.isSafeInteger(limit)||limit<1||limit>500)throw new ApiError(400,'Consulta como máximo 500 elementos a la vez.');
  const rows=intersects(bbox,CITY_BOUNDS)?dataset.index.query([Math.max(bbox[0],CITY_BOUNDS[0]),Math.max(bbox[1],CITY_BOUNDS[1]),Math.min(bbox[2],CITY_BOUNDS[2]),Math.min(bbox[3],CITY_BOUNDS[3])]):[];
  return structuredClone({dataset_id:id,geojson:{type:'FeatureCollection',features:rows.slice(0,limit)},source:dataset.entry.source,coverage:dataset.entry.coverage,truncated:rows.length>limit,matched:rows.length,returned:Math.min(rows.length,limit),limit,query_bbox:bbox,limitations:dataset.entry.limitations});
 }
 function context({geometry,radius_m=750}={}){
  const bbox=validateSelection(geometry);if(typeof radius_m!=='number'||!Number.isFinite(radius_m)||radius_m<50||radius_m>2000)throw new ApiError(400,'La consulta de cercanía admite entre 50 y 2000 metros.');
  const key=JSON.stringify({geometry,radius_m}),existing=cache.get(key);if(existing&&existing.expires>now())return structuredClone(existing.value);
  const center=geometry.type==='Point'?geometry.coordinates:[(bbox[0]+bbox[2])/2,(bbox[1]+bbox[3])/2],dx=radius_m/(111195.08*Math.cos(center[1]*Math.PI/180)),dy=radius_m/111195.08;
  const nearbyBounds=[bbox[0]-dx,bbox[1]-dy,bbox[2]+dx,bbox[3]+dy],administrative=[],demographics=[],nearby={equipment:[],public_space:[],roads:[]},area_features={},sources=[],limitations=[];
  for(const {entry,index}of database().datasets.values()){
   if(entry.theme==='administrative'){
    const matches=index.query(bbox).filter(feature=>geometryIntersects(geometry,feature.geometry));
    for(const feature of matches)administrative.push({dataset_id:entry.id,geographic_level:entry.geographic_level,name:nameOf(feature),feature,source:entry.source,classification:'OFICIAL',assignment:geometry.type==='Point'?'point_in_published_polygon_including_boundary':'intersects_selected_area_not_single_assignment'});
    if(matches.length)sources.push(entry.source);
   }else if(entry.theme==='demographics'){
    for(const feature of index.query(bbox).filter(feature=>geometryIntersects(geometry,feature.geometry))){const value=feature.properties.CL0_TT_PERSN;if(typeof value==='number'&&Number.isFinite(value))demographics.push({dataset_id:entry.id,geography_label:nameOf(feature),geography_level:'municipality',reference_period:entry.source.reference_period,metrics:{population:{value,unit:'personas',classification:'OFICIAL',method:'CNPV 2018: personas censadas publicadas por DANE para el municipio completo'}},source:entry.source,warning:'Total del municipio en 2018. No representa la población actual ni la de este inmueble, barrio o área seleccionada.'});}sources.push(entry.source);
   }else if(entry.theme==='blocks'){
    const matches=index.query(bbox).filter(feature=>geometryIntersects(geometry,feature.geometry));
    area_features.blocks={intersecting:matches.length,dataset_id:entry.id,coverage:entry.coverage,coverage_status:entry.coverage_status,unit:'manzanas catastrales; no unidades censales DANE',source:entry.source};
    if(matches.length)sources.push(entry.source);
    limitations.push('Las manzanas catastrales solo cubren el recorte central y no contienen población ni atributos de propietarios.');
   }else if(Object.hasOwn(nearby,entry.theme)){
    const candidates=index.query(nearbyBounds),intersecting=geometry.type==='Polygon'?candidates.filter(feature=>geometryIntersects(geometry,feature.geometry)):[];
    const rows=candidates.map(feature=>({feature,distance:geometryIntersects(geometry,feature.geometry)?0:distanceToGeometry(center,feature.geometry)})).filter(row=>row.distance<=radius_m).sort((a,b)=>a.distance-b.distance);
    nearby[entry.theme]=rows.slice(0,20).map(row=>({dataset_id:entry.id,name:nameOf(row.feature),feature:row.feature,distance_m:Math.round(row.distance*10)/10,method:'aproximación métrica local al segmento más cercano; sin red vial',classification:{feature:'OFICIAL',distance:'DERIVADO'},source:entry.source}));
    area_features[entry.theme]={intersecting:geometry.type==='Polygon'?intersecting.length:null,nearby_matches:rows.length,shown:Math.min(rows.length,20),truncated:rows.length>20,dataset_id:entry.id,coverage:entry.coverage,coverage_status:entry.coverage_status};
    if(rows.length)sources.push(entry.source);
    if(entry.coverage_status==='bounded_central_extract')limitations.push(entry.label+': solo recorte central; ausencia de elementos fuera de ese recorte no indica falta de infraestructura.');
   }
  }
  if(administrative.length)for(const {entry,records}of database().statistics)for(const record of records)if(record.MPIO_CCDGO==='05001'&&Number.isFinite(record.CL0_TT_PERSN)){demographics.push({dataset_id:entry.id,geography_label:record.MPIO_CNMBR,geography_level:'municipality',reference_period:entry.source.reference_period,metrics:{population:{value:record.CL0_TT_PERSN,unit:'personas',classification:'OFICIAL',method:'CNPV 2018: personas censadas publicadas por DANE para el municipio completo'}},source:entry.source,warning:'Total del municipio en 2018. No representa la población actual ni la de este inmueble, barrio o área seleccionada.'});sources.push(entry.source);}
  if(administrative.filter(row=>row.geographic_level==='comuna_corregimiento').length>1)limitations.push('La selección toca varias comunas/corregimientos o su límite: se muestran todas las coincidencias, sin asignación exclusiva.');
  limitations.push('Las distancias de cercanía son aproximaciones geométricas; no son recorridos, tiempos de viaje ni garantía de acceso.', 'Las estadísticas se presentan a su unidad oficial; no se distribuyen proporcionalmente sobre inmuebles o áreas dibujadas.');
  const value={selection:{geometry,bbox},coverage:{status:administrative.length?'available':'outside_published_administrative_coverage',limitations:database().manifest.limitations},administrative,nearby,area_features,demographics,sources:[...new Map(sources.map(source=>[source.url,source])).values()],limitations};
  if(cache.size>=64)cache.delete(cache.keys().next().value);cache.set(key,{expires:now()+60000,value});return structuredClone(value);
 }
 function search({q,limit=8}={}){
  if(typeof q!=='string'||q.trim().length<2||q.length>160||!Number.isSafeInteger(limit)||limit<1||limit>12)throw new ApiError(400,'Escribe entre 2 y 160 caracteres para buscar en el catálogo público.');
  const query=fold(q),results=[];
  for(const {entry,collection}of database().datasets.values())if(['administrative','equipment','demographics'].includes(entry.theme))for(const feature of collection.features){const name=nameOf(feature);if(!fold(name).includes(query))continue;const bbox=bboxOf(feature.geometry);results.push({id:feature.id,dataset_id:entry.id,name,displayName:name+', Medellín, Colombia',coordinates:[(bbox[0]+bbox[2])/2,(bbox[1]+bbox[3])/2],bbox,country:'Colombia',type:entry.geographic_level||entry.theme,source:{...entry.source,coordinate_method:'centro de extensión geométrica para navegar; no dirección de predio'},classification:'OFICIAL'});if(results.length>=limit)break;}
  for(const {entry,records}of database().statistics)for(const record of records)if(fold(record.MPIO_CNMBR).includes(query)){const bounds=database().datasets.get('medellin-comunas')?.entry.coverage||CITY_BOUNDS;const item={id:entry.id+':'+record.MPIO_CCDGO,dataset_id:entry.id,name:record.MPIO_CNMBR,displayName:record.MPIO_CNMBR+', Colombia',coordinates:[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2],bbox:bounds,country:'Colombia',type:'municipality',source:{...entry.source,coordinate_method:'centro de extensión de las comunas/corregimientos de GeoMedellín para navegar; no geometría DANE'},classification:'OFICIAL'};if(fold(item.name)===query)results.unshift(item);else results.push(item);}
  return{results:results.slice(0,limit),source:'Catálogo oficial local de comunas, barrios y equipamientos',limitations:['Esta búsqueda cubre nombres publicados de unidades territoriales y equipamientos. No es geocodificación exhaustiva de direcciones ni verifica un predio. Usa la selección libre del mapa para otras ubicaciones.']};
 }
 return{catalog,layer,context,search};
}
module.exports={createDemoGeodataService,CITY_BOUNDS};
