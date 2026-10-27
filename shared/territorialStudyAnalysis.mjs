import { decimal, fraction, add, subtract, multiply, divide, compare, roundedUnits } from './decimal.mjs';
import { evaluateComparison } from './comparison.mjs';
export const STUDY_ENGINE='backstage-territorial-compare-1';
const z=fraction(0n),hundred=fraction(100n),twelve=fraction(12n);
function format(r){const u=roundedUnits(r,8),s=(u<0n?-u:u).toString().padStart(9,'0');return `${u<0n?'-':''}${s.slice(0,-8)}.${s.slice(-8)}`.replace(/0+$/,'').replace(/\.$/,'');}
export function financialMetrics(input={}){
 const get=k=>input[k]==null?null:decimal(input[k]).ratio,currency=input.currency||null;
 const m={};const set=(key,value,unit,method)=>{if(value!==null)m[key]={value:format(value),unit,method,data_status:'derived_from_declared_inputs'};};
 const area=get('area_m2'),rent=get('monthly_rent'),price=get('purchase_price'),revenue=get('monthly_revenue'),variable=get('monthly_variable_cost'),fixed=get('monthly_fixed_cost'),expenses=get('annual_expenses'),vacancy=get('vacancy_pct');
 set('property_area_m2',area,'m²','declared_property_area');
 if(currency){
  set('asking_price',price,currency,'declared_offer_or_acquisition_not_closed_transaction');
  if(area&&compare(area,z)>0){if(rent)set('rent_per_m2',divide(rent,area),`${currency}/m²/mes`,'monthly_rent / declared_property_area');if(price)set('asking_price_per_m2',divide(price,area),`${currency}/m²`,'declared_price / declared_property_area');}
  if(rent&&price&&compare(price,z)>0)set('gross_yield_pct',multiply(divide(multiply(rent,twelve),price),hundred),'%','monthly_rent * 12 / declared_price; before vacancy and expenses');
  if(rent&&expenses&&vacancy){const cash=subtract(multiply(multiply(rent,twelve),subtract(fraction(1n),divide(vacancy,hundred))),expenses);set('annual_cash_flow',cash,`${currency}/año`,'annual_rent * (1 - declared_vacancy) - declared_annual_expenses');if(price&&compare(price,z)>0)set('net_yield_pct',multiply(divide(cash,price),hundred),'%','declared_net_annual_cash_flow / declared_price');}
  if(revenue&&variable&&fixed){const profit=subtract(subtract(revenue,variable),fixed);set('operating_profit',profit,`${currency}/mes`,'declared_revenue - declared_variable_cost - declared_fixed_cost');if(compare(revenue,z)>0){set('operating_margin_pct',multiply(divide(profit,revenue),hundred),'%','operating_profit / declared_revenue');const contribution=subtract(fraction(1n),divide(variable,revenue));if(compare(contribution,z)>0)set('break_even_revenue',divide(fixed,contribution),`${currency}/mes`,'fixed_cost / (1 - variable_cost / revenue); proportional variable costs assumed');else m.break_even_status={value:null,unit:null,method:'Non-positive contribution margin: no finite break-even under these assumptions',data_status:'infeasible'};}}
 }
 return m;
}
const descriptors={rent_per_m2:{name:'Arriendo por superficie aportada',direction:'cost'},asking_price_per_m2:{name:'Precio por superficie aportada',direction:'cost'},gross_yield_pct:{name:'Rentabilidad bruta potencial',direction:'benefit'},operating_margin_pct:{name:'Margen operativo aportado',direction:'benefit'},area_m2:{name:'Superficie del área dibujada',direction:'benefit'},asking_price:{name:'Precio total aportado',direction:'cost'}};
function defaults(category){if(category==='restaurants')return['rent_per_m2','operating_margin_pct'];if(category==='land')return['asking_price_per_m2'];if(category==='territories'||category==='neighborhoods')return[];return['rent_per_m2','gross_yield_pct'];}
export function analyzeStudy(study,resolved,pairwise,calculatedAt){
 const alternatives=resolved.map(r=>({...r,metrics:{...financialMetrics(r.financial),...(r.measurement?.areaM2!=null?{area_m2:{value:String(r.measurement.areaM2),unit:'m²',method:'spherical_polygon_area_of_drawn_selection',data_status:'computed_from_geometry'}}:{})}}));
 const criteria=[],observations=Object.create(null),omitted=[];
 for(const [id,d]of Object.entries(descriptors)){
  const weight=study.weights[id]??(defaults(study.category).includes(id)?'1':'0');
  const data=alternatives.map(a=>a.metrics[id]),complete=data.every(m=>m?.value!=null)&&new Set(data.map(m=>m?.unit)).size===1;
  if(!complete){omitted.push({id,name:d.name,reason:'No hay datos de la misma unidad para todas las alternativas.'});continue;}
  criteria.push({id,...d,definition:data[0].method,unit:data[0].unit,source:'Datos explícitos del estudio y geometrías seleccionadas',weight,normalization:'minmax',missing:'block'});
  for(const [index,a]of alternatives.entries()){observations[a.id]||=Object.create(null);observations[a.id][id]={value:data[index].value,unit:data[index].unit,source:data[index].method,data_type:'DERIVED',observed_at:calculatedAt};}
 }
 const active=criteria.filter(c=>Number(c.weight)>0);let ranking=null;
 if(active.length)ranking=evaluateComparison({candidates:alternatives.map(a=>({id:a.id,name:a.name,lng:a.anchor[0],lat:a.anchor[1]})),criteria:active,observations});
 return{engine:STUDY_ENGINE,calculated_at:calculatedAt,status:ranking?.status==='ready'?'relative_comparison':'descriptive_comparison',alternatives,pairwise,ranking:ranking?.status==='ready'?ranking:null,criteria,omitted_criteria:omitted,
  limitations:['La puntuación, si existe, es relativa a estos criterios y alternativas; no es probabilidad de éxito ni recomendación certificada.','No se imputan ceros ni precios a indicadores ausentes. Los criterios incompletos no entran en el ranking.','Pesos iniciales iguales solo para indicadores financieros comparables; no están calibrados para un mercado o una cadena.','Las áreas y distancias son cálculos esféricos aproximados, no levantamientos ni distancias viales.','La oferta, el dato aportado y la estimación no son una transacción cerrada ni un avalúo certificado.','Los conteos públicos describen una muestra cartográfica parcial, no demanda, aforo ni cobertura completa.'],confidence:null,commercial_success_probability:null};
}
