import {lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react';
import CapabilityBoundary from './CapabilityBoundary';
import HorizontalPropertyLayer from './HorizontalPropertyLayer';
import GeoRepositoryPanel from './GeoRepositoryPanel';
import TerritoryLiveBar,{TerritoryWeatherPanel} from './TerritoryLiveBar';
import {ExplorerPanelsProvider,ExplorerPanel,useExplorerPanels} from './ExplorerPanels';
import {EXPLORER_TOOLS,panelLabel} from '../lib/explorerPanels.mjs';
import {contextFromProject} from '../lib/projectContext.mjs';
import {economicOwner,scopedEconomicOverlay} from '../lib/economicOverlay.mjs';
import ExplorerTools from './ExplorerTools';
const Map=lazy(()=>import('../pages/NativeTerritorialExplorer'));

function Workspace({page,context,user,onNavigate,onCameraChange,panel,contextError,onRetry,onPendingChanges}){
  const panels=useExplorerPanels();
  const cache=useRef(new globalThis.Map()),route=useRef({page:null,property:false,geo:false,entity:null});
  const cameraCallback=useRef(onCameraChange);cameraCallback.current=onCameraChange;
  const pendingCallback=useRef(onPendingChanges);pendingCallback.current=onPendingChanges;
  useEffect(()=>{pendingCallback.current?.(panels.changedIds);return()=>pendingCallback.current?.([]);},[panels.changedIds]);
  const propertyOpen=context?.property_layer_open===true,geoOpen=context?.geo_repository_open===true;
  const [geoLayer,setGeoLayer]=useState(null),[economicState,setEconomicState]=useState(null);
  const layer=geoLayer?.organizationId===user.organization_id?geoLayer.data:null;
  if(page!=='territorial-explorer'&&panel)cache.current.set(page,panel);
  useEffect(()=>{
    const previous=route.current;
    if(geoOpen&&!previous.geo)panels.openPanel('gio',{navigate:false});
    else if(propertyOpen&&(!previous.property||previous.entity!==context?.property_entity_id))panels.openPanel('property',{navigate:false});
    else if(page!==previous.page&&page!=='territorial-explorer')panels.openPanel(page,{navigate:false});
    route.current={page,property:propertyOpen,geo:geoOpen,entity:context?.property_entity_id};
  },[page,propertyOpen,geoOpen,context?.property_entity_id,panels.openPanel]);
  const snapshot=data=>onNavigate(page,{geo_snapshot_refs:[...new Set([...(context?.geo_snapshot_refs||[]),data.snapshot_id])].slice(-10),replaceWorkspace:true});
  const economicLayer=scopedEconomicOverlay(economicState,user,context?.property_entity_id,panels.isVisible('property'));
  const changed=useCallback(value=>value?panels.markChanged('search'):panels.clearChanged('search'),[panels.markChanged,panels.clearChanged]);
  return <section className={`unified-explorer managed-explorer ${panels.activeId?'has-panel has-active-panel':''}`} data-active-panel={panels.activeId||''} aria-label="Explorador Territorial y herramientas">
    <div className="explorer-stage">
      <div className="explorer-canvas"><CapabilityBoundary name="map" label="el mapa" resetKey={user.organization_id}><Suspense fallback={<p role="status">Abriendo el mundo…</p>}>
        <Map user={user} embedded workspacePage={page} studySelectionEnabled={page==='portfolio-comparator'&&context?.comparison_mode==='visual'&&panels.isVisible('portfolio-comparator')} economicOverlay={economicLayer} datasetOverlay={layer?.geojson} onSnapshot={snapshot} operationalContext={context} canManageSpatialData={['admin','analyst'].includes(user.role)} onNavigate={onNavigate} onCameraChange={value=>cameraCallback.current?.(value)}/>
      </Suspense></CapabilityBoundary></div>
      <ExplorerTools onLocation={territory=>onNavigate(page,{territory,preserveProject:true,replaceWorkspace:true})}/>
      {context?.analysis_run_id&&<div className="explorer-project-context"><button type="button" className="secondary" title={context.project_name||'Proyecto seleccionado'} onClick={()=>panels.openPanel('portfolio-projects')}>Proyecto: {context.project_name||'Trabajo seleccionado'}</button></div>}
      {contextError&&<div className="explorer-workspace-status" role="alert"><p>{contextError}</p><button type="button" onClick={onRetry}>Recuperar proyecto</button></div>}
      <ExplorerPanel id="search" label="Buscar lugar"><TerritoryLiveBar compact active={panels.isVisible('search')} operationalContext={context} onDraftChange={changed} onSelect={territory=>onNavigate(page,{territory,preserveProject:true,replaceWorkspace:true})} onOpenProject={project=>onNavigate('portfolio-projects',contextFromProject(project,user.organization_id))}/></ExplorerPanel>
      <ExplorerPanel id="weather"><TerritoryWeatherPanel operationalContext={context} active={panels.isVisible('weather')}/></ExplorerPanel>
      <ExplorerPanel id="gio" trackChanges><GeoRepositoryPanel key={user.organization_id} user={user} context={context} onSnapshot={snapshot} onLayer={data=>{setGeoLayer({organizationId:user.organization_id,data});const b=data.coverage.bbox;onNavigate(page,{mapContext:b?{...context?.mapContext,bounds:b,center:[(b[0]+b[2])/2,(b[1]+b[3])/2],zoom:12}:context?.mapContext,replaceWorkspace:true});}}/></ExplorerPanel>
      <ExplorerPanel id="property" trackChanges><HorizontalPropertyLayer key={user.organization_id} context={context} user={user} onNavigate={onNavigate} onEconomicLayer={data=>setEconomicState(data?{owner:economicOwner(user,context?.property_entity_id),data}:null)}/></ExplorerPanel>
      {[...cache.current.entries()].map(([id,content])=><ExplorerPanel key={id} id={id} label={panelLabel(id)} className="explorer-capability-panel" trackChanges><CapabilityBoundary name={id} label={panelLabel(id).toLowerCase()} resetKey={`${id}:${context?.analysis_run_id||''}`}>{content}</CapabilityBoundary></ExplorerPanel>)}
    </div>
  </section>;
}

export default function ExplorerWorkspace(props){
  const {page,context,onNavigate}=props;
  const onOpen=id=>{
    const tool=EXPLORER_TOOLS.find(item=>item.id===id);
    if(tool?.page||!tool)onNavigate(tool?.page||id,{property_layer_open:false,geo_repository_open:false,...(id==='portfolio-comparator'?{comparison_mode:context?.comparison_mode||'visual'}:{})});
    else if(id==='gio')onNavigate(page,{geo_repository_open:true,property_layer_open:false,replaceWorkspace:true});
    else if(id==='property')onNavigate('territorial-explorer',{property_layer_open:true,geo_repository_open:false,replaceWorkspace:true});
  };
  const onClose=id=>{
    if(id===page&&page!=='territorial-explorer')onNavigate('territorial-explorer',{...(id==='portfolio-comparator'?{territorialTool:null}:{}),property_layer_open:false,geo_repository_open:false});
    else if(id==='property'||id==='gio')onNavigate(page,{property_layer_open:false,geo_repository_open:false,replaceWorkspace:true});
  };
  return <ExplorerPanelsProvider workspaceVisible={props.active!==false} onOpen={onOpen} onClose={onClose}><Workspace {...props}/></ExplorerPanelsProvider>;
}
