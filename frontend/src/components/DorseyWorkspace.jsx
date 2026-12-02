import {lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {apiRequest} from '../lib/api';
import {coordinatesOf} from '../lib/territory';
import {createDorseyClient} from '../lib/dorseyClient.mjs';
import {createDorseyPreloader} from '../lib/dorseyPreload.mjs';
import {ExplorerPanel,ExplorerPanelsProvider} from './ExplorerPanels';
import ExplorerTools from './ExplorerTools';
import TerritoryLiveBar from './TerritoryLiveBar';
import './DorseyWorkspace.css';

const NativeMap=lazy(()=>import('../pages/NativeTerritorialExplorer'));
const PAGE_TASK={'territorial-explorer':'explore',feed:'read-feed',profile:'profile','organization-settings':'manage-organization','portfolio-projects':'manage-projects','portfolio-assets':'manage-assets','portfolio-comparator':'compare'};
const TASK_PAGE={...Object.fromEntries(Object.entries(PAGE_TASK).map(([page,task])=>[task,page])),'professional-work':'portfolio-projects','build-home':'portfolio-projects','find-professionals':'feed','offer-services':'feed'};
const COMPONENT_PAGE={account:'profile',feed:'feed',explorer:'territorial-explorer',projects:'portfolio-projects',assets:'portfolio-assets',comparison:'portfolio-comparator',organization:'organization-settings'};
const MAP_TOOLS=[{id:'search',label:'Buscar lugar',group:'Mapa'},{id:'selection',label:'Seleccionar y medir',group:'Mapa'},{id:'terrain',label:'Vistas del territorio',group:'Mapa'}];
const blankState=()=>({filters:{},selection:null,drafts:{}});
const command=()=>crypto.randomUUID();
const pointerKey=user=>`backstage:dorsey:reference:${user.user_id}:${user.organization_id||'personal'}`;
const sameContext=(a,b)=>a?.kind===b?.kind&&String(a?.id)===String(b?.id);
const isActive=world=>['ACTIVO','RECUPERADO'].includes(world?.lifecycle?.state);
const quiet=error=>error?.name==='AbortError'||error?.code==='DORSEY_CONTEXT_CHANGED';
const PERSONAL_ORGANIZATION_NOTICE='Para unirte a una organización, revisa las invitaciones en Tu cuenta. La administración de una organización requiere una membresía vigente.';
const projectStatus=value=>({pending:'Pendiente',draft:'Borrador',queued:'En espera',running:'En curso',processing:'Procesando',completed:'Completado',complete:'Completado',failed:'Con errores',cancelled:'Cancelado',canceled:'Cancelado',archived:'Archivado',active:'Activo',paused:'En pausa',ready:'Listo',approved:'Aprobado',rejected:'Rechazado'}[String(value||'').toLowerCase()]||(value?'Estado por revisar':'Sin estado declarado'));

function ProjectRecord({client,context,allowedActions,initialDraft,onDraftChange,onResource}) {
 const [record,setRecord]=useState(null),[name,setName]=useState(initialDraft?.name||''),[error,setError]=useState(''),[savedMessage,setSavedMessage]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0),changed=useRef(Boolean(initialDraft?.name)),saving=useRef(false);
 const [expanded,setExpanded]=useState(true),resourceCallback=useRef(onResource);resourceCallback.current=onResource;
 useEffect(()=>{let live=true;setRecord(null);setError('');setSavedMessage('');client.project(context.id).then(data=>{if(live){setRecord(data);resourceCallback.current?.(data);if(!changed.current)setName(data.data.project_name||'');}}).catch(e=>{if(live&&!quiet(e))setError(e.message);});return()=>{live=false;};},[client,context.id,retry]);
 const save=async event=>{event.preventDefault();if(saving.current)return;saving.current=true;setBusy(true);setError('');setSavedMessage('');try{const result=await client.updateProject(context.id,{revision:record.data.dorsey_revision,name:name.trim()});setRecord(previous=>({...previous,...result,data:{...previous?.data,...result.data}}));setName(result.data.project_name);changed.current=false;onDraftChange?.({});setSavedMessage('El nombre del proyecto quedó guardado.');}catch(e){if(!quiet(e))setError(e.message);}finally{saving.current=false;setBusy(false);}};
 return <aside className="dorsey-project-card" aria-label="Proyecto compartido" data-dorsey-component="projects"><header><div><h2>Proyecto compartido</h2>{record&&<h3>{record.data.project_name}</h3>}</div><button type="button" className="secondary" aria-expanded={expanded} aria-controls="dorsey-project-details" onClick={()=>setExpanded(value=>!value)}>{expanded?'Reducir':'Ver detalles'}</button></header>{error&&<div role="alert"><p>{error}</p><button type="button" className="secondary" onClick={()=>setRetry(v=>v+1)}>Volver a consultar</button></div>}{savedMessage&&<p role="status">{savedMessage}</p>}<div id="dorsey-project-details" hidden={!expanded}>{record?<><p>Acceso limitado a este proyecto. Los demás recursos de su organización no forman parte de este entorno.</p><p>Estado: {projectStatus(record.data.status)}</p>{record.permissions?.update&&allowedActions.includes('update')&&<form onSubmit={save} aria-busy={busy||undefined}><label htmlFor="dorsey-project-name">Nombre del proyecto</label><input id="dorsey-project-name" required maxLength={160} value={name} disabled={busy} onChange={e=>{changed.current=true;setName(e.target.value);onDraftChange?.({name:e.target.value});}}/><button disabled={busy||!name.trim()}>{busy?'Guardando…':'Guardar nombre'}</button></form>}</>:!error&&<p role="status">Consultando el proyecto autorizado…</p>}</div></aside>;
}

