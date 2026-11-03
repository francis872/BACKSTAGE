// UI state only: selections, drafts and authorization stay in their existing owners.
export const EXPLORER_TOOLS=Object.freeze([
  {id:'search',label:'Buscar lugar',group:'Mapa'},
  {id:'layers',label:'Capas del mapa',group:'Mapa'},
  {id:'terrain',label:'Terreno y vistas',group:'Mapa'},
  {id:'selection',label:'Seleccionar geometría',group:'Mapa'},
  {id:'selection-info',label:'Lugar seleccionado',group:'Mapa'},
  {id:'official',label:'Datos oficiales del lugar',group:'Mapa'},
  {id:'portfolio-projects',label:'Proyectos',page:'portfolio-projects',group:'Trabajo'},
  {id:'portfolio-assets',label:'Activos',page:'portfolio-assets',group:'Trabajo'},
  {id:'portfolio-comparator',label:'Comparar',page:'portfolio-comparator',group:'Trabajo'},
  {id:'soi-routes',label:'Planificar rutas',page:'soi-routes',group:'Trabajo'},
  {id:'weather',label:'Airheart · meteorología',group:'Contexto'},
  {id:'gio',label:'GIO · fuentes geográficas',group:'Contexto'},
  {id:'property',label:'Propiedad Horizontal',group:'Contexto'},
  {id:'advanced',label:'Búsqueda y rutas avanzadas',group:'Avanzadas'},
  {id:'terrain-source',label:'Fuente del relieve',group:'Avanzadas'},
  {id:'map-info',label:'Información cartográfica',group:'Avanzadas'},
  {id:'intelligence-evaluations',label:'Analizar',page:'intelligence-evaluations',group:'Avanzadas'},
  {id:'soi',label:'SOI',page:'soi',group:'Avanzadas'},
  {id:'mission-control',label:'Supervisar',page:'mission-control',group:'Avanzadas'},
  {id:'earthart',label:'Contexto del lugar',page:'earthart',group:'Avanzadas'},
  {id:'reports',label:'Resultados y exportaciones',page:'reports',group:'Avanzadas'},
  {id:'probability-engine',label:'Simular escenarios',page:'probability-engine',group:'Avanzadas'},
  {id:'intelligence-risks',label:'Riesgos',page:'intelligence-risks',group:'Avanzadas'},
  {id:'intelligence-opportunities',label:'Oportunidades',page:'intelligence-opportunities',group:'Avanzadas'},
  {id:'intelligence-recommendations',label:'Decisiones',page:'intelligence-recommendations',group:'Avanzadas'},
  {id:'clean-com',label:'Referencia histórica Clean Com',page:'clean-com',group:'Avanzadas'},
]);
export const panelLabel=id=>EXPLORER_TOOLS.find(tool=>tool.id===id)?.label||'Herramienta contextual';
export const initialPanelState=()=>({activeId:null,retainedIds:[],minimizedIds:[],changedIds:[]});
const valid=id=>typeof id==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(id);
export function panelReducer(state,event){
  const id=event.id;
  if(!valid(id))return state;
  if(event.type==='open'&&state.activeId===id&&state.retainedIds.includes(id))return state;
  if(event.type==='open')return{
    ...state,activeId:id,retainedIds:[...new Set([...state.retainedIds,id])],
    minimizedIds:[...new Set([...state.minimizedIds,...(state.activeId&&state.activeId!==id?[state.activeId]:[])])].filter(item=>item!==id),
  };
  if(event.type==='minimize'&&state.retainedIds.includes(id))return{...state,activeId:state.activeId===id?null:state.activeId,minimizedIds:[...new Set([...state.minimizedIds,id])]};
  if(event.type==='close')return{...state,activeId:state.activeId===id?null:state.activeId,retainedIds:state.retainedIds.filter(item=>item!==id),minimizedIds:state.minimizedIds.filter(item=>item!==id),changedIds:state.changedIds.filter(item=>item!==id)};
  if(event.type==='changed'&&state.retainedIds.includes(id)&&!state.changedIds.includes(id))return{...state,changedIds:[...state.changedIds,id]};
  if(event.type==='clean'&&state.changedIds.includes(id))return{...state,changedIds:state.changedIds.filter(item=>item!==id)};
  return state;
}
