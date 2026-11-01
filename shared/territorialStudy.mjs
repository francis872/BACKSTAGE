import { decimal, compare, fraction } from './decimal.mjs';
export const STUDY_VERSION='backstage-territorial-study-1';
export const STUDY_PROFILES=Object.freeze({properties:'Inmuebles y propiedades',restaurants:'Restaurantes',commercial:'Locales comerciales',land:'Terrenos',neighborhoods:'Barrios y zonas',territories:'Municipios y territorios',investment:'Oportunidades de inversión'});
export const FINANCIAL_FIELDS=Object.freeze({area_m2:'Superficie aportada (m²)',monthly_rent:'Arriendo mensual',purchase_price:'Precio de oferta / adquisición',monthly_revenue:'Ingresos mensuales',monthly_variable_cost:'Costos variables mensuales',monthly_fixed_cost:'Costos fijos mensuales',annual_expenses:'Gastos anuales',vacancy_pct:'Vacancia supuesta (%)'});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),object=v=>v&&typeof v==='object'&&!Array.isArray(v),zero=fraction(0n);
const text=(v,f,max=160)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw TypeError(`${f} inválido.`);return v.trim();};
export function coordinate(p){if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>90)throw TypeError('La selección requiere longitud y latitud WGS84.');return [...p];}
const orientation=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function circleDistance(a,b){const r=Math.PI/180,dl=(b[0]-a[0])*r,x=Math.sin((b[1]-a[1])*r/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dl/2)**2;return 6371000*2*Math.atan2(Math.sqrt(x),Math.sqrt(Math.max(0,1-x)));}
function intersects(a,b,c,d){const on=(p,x,y)=>Math.abs(orientation(x,y,p))<1e-12&&p[0]>=Math.min(x[0],y[0])&&p[0]<=Math.max(x[0],y[0])&&p[1]>=Math.min(x[1],y[1])&&p[1]<=Math.max(x[1],y[1]);const x=orientation(a,b,c),y=orientation(a,b,d),u=orientation(c,d,a),v=orientation(c,d,b);return x*y<0&&u*v<0||on(c,a,b)||on(d,a,b)||on(a,c,d)||on(b,c,d);}
export function studyGeometry(g){
 if(g?.type==='Point')return{type:'Point',coordinates:coordinate(g.coordinates)};
 if(g?.type!=='Polygon'||!Array.isArray(g.coordinates)||g.coordinates.length!==1)throw TypeError('Selecciona un punto o un área de un solo anillo.');
 const ring=g.coordinates[0];if(!Array.isArray(ring)||ring.length<4||ring.length>121)throw TypeError('El área requiere entre 3 y 120 vértices.');const r=ring.map(coordinate);
 if(r[0][0]!==r.at(-1)[0]||r[0][1]!==r.at(-1)[1])throw TypeError('Cierra el área antes de comparar.');
 let area=0;for(let i=0;i<r.length-1;i++){if(Math.abs(r[i+1][0]-r[i][0])>180)throw TypeError('Divide las áreas que crucen el antimeridiano.');area+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];for(let j=i+2;j<r.length-1;j++)if(!(i===0&&j===r.length-2)&&intersects(r[i],r[i+1],r[j],r[j+1]))throw TypeError('El área no puede cruzarse a sí misma.');}
 if(Math.abs(area)<1e-12)throw TypeError('El área no tiene superficie.');return{type:'Polygon',coordinates:[r]};
}
export function newStudy(category='territories'){return{schema_version:STUDY_VERSION,coordinate_reference_system:'EPSG:4326',title:'Estudio territorial',category,restaurant_model:'general',selections:[],declared_metrics:{},weights:{}};}
export function normalizeStudy(input,{minimum=0}={}){
 if(!object(input)||JSON.stringify(input).length>95000)throw TypeError('El estudio supera el tamaño permitido.');
 if(input.schema_version&&input.schema_version!==STUDY_VERSION)throw TypeError('Versión de estudio no compatible.');
 if(input.coordinate_reference_system&&input.coordinate_reference_system!=='EPSG:4326')throw TypeError('El estudio requiere coordenadas WGS84 EPSG:4326; no se reproyectan automáticamente.');
 if(!own(STUDY_PROFILES,input.category)||!Array.isArray(input.selections)||input.selections.length<minimum||input.selections.length>6)throw TypeError(`Selecciona entre ${minimum} y 6 alternativas y una categoría válida.`);
 const selections=input.selections.map(s=>{
  if(!object(s)||typeof s.id!=='string'||!/^[a-zA-Z0-9:_-]{1,100}$/.test(s.id)||['__proto__','constructor','prototype'].includes(s.id))throw TypeError('Identificador de selección inválido.');
  const geometry=studyGeometry(s.geometry),asset_id=s.asset_id??null;if(asset_id!==null&&(typeof asset_id!=='string'||!/^(platform|soi):[1-9][0-9]*$/.test(asset_id)))throw TypeError('Referencia de activo inválida.');
  let circle;if(s.drawn_as==='circle'&&s.circle){const center=coordinate(s.circle.center),radius_m=s.circle.radius_m;if(geometry.type!=='Polygon'||!Number.isFinite(radius_m)||radius_m<5||radius_m>500000||geometry.coordinates[0].some(p=>Math.abs(circleDistance(center,p)-radius_m)>Math.max(.1,radius_m*.000001)))throw TypeError('El centro y radio no corresponden al círculo seleccionado.');circle={center,radius_m,method:'geodesic_sphere_6371000m'};}
  return{id:s.id,name:text(s.name,'Nombre'),geometry,asset_id,source:{name:typeof s.source?.name==='string'?text(s.source.name,'Fuente',200):'Selección del usuario en el mapa',kind:'user_selection',verified:false},...(s.drawn_as==='circle'?{drawn_as:'circle',...(circle?{circle}:{})}:{})};
 });
 if(new Set(selections.map(s=>s.id)).size!==selections.length)throw TypeError('Las selecciones deben tener identidades distintas.');
 const declared_metrics=Object.create(null);if(input.declared_metrics!=null&&!object(input.declared_metrics))throw TypeError('Datos aportados inválidos.');
 for(const s of selections){const row=input.declared_metrics?.[s.id];if(row==null)continue;if(!object(row))throw TypeError('Datos de selección inválidos.');const clean=Object.create(null);
  for(const [field,value]of Object.entries(row)){if(value==null||value==='')continue;if(field==='currency'){if(typeof value!=='string'||!/^([A-Z]{3})$/.test(value))throw TypeError('Moneda ISO de tres letras requerida.');clean.currency=value;continue;}if(!own(FINANCIAL_FIELDS,field))throw TypeError('Indicador aportado no admitido.');const d=decimal(value);if(compare(d.ratio,zero)<0||field==='vacancy_pct'&&compare(d.ratio,fraction(100n))>0)throw TypeError('El indicador está fuera de rango.');clean[field]=d.text;}
  declared_metrics[s.id]=clean;
 }
 const weights=Object.create(null);if(input.weights!=null&&!object(input.weights))throw TypeError('Ponderaciones inválidas.');for(const[k,v]of Object.entries(input.weights||{})){if(!['rent_per_m2','asking_price_per_m2','gross_yield_pct','operating_margin_pct','asking_price','area_m2'].includes(k)||!['string','number'].includes(typeof v)||String(v).trim()===''||!Number.isFinite(Number(v))||Number(v)<0||Number(v)>10)throw TypeError('Ponderación fuera de rango.');weights[k]=String(v);}
 const restaurant_model=['general','coffee','quick_service','full_service'].includes(input.restaurant_model)?input.restaurant_model:'general';
 const refs=input.dataset_refs||[];if(!Array.isArray(refs)||refs.length>10||refs.some(id=>typeof id!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)))throw TypeError('Las referencias geográficas no son válidas.');
 return{schema_version:STUDY_VERSION,coordinate_reference_system:'EPSG:4326',title:text(input.title||'Estudio territorial','Título'),category:input.category,restaurant_model,selections,declared_metrics,weights,...(refs.length?{dataset_refs:[...new Set(refs)]}:{})};
}
export function studyAnchor(g){if(g.type==='Point')return [...g.coordinates];const ring=g.coordinates[0];return[(Math.min(...ring.map(p=>p[0]))+Math.max(...ring.map(p=>p[0])))/2,(Math.min(...ring.map(p=>p[1]))+Math.max(...ring.map(p=>p[1])))/2];}
export function appendSelection(input,selection,replaceId=null){const study=normalizeStudy(input);const next={...study,selections:replaceId?study.selections.map(s=>s.id===replaceId?{...selection,id:replaceId}:s):[...study.selections,selection],declared_metrics:{...study.declared_metrics}};if(replaceId&&!study.selections.some(s=>s.id===replaceId))throw TypeError('La selección ya no existe.');if(replaceId)delete next.declared_metrics[replaceId];return normalizeStudy(next);}
export function removeSelection(input,id){const study=normalizeStudy(input),declared_metrics={...study.declared_metrics};delete declared_metrics[id];return{...study,selections:study.selections.filter(s=>s.id!==id),declared_metrics};}
export function circleFromPoints(center,edge){coordinate(center);coordinate(edge);const rad=Math.PI/180,lat=center[1]*rad,lng=center[0]*rad,lat2=edge[1]*rad,dl=(edge[0]-center[0])*rad;const a=Math.sin((lat2-lat)/2)**2+Math.cos(lat)*Math.cos(lat2)*Math.sin(dl/2)**2,d=2*Math.atan2(Math.sqrt(a),Math.sqrt(Math.max(0,1-a)));
 if(d*6371000<5||d*6371000>500000)throw TypeError('El círculo requiere un radio entre 5 m y 500 km.');const points=Array.from({length:64},(_,i)=>{const b=i*2*Math.PI/64,y=Math.asin(Math.sin(lat)*Math.cos(d)+Math.cos(lat)*Math.sin(d)*Math.cos(b)),x=lng+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(lat),Math.cos(d)-Math.sin(lat)*Math.sin(y));return[((x/rad+540)%360)-180,y/rad];});return studyGeometry({type:'Polygon',coordinates:[[...points,points[0]]]});}