function ContextMap({user,client,context,state,onState,project,projectActions}) {
 const [contextValue,setContextValue]=useState(()=>({mapContext:state.map_camera||undefined,territory:state.selection?.geometry?{name:state.selection.name,geometry:state.selection.geometry,coordinates:state.selection.coordinates}:undefined}));
 const locationRestored=useRef(Boolean(state.map_camera||state.selection));
 const request=useCallback(async(path,options={})=>{
  const parsed=new URL(path,'https://backstage.invalid');
  const geographic=/^\/geography\/(capabilities|geocode|autocomplete)$/.exec(parsed.pathname);
  if(geographic){const result=await client.publicGeography(context,geographic[1],Object.fromEntries(parsed.searchParams),{signal:options.signal});return new Response(JSON.stringify(result),{status:200,headers:{'Content-Type':'application/json'}});}
  if(path!=='/spatial/measure')throw new Error('Esta herramienta no está disponible en este contexto.');
  const body=typeof options.body==='string'?JSON.parse(options.body):options.body;
  const result=await client.measure(context,body?.geometry);
  return new Response(JSON.stringify(result),{status:200,headers:{'Content-Type':'application/json'}});
 },[client,context.kind,context.id]);
 const select=useCallback(geometry=>{locationRestored.current=true;onState({selection:{kind:'territory',geometry,...(geometry.type==='Point'?{coordinates:geometry.coordinates}:{}),name:'Selección aportada en el mapa'}});},[onState]);
 const projectLoaded=useCallback(record=>{
  if(locationRestored.current)return;
  const territory=record.data?.metadata?.territory,coordinates=coordinatesOf(territory);
  if(!coordinates)return;locationRestored.current=true;
  const mapContext={center:coordinates,zoom:14},name=(territory.name||territory.displayName||record.data.project_name||'Ubicación registrada del proyecto').slice(0,200);
  setContextValue(old=>({...old,territory:{...territory,name,coordinates},mapContext}));
  onState({map_camera:mapContext,selection:{kind:'territory',coordinates,name}});
 },[onState]);
 const locate=place=>{if(!place?.coordinates)return;const geometry={type:'Point',coordinates:place.coordinates};select(geometry);setContextValue(old=>({...old,territory:{name:place.name||'Ubicación aportada',coordinates:place.coordinates},mapContext:{...old.mapContext,center:place.coordinates,zoom:14}}));};
 const publicExperience=useMemo(()=>({mode:'dorsey',request,onSelect:select}),[request,select]);
 return <div className="explorer-workspace-frame"><ExplorerPanelsProvider><section className="unified-explorer dorsey-map" aria-label="Explorador Territorial"><ExplorerTools tools={MAP_TOOLS} onLocation={locate}/><Suspense fallback={<p role="status" className="dorsey-map-opening">Abriendo el mapa…</p>}><NativeMap user={user} embedded publicExperience={publicExperience} operationalContext={contextValue} onCameraChange={map_camera=>onState({map_camera})} onNavigate={(page,patch)=>{if(patch?.mapContext)onState({map_camera:patch.mapContext});}}/></Suspense><ExplorerPanel id="search" label="Buscar lugar">{({visible})=><TerritoryLiveBar compact active={visible} request={request} privateAccess={false} operationalContext={contextValue} onSelect={locate}/>}</ExplorerPanel>{project&&<ProjectRecord client={client} context={context} allowedActions={projectActions} initialDraft={state.drafts.projects} onDraftChange={draft=>onState({drafts:{...state.drafts,projects:draft}})} onResource={projectLoaded}/>}<details className="dorsey-map-note"><summary>Selección y mediciones</summary><p>{state.selection?'Selección guardada con el entorno. ':'Selecciona un punto o usa las herramientas del mapa. '}Las mediciones utilizan la geometría aportada; no certifican límites prediales.</p></details></section></ExplorerPanelsProvider></div>;
}

