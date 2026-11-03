import {lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react';
import CapabilityBoundary from './CapabilityBoundary';
import HorizontalPropertyLayer from './HorizontalPropertyLayer';
import GeoRepositoryPanel from './GeoRepositoryPanel';
import TerritoryLiveBar,{DeviceLocationButton,TerritoryWeatherPanel} from './TerritoryLiveBar';
import {ExplorerPanelsProvider,ExplorerPanel,useExplorerPanels} from './ExplorerPanels';
import {EXPLORER_TOOLS,panelLabel} from '../lib/explorerPanels.mjs';
import {contextFromProject} from '../lib/projectContext.mjs';
import {economicOwner,scopedEconomicOverlay} from '../lib/economicOverlay.mjs';
const Map=lazy(()=>import('../pages/NativeTerritorialExplorer'));

function Workspace({page,context,user,onNavigate,onCameraChange,panel,contextError,onRetry}){
  const panels=useExplorerPanels(),[menuOpen,setMenuOpen]=useState(false),[trayOpen,setTrayOpen]=useState(false),menuRef=useRef(null),menuButton=useRef(null),trayRef=useRef(null);
  const toolbarRef=useRef(null);
  const cache=useRef(new globalThis.Map()),route=useRef({page:null,property:false,geo:false,entity:null});
  const cameraCallback=useRef(onCameraChange);cameraCallback.current=onCameraChange;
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
  useEffect(()=>{
    if(!menuOpen&&!trayOpen)return;
    const dismiss=event=>{if(event.key==='Escape'){setMenuOpen(false);setTrayOpen(false);menuButton.current?.focus();}else if(event.type==='pointerdown'&&!menuRef.current?.contains(event.target)&&!menuButton.current?.contains(event.target)&&!trayRef.current?.contains(event.target)){setMenuOpen(false);setTrayOpen(false);}};
    document.addEventListener('keydown',dismiss);document.addEventListener('pointerdown',dismiss);
    return()=>{document.removeEventListener('keydown',dismiss);document.removeEventListener('pointerdown',dismiss);};
  },[menuOpen,trayOpen]);
  useEffect(()=>{if(!panels.workspaceVisible){setMenuOpen(false);setTrayOpen(false);}},[panels.workspaceVisible]);
  useEffect(()=>{const toolbar=toolbarRef.current;if(!toolbar)return;const measure=()=>toolbar.closest('.unified-explorer')?.style.setProperty('--explorer-tools-bottom',`${toolbar.offsetTop+toolbar.offsetHeight}px`);const observer=new ResizeObserver(measure);observer.observe(toolbar);measure();return()=>observer.disconnect();},[]);
  const open=id=>{setMenuOpen(false);setTrayOpen(false);panels.openPanel(id);};
  const snapshot=data=>onNavigate(page,{geo_snapshot_refs:[...new Set([...(context?.geo_snapshot_refs||[]),data.snapshot_id])].slice(-10),replaceWorkspace:true});
  const economicLayer=scopedEconomicOverlay(economicState,user,context?.property_entity_id,panels.isVisible('property'));
  const changed=useCallback(value=>value?panels.markChanged('search'):panels.clearChanged('search'),[panels.markChanged,panels.clearChanged]);
  return <section className={`unified-explorer managed-explorer ${panels.activeId?'has-panel has-active-panel':''}`} data-active-panel={panels.activeId||''} aria-label="Explorador Territorial y herramientas">
    <div className="explorer-stage">
      <div className="explorer-canvas"><CapabilityBoundary name="map" label="el mapa" resetKey={user.organization_id}><Suspense fallback={<p role="status">Abriendo el mundo…</p>}>
        <Map user={user} embedded workspacePage={page} studySelectionEnabled={page==='portfolio-comparator'&&context?.comparison_mode==='visual'&&panels.isVisible('portfolio-comparator')} economicOverlay={economicLayer} datasetOverlay={layer?.geojson} onSnapshot={snapshot} operationalContext={context} canManageSpatialData={['admin','analyst'].includes(user.role)} onNavigate={onNavigate} onCameraChange={value=>cameraCallback.current?.(value)}/>
      </Suspense></CapabilityBoundary></div>
      <div className="explorer-toolbar" ref={toolbarRef} role="toolbar" aria-label="Herramientas del territorio">
        <button ref={menuButton} type="button" className="secondary" aria-expanded={menuOpen} aria-controls="explorer-tool-menu" onClick={()=>{setTrayOpen(false);setMenuOpen(value=>!value);}}>Herramientas</button>
        <button type="button" className="secondary" aria-pressed={panels.isVisible('search')} onClick={()=>open('search')}>Buscar lugar</button>
        <DeviceLocationButton onSelect={territory=>onNavigate(page,{territory,preserveProject:true,replaceWorkspace:true})}/>
      </div>
      <div ref={menuRef} id="explorer-tool-menu" className="explorer-tool-menu" hidden={!menuOpen} inert={!menuOpen?'':undefined} aria-label="Catálogo de herramientas">
        {['Mapa','Trabajo','Contexto','Avanzadas'].map(group=><section key={group}><h2>{group}</h2>{EXPLORER_TOOLS.filter(tool=>tool.group===group).map(tool=><button type="button" className="secondary" key={tool.id} aria-pressed={panels.activeId===tool.id} onClick={()=>open(tool.id)}>{tool.label}</button>)}</section>)}
      </div>
      {!!panels.minimizedIds.length&&<div className="explorer-panel-tray" ref={trayRef} aria-label="Herramientas minimizadas"><button type="button" className="secondary" aria-expanded={trayOpen} aria-controls="explorer-minimized-tools" onClick={()=>{setMenuOpen(false);setTrayOpen(value=>!value);}}>Minimizadas · {panels.minimizedIds.length}</button><div id="explorer-minimized-tools" hidden={!trayOpen} inert={!trayOpen?'':undefined}>
        {panels.minimizedIds.map(id=><button type="button" className="secondary" key={id} aria-label={`Restaurar ${panelLabel(id)}`} onClick={()=>open(id)}>{panelLabel(id)}{panels.changedIds.includes(id)?' · edición':''}</button>)}
      </div></div>}
      {context?.analysis_run_id&&<div className="explorer-project-context"><button type="button" className="secondary" title={context.project_name||'Proyecto seleccionado'} onClick={()=>open('portfolio-projects')}>Proyecto: {context.project_name||'Trabajo seleccionado'}</button></div>}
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