export function studyFeatures(study,draft=[]){const features=(study?.selections||[]).map((s,i)=>({type:'Feature',id:s.id,geometry:s.geometry,properties:{selection_id:s.id,label:String(i+1),name:s.name,selected:true}}));
 if(draft.length>1)features.push({type:'Feature',geometry:{type:'LineString',coordinates:draft},properties:{draft:true}});for(const p of draft)features.push({type:'Feature',geometry:{type:'Point',coordinates:p},properties:{draft:true,label:'…'}});return{type:'FeatureCollection',features};}
export function studyMapClick(study,tool,point,selectionId,asset=null){
 coordinate(point);if(!tool||!['point','polygon','circle'].includes(tool.mode))throw TypeError('Elige primero una herramienta de selección.');
 const points=[...(tool.points||[]),point];if(points.length>120)throw TypeError('Máximo 120 vértices por área.');
 if(tool.mode==='polygon'||tool.mode==='circle'&&points.length===1)return{study,tool:{...tool,points}};
 const geometry=tool.mode==='circle'?circleFromPoints(points[0],points[1]):asset?.geometry||{type:'Point',coordinates:point};
 const selectedAsset=tool.mode==='point'?asset:null;
 const selection={id:selectionId,name:selectedAsset?.name?.slice(0,160)||study.selections.find(s=>s.id===tool.replace_id)?.name||`${tool.mode==='circle'?'Círculo':'Punto'} ${study.selections.length+1}`,geometry,asset_id:selectedAsset?.asset_id||null,source:{name:selectedAsset?'Inventario de BACKSTAGE':'Selección del usuario en el mapa'},...(tool.mode==='circle'?{drawn_as:'circle',circle:{center:points[0],radius_m:circleDistance(points[0],points[1])}}:{})};
 return{study:appendSelection(study,selection,tool.replace_id),tool:{mode:tool.mode,replace_id:null,points:[]}};
}