/** Lifecycle commands are issued only by deliberate navigation or explicit buttons. */
export default function DorseyWorkspace({user,page,operationalContext,renderPage,renderOrganizationExplorer,legacyContent,onCommitNavigation,onRegisterNavigator,onSwitchOrganization,onContextChange}) {
 const baseContext=useMemo(()=>({kind:user.organization_id?'organization':'personal',id:String(user.organization_id||user.user_id)}),[user.user_id,user.organization_id]);
 const [context,setContext]=useState(baseContext),[contexts,setContexts]=useState([{...baseContext,label:user.organization_name||'Mi espacio personal'}]);
 const [task,setTask]=useState(baseContext.kind==='personal'&&page==='organization-settings'?'profile':PAGE_TASK[page]||'explore'),[world,setWorld]=useState(null),[prepared,setPrepared]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[legacy,setLegacy]=useState(false),[retry,setRetry]=useState(0);
 const [preferences,setPreferences]=useState(null),[profession,setProfession]=useState(''),[saveData,setSaveData]=useState(false),[viewState,setViewState]=useState(blankState),[dirty,setDirty]=useState(false);
 const [tasks,setTasks]=useState([]),[activeProfile,setActiveProfile]=useState('principal');
 const [legacyApi,setLegacyApi]=useState(false);
 const live=useRef(true),current=useRef(null),state=useRef(blankState()),pending=useRef(Promise.resolve()),retryWork=useRef(null),savedPointer=useRef(null),handlers=useRef({}),generation=useRef(0);
 const worldReferences=useRef(new Map()),pendingCarry=useRef(null);
 const materializedContent=useRef(null),recoverControl=useRef(null),pendingFocus=useRef(null);
 const clientLifetimes=useRef(new Map());
 const pendingReasons=useRef(new Set()),[unsafePending,setUnsafePending]=useState(0);
 const pendingChanged=useCallback((source,value)=>{if(value)pendingReasons.current.add(source);else pendingReasons.current.delete(source);setUnsafePending(pendingReasons.current.size);},[]);
 const pendingAccount=useCallback(value=>pendingChanged('los formularios de la cuenta',value),[pendingChanged]);
 const pendingAssets=useCallback(value=>pendingChanged('el formulario inmobiliario',value),[pendingChanged]);
 const pendingPanels=useCallback(ids=>pendingChanged('las herramientas del mapa',ids.some(id=>!['portfolio-projects','portfolio-assets','portfolio-comparator'].includes(id))),[pendingChanged]);
 const invalidateRef=useRef(null);
 invalidateRef.current=()=>{
  current.current=null;savedPointer.current=null;worldReferences.current.clear();pendingCarry.current=null;pendingFocus.current=null;retryWork.current=null;pendingReasons.current.clear();setUnsafePending(0);preloader.cancel();state.current=blankState();
  const personalContext={kind:'personal',id:String(user.user_id)};
  client.setContext(personalContext);setContext(personalContext);setContexts([{...personalContext,label:'Mi espacio personal'}]);setTask('read-feed');setNotice('');
  setWorld(null);setPrepared(null);setViewState(state.current);setDirty(false);onContextChange?.(personalContext,'Mi espacio personal');onCommitNavigation('feed',{clearWorkspace:true,replaceWorkspace:true});
  setError('El acceso o la versión del entorno cambió. Retiramos sus datos y referencias. Vuelve a preparar un contexto autorizado.');try{sessionStorage.removeItem(pointerKey(user));}catch{}
 };
 const client=useMemo(()=>createDorseyClient({request:apiRequest,userId:user.user_id,onInvalidate:()=>invalidateRef.current?.()}),[user.user_id,user.organization_id]);
 const preloader=useMemo(()=>createDorseyPreloader(),[client]);
 const patchState=useCallback(patch=>{let next=patch;if(patch.map_camera){const {center,zoom,pitch,bearing}=patch.map_camera;next={...patch,map_camera:{center,zoom,pitch,bearing}};}state.current={...state.current,...next};setViewState(state.current);setDirty(true);},[]);
 const draftChanged=useCallback(draft=>{patchState({drafts:{...state.current.drafts,feed:draft}});},[patchState]);
 const projectsDraftChanged=useCallback(draft=>patchState({drafts:{...state.current.drafts,projects:draft}}),[patchState]);
 const assetsDraftChanged=useCallback(draft=>patchState({drafts:{...state.current.drafts,assets:draft}}),[patchState]);
 const setPointer=useCallback(value=>{savedPointer.current=value;if(value)worldReferences.current.set(value.manifest.world_id,true);try{if(value)sessionStorage.setItem(pointerKey(user),JSON.stringify({world_id:value.manifest.world_id,spec:value.spec,user_id:String(user.user_id)}));else sessionStorage.removeItem(pointerKey(user));}catch{}},[user.user_id,user.organization_id]);
 const adopt=useCallback((value,{carry}={})=>{if(!live.current)return;current.current=value;setWorld(value);setContext(value.manifest.context);setTask(value.spec.task);setPrepared(null);setNotice('');const restored=value.saved_state||blankState();state.current={...blankState(),...restored,...(carry?{drafts:carry.drafts,filters:carry.filters,map_camera:carry.map_camera,selection:carry.selection}:{})};setViewState(state.current);setDirty(Boolean(carry));setPointer(value);preloader.schedule(value.manifest).catch(()=>{});},[setPointer,preloader]);
 const run=useCallback(work=>{
  const operation=pending.current.catch(()=>{}).then(async()=>{if(!live.current)return;setBusy(true);setError('');try{await work();retryWork.current=null;if(live.current)setError('');}catch(e){if(!quiet(e)&&live.current){setError(e.message||'No pudimos completar el cambio. Tu borrador sigue abierto.');retryWork.current=[401,403,404,410].includes(e.status)?null:work;}}finally{if(live.current)setBusy(false);}});
  pending.current=operation;return operation;
 },[]);
 const persist=useCallback(async(suspend=false)=>{
  if(pendingReasons.current.size)throw new Error(`Conservamos tu entorno abierto: usa Guardar o Cancelar en ${[...pendingReasons.current].join(' y ')} antes de guardar el entorno, suspender o cambiar de contexto. Estos formularios no se incluyen en el borrador del entorno.`);
  const active=current.current;if(!active||!isActive(active))return active;
  const body={revision:active.lifecycle.revision,command_key:command(),state:state.current};
  const value=await(suspend?client.suspend(active.manifest.world_id,body):client.save(active.manifest.world_id,body));
  current.current=value;setWorld(value);setPointer(value);setDirty(false);return value;
 },[client,setPointer]);
 const activate=useCallback(async(resolution,carry)=>{
  let value;
  if(worldReferences.current.has(resolution.manifest.world_id)){
   value=await client.getWorld(resolution.manifest.world_id);
   if(value.lifecycle.state==='SUSPENDIDO')value=await client.recover(value.manifest.world_id,{revision:value.lifecycle.revision,command_key:command(),intention:'open_context'});
  }else{
   try{value=await client.activate(resolution,{intention:resolution.spec.context.kind==='project'?'open_project':'open_context'});}catch(error){if(error.status!==409)throw error;client.setContext(resolution.spec.context);value=await client.getWorld(resolution.manifest.world_id);if(value.lifecycle.state==='SUSPENDIDO')value=await client.recover(value.manifest.world_id,{revision:value.lifecycle.revision,command_key:command(),intention:'open_context'});}
  }
  adopt(value,{carry});return value;
 },[client,adopt]);
 const navigateWorld=useCallback((targetPage,patch=null,options={})=>run(async()=>{
  const nextContext=options.context||context,personalOrganization=nextContext.kind==='personal'&&targetPage==='organization-settings',destinationPage=personalOrganization?'profile':targetPage,nextTask=personalOrganization?'profile':options.task||PAGE_TASK[destinationPage];
  if(!nextTask){await persist(true);preloader.cancel();current.current=null;setWorld(null);setLegacy(true);onCommitNavigation(destinationPage,patch);return;}
  if(!options.force&&isActive(current.current)&&sameContext(current.current.manifest.context,nextContext)&&current.current.spec.task===nextTask){if(patch?.mapContext)patchState({map_camera:patch.mapContext});const coordinates=coordinatesOf(patch?.territory);if(coordinates)patchState({selection:{kind:'territory',coordinates,name:(patch.territory.name||patch.territory.displayName||'Lugar seleccionado').slice(0,200),...(patch.territory.geometry?{geometry:patch.territory.geometry}:{})}});if(personalOrganization)setNotice(PERSONAL_ORGANIZATION_NOTICE);onCommitNavigation(destinationPage,patch);return;}
  const old=current.current,carry=old?(sameContext(old.manifest.context,nextContext)?state.current:null):pendingCarry.current;pendingCarry.current=carry;
  await persist(true);preloader.cancel();
  if((nextContext.kind==='organization'&&String(user.organization_id)!==nextContext.id)||(nextContext.kind==='personal'&&user.organization_id)){
   const changed=await onSwitchOrganization(nextContext.kind==='organization'?Number(nextContext.id):null);if(!changed)throw new Error('No se pudo cambiar de contexto. Tu trabajo quedó guardado.');
   onCommitNavigation(destinationPage,{clearWorkspace:true});return;
  }
  current.current=null;setWorld(null);setViewState(blankState());setDirty(false);setContext(nextContext);setTask(nextTask);setLegacy(false);client.setContext(nextContext);
  const resolution=await client.prepare({context:nextContext,task:nextTask,...(old?{previous_world_id:old.manifest.world_id}:{})});setPrepared(resolution);
  if(resolution.manifest.status==='infeasible'){setNotice('La tarea necesita recursos o permisos que no están disponibles en este contexto. Elige otra tarea.');return;}
  await activate(resolution,carry);pendingCarry.current=null;
  onContextChange?.(nextContext,contexts.find(row=>sameContext(row,nextContext))?.label);
  if(personalOrganization)setNotice(PERSONAL_ORGANIZATION_NOTICE);
  onCommitNavigation(destinationPage,nextContext.kind==='project'?{clearWorkspace:true}:patch);
 }),[run,context,persist,preloader,onCommitNavigation,patchState,user.organization_id,onSwitchOrganization,client,activate,contexts,onContextChange]);
 handlers.current={navigateWorld,legacyApi,restoreNavigation:()=>{const value=current.current;const entry=value?.manifest.components.find(row=>row.id===value.manifest.navigation.entry);if(entry)onCommitNavigation(COMPONENT_PAGE[entry.component]||page,{...(operationalContext||{clearWorkspace:true}),replaceWorkspace:true});}};
 useEffect(()=>{onRegisterNavigator(legacyApi?null:(target,patch,options)=>handlers.current.navigateWorld(target,patch,options));return()=>onRegisterNavigator(null);},[onRegisterNavigator,legacyApi]);
 useEffect(()=>{const back=()=>{if(handlers.current.legacyApi)return;const previous=current.current?.manifest.world_id,restore=handlers.current.restoreNavigation;handlers.current.navigateWorld(new URLSearchParams(location.search).get('page')||'territorial-explorer',{replaceWorkspace:true}).then(()=>{if(previous&&current.current?.manifest.world_id===previous)restore();});};window.addEventListener('popstate',back);return()=>window.removeEventListener('popstate',back);},[]);
 useEffect(()=>{const ticket={};clientLifetimes.current.set(client,ticket);return()=>{preloader.cancel();queueMicrotask(()=>{if(clientLifetimes.current.get(client)===ticket){clientLifetimes.current.delete(client);client.dispose();}});};},[client,preloader]);

 useEffect(()=>{
  live.current=true;client.setContext(baseContext);setContext(baseContext);const version=++generation.current;
  const initialize=async()=>{
   setBusy(true);setError('');setLegacy(false);setLegacyApi(false);
   try{
    const listed=await client.listContexts();if(!live.current||version!==generation.current)return;setContexts(listed.data||[]);
    const catalog=await client.catalog();if(!live.current||version!==generation.current)return;setTasks(catalog.tasks||[]);
    const prefs=await client.getPreferences();if(!live.current||version!==generation.current)return;setPreferences(prefs);setActiveProfile(prefs.active_profile||'principal');setProfession(prefs.profiles?.find(p=>p.id===prefs.active_profile)?.profession||'');setSaveData(prefs.preferences?.saveData===true);
    let pointer;try{pointer=JSON.parse(sessionStorage.getItem(pointerKey(user))||'null');}catch{}
    const personalOrganization=baseContext.kind==='personal'&&page==='organization-settings';
    if(!personalOrganization&&pointer?.user_id===String(user.user_id)&&pointer.spec?.context&&listed.data?.some(row=>sameContext(row,pointer.spec.context))){
     client.setContext(pointer.spec.context);setContext(pointer.spec.context);setTask(pointer.spec.task);
     try{const restored=await client.getWorld(pointer.world_id);if(!live.current)return;adopt(restored);onContextChange?.(restored.manifest.context,listed.data.find(row=>sameContext(row,restored.manifest.context))?.label);return;}catch(e){if(![403,404,409,410].includes(e.status))throw e;setPointer(null);setError('El entorno anterior ya no está disponible. Puedes abrir uno nuevo.');client.setContext(baseContext);setContext(baseContext);}
    }
    const nextTask=personalOrganization?'profile':PAGE_TASK[page]||'explore';const value=await client.prepare({context:baseContext,task:nextTask});if(!live.current)return;setPrepared(value);setTask(nextTask);if(personalOrganization)setNotice(PERSONAL_ORGANIZATION_NOTICE);
   }catch(e){if(!live.current||quiet(e))return;if(e.status===404){setLegacyApi(true);setLegacy(true);}else setError(e.message);}
   finally{if(live.current)setBusy(false);}
  };initialize();
  return()=>{live.current=false;generation.current++;preloader.cancel();};
 },[client,preloader,baseContext,retry]);

 useEffect(()=>{
  let checking=false;const check=async()=>{const value=current.current;if(!value||checking||busy)return;checking=true;try{const fresh=await client.getWorld(value.manifest.world_id);if(live.current&&current.current?.manifest.world_id===fresh.manifest.world_id){current.current=fresh;setWorld(fresh);}}catch(e){if(live.current&&!quiet(e)&&![401,403,404,409,410].includes(e.status))setError('No pudimos comprobar el acceso. Conservamos tu borrador; vuelve a consultar.');}finally{checking=false;}};
  window.addEventListener('focus',check);const timer=setInterval(check,20000);return()=>{window.removeEventListener('focus',check);clearInterval(timer);};
 },[client,busy]);
 useEffect(()=>{if(!dirty&&!unsafePending)return;const warn=event=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty,unsafePending]);
 useEffect(()=>{
  if(busy||!pendingFocus.current)return;
  const target=pendingFocus.current==='content'?materializedContent.current:recoverControl.current;
  pendingFocus.current=null;target?.focus({preventScroll:true});
 },[busy,world?.lifecycle.state,world?.manifest.world_id]);
 const open=()=>run(async()=>{if(!prepared)return;await activate(prepared,pendingCarry.current);pendingCarry.current=null;pendingFocus.current='content';onCommitNavigation(TASK_PAGE[task]||page,context.kind==='project'?{clearWorkspace:true}:null);});
 const suspend=()=>run(async()=>{await persist(true);pendingFocus.current='recover';});
 const recover=()=>run(async()=>{if(!current.current)return;const value=await client.recover(current.current.manifest.world_id,{revision:current.current.lifecycle.revision,command_key:command(),intention:'open_context'});adopt(value);pendingFocus.current='content';});
 const savePreferences=event=>{event.preventDefault();run(async()=>{
  await persist(true);pendingCarry.current=state.current;const profiles=[...(preferences?.profiles||[])];const profileId=activeProfile;const profile={id:profileId,profession:profession.trim(),interests:profiles.find(p=>p.id===profileId)?.interests||[],needs:profiles.find(p=>p.id===profileId)?.needs||[]};const index=profiles.findIndex(p=>p.id===profileId);if(index>=0)profiles[index]=profile;else profiles.push(profile);
  const result=await client.savePreferences({revision:preferences?.revision||0,settings:{profiles,active_profile:profileId,preferences:{...preferences?.preferences,saveData}}});setPreferences(result);current.current=null;setWorld(null);setPointer(null);preloader.cancel();
  const value=await client.prepare({context,task});setPrepared(value);setNotice('Preferencias guardadas. La profesión es una declaración personal y no concede permisos ni acredita formación. Abre el entorno para aplicar la nueva composición.');
 });};
 const manifest=world?.manifest,entry=manifest?.components.find(row=>row.id===manifest.navigation.entry&&row.materialized),materialized=manifest?.components.filter(row=>row.materialized)||[],active=isActive(world),suspended=world?.lifecycle.state==='SUSPENDIDO';
 const actions=component=>materialized.find(row=>row.component===component)?.actions.map(row=>row.action)||[];
 const map=active&&materialized.some(row=>row.component==='explorer');
 if(legacy)return legacyContent;
 return <section className={`dorsey-workspace ${map?'dorsey-workspace-map':''}`} data-dorsey-state={world?.lifecycle.state||prepared?.lifecycle.state||'AUSENTE'} data-dorsey-context={context.kind} aria-label="Entorno de trabajo" aria-busy={busy||undefined}>
  <div className="dorsey-context-bar">
   <label>Contexto activo<select aria-label="Contexto activo" value={`${context.kind}:${context.id}`} disabled={busy} onChange={event=>{const [kind,id]=event.target.value.split(':');const next={kind,id};navigateWorld(kind==='project'?'portfolio-projects':page,null,{context:next,task:kind==='project'?'professional-work':task,force:true});}}>{contexts.map(row=><option key={`${row.kind}:${row.id}`} value={`${row.kind}:${row.id}`}>{row.label}</option>)}</select></label>
   <label>Qué necesitas hacer<select aria-label="Qué necesitas hacer" value={task} disabled={busy} onChange={event=>{const next=event.target.value;navigateWorld(TASK_PAGE[next],null,{task:next,force:true});}}>{tasks.map(({id,label})=><option value={id} key={id}>{label}</option>)}</select></label>
   <div className="dorsey-lifecycle-actions">{active?<><button type="button" className="secondary" disabled={busy} onClick={()=>run(async()=>{await persist();setNotice('Tu trabajo quedó guardado de forma protegida.');})}>Guardar entorno</button><button type="button" className="secondary" disabled={busy} onClick={suspend}>Suspender entorno</button></>:suspended?<button ref={recoverControl} type="button" data-dorsey-action="recover" disabled={busy} onClick={recover}>Recuperar entorno</button>:<button type="button" disabled={busy||!prepared||prepared.manifest.status==='infeasible'} onClick={open}>Abrir entorno</button>}</div>
   <details className="dorsey-preferences"><summary>Mis preferencias</summary><form onSubmit={savePreferences}>{preferences?.profiles?.length>0&&<><label htmlFor="dorsey-profile">Perfil declarado</label><select id="dorsey-profile" value={activeProfile} onChange={event=>{const id=event.target.value;setActiveProfile(id);setProfession(preferences.profiles.find(profile=>profile.id===id)?.profession||'');}}>{preferences.profiles.map(profile=><option key={profile.id} value={profile.id}>{profile.profession||'Perfil sin profesión'}</option>)}{!preferences.profiles.some(profile=>profile.id===activeProfile)&&<option value={activeProfile}>Nuevo perfil</option>}</select></>}<label htmlFor="dorsey-profession">Profesión declarada</label><input id="dorsey-profession" maxLength={100} value={profession} onChange={event=>setProfession(event.target.value)}/><p>Describe tu actividad libremente. Esta declaración no verifica identidad, estudios ni habilitación profesional.</p>{(preferences?.profiles?.length||0)<8&&<button type="button" className="secondary" disabled={busy} onClick={()=>{setActiveProfile('perfil-'+crypto.randomUUID().slice(0,8));setProfession('');}}>Añadir otro perfil</button>}<label className="dorsey-check"><input type="checkbox" checked={saveData} onChange={event=>setSaveData(event.target.checked)}/>Ahorrar datos: reducir cargas anticipadas</label><button disabled={busy||!preferences}>Guardar preferencias</button></form></details>
  </div>
  {busy&&<p role="status" className="dorsey-status">Preparando el contexto autorizado…</p>}
  {error&&<div role="alert" className="dorsey-alert"><p>{error}</p><button type="button" disabled={busy} className="secondary" onClick={()=>retryWork.current?run(retryWork.current):setRetry(v=>v+1)}>Volver a intentar</button>{world&&<button type="button" className="secondary" disabled={busy} onClick={()=>run(async()=>{const fresh=await client.getWorld(world.manifest.world_id);current.current=fresh;setWorld(fresh);setNotice('Versión comprobada. Tu borrador sigue abierto; vuelve a guardar.');})}>Comprobar versión</button>}</div>}
  {notice&&<p className="dorsey-notice" role="status">{notice}<button type="button" className="secondary" aria-label="Cerrar aviso" onClick={()=>setNotice('')}>Cerrar</button></p>}
  {!active&&!busy&&<div className="dorsey-opening"><h2>{suspended?'Tu entorno está suspendido':'Tu espacio, según lo que necesitas'}</h2><p>{suspended?'Recupéralo para continuar con tus filtros, selección y borradores guardados.':'Elige un contexto y una tarea. Abrir el entorno carga únicamente las herramientas autorizadas para ese trabajo.'}</p>{prepared?.manifest.status==='infeasible'&&<p role="alert">Esta tarea no puede completarse con los recursos autorizados. Cambia la tarea o el contexto; no se ha creado ningún resultado.</p>}</div>}
  {active&&entry&&<div ref={materializedContent} tabIndex={-1} role="region" aria-label="Contenido del entorno" key={world.manifest.world_id} className={`dorsey-materialized ${map?'dorsey-materialized-map':'dorsey-materialized-content'}`} data-dorsey-component={entry.component}>
   {map?(context.kind==='organization'?renderOrganizationExplorer(COMPONENT_PAGE[entry.component]||page,map_camera=>patchState({map_camera}),{savedState:viewState,onPendingPanels:pendingPanels,initialDraft:viewState.drafts[entry.component],onDraftChange:entry.component==='projects'?projectsDraftChanged:entry.component==='assets'?assetsDraftChanged:undefined,onPendingChanges:pendingAssets}): <ContextMap key={world.manifest.world_id} user={user} client={client} context={context} state={viewState} onState={patchState} project={materialized.some(row=>row.component==='projects')} projectActions={actions('projects')}/>):renderPage(COMPONENT_PAGE[entry.component]||page,{contextKind:context.kind,allowedActions:entry.actions.map(row=>row.action),initialDraft:viewState.drafts[entry.component],onDraftChange:entry.component==='feed'?draftChanged:undefined,onPendingChanges:pendingAccount})}
  </div>}
 </section>;
}
