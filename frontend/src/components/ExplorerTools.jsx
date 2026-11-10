import {useEffect,useRef,useState} from 'react';
import {useExplorerPanels} from './ExplorerPanels';
import {DeviceLocationButton} from './TerritoryLiveBar';
import {EXPLORER_TOOLS,panelLabel} from '../lib/explorerPanels.mjs';

/** Shared controls for the organizational explorer and its public experience. */
export default function ExplorerTools({tools=EXPLORER_TOOLS,onLocation}){
 const panels=useExplorerPanels(),[menuOpen,setMenuOpen]=useState(false),[trayOpen,setTrayOpen]=useState(false);
 const toolbar=useRef(null),menu=useRef(null),trigger=useRef(null),tray=useRef(null);
 const label=id=>tools.find(tool=>tool.id===id)?.label||panelLabel(id);
 const open=id=>{setMenuOpen(false);setTrayOpen(false);panels.openPanel(id);};
 useEffect(()=>{if(!menuOpen&&!trayOpen)return;const dismiss=event=>{if(event.key==='Escape'){setMenuOpen(false);setTrayOpen(false);trigger.current?.focus();}else if(event.type==='pointerdown'&&![menu,trigger,tray].some(ref=>ref.current?.contains(event.target))){setMenuOpen(false);setTrayOpen(false);}};document.addEventListener('keydown',dismiss);document.addEventListener('pointerdown',dismiss);return()=>{document.removeEventListener('keydown',dismiss);document.removeEventListener('pointerdown',dismiss);};},[menuOpen,trayOpen]);
 useEffect(()=>{if(!panels.workspaceVisible){setMenuOpen(false);setTrayOpen(false);}},[panels.workspaceVisible]);
 useEffect(()=>{const node=toolbar.current;if(!node)return;const measure=()=>node.closest('.unified-explorer')?.style.setProperty('--explorer-tools-bottom',`${node.offsetTop+node.offsetHeight}px`);const observer=new ResizeObserver(measure);observer.observe(node);measure();return()=>observer.disconnect();},[]);
 return <>
  <div className="explorer-toolbar" ref={toolbar} role="toolbar" aria-label="Herramientas del territorio">
   <button ref={trigger} type="button" className="secondary" aria-expanded={menuOpen} aria-controls="explorer-tool-menu" onClick={()=>{setTrayOpen(false);setMenuOpen(value=>!value);}}>Herramientas</button>
   <button type="button" className="secondary" aria-pressed={panels.isVisible('search')} onClick={()=>open('search')}>Buscar lugar</button>
   <DeviceLocationButton onSelect={onLocation}/>
  </div>
  <div ref={menu} id="explorer-tool-menu" className="explorer-tool-menu" hidden={!menuOpen} inert={!menuOpen?'':undefined} aria-label="Catálogo de herramientas">
   {[...new Set(tools.map(tool=>tool.group))].map(group=><section key={group}><h2>{group}</h2>{tools.filter(tool=>tool.group===group).map(tool=><button type="button" className="secondary" key={tool.id} aria-pressed={panels.activeId===tool.id} onClick={()=>open(tool.id)}>{tool.label}</button>)}</section>)}
  </div>
  {!!panels.minimizedIds.length&&<div className="explorer-panel-tray" ref={tray} aria-label="Herramientas minimizadas"><button type="button" className="secondary" aria-expanded={trayOpen} aria-controls="explorer-minimized-tools" onClick={()=>{setMenuOpen(false);setTrayOpen(value=>!value);}}>Minimizadas · {panels.minimizedIds.length}</button><div id="explorer-minimized-tools" hidden={!trayOpen} inert={!trayOpen?'':undefined}>{panels.minimizedIds.map(id=><button type="button" className="secondary" key={id} aria-label={`Restaurar ${label(id)}`} onClick={()=>open(id)}>{label(id)}{panels.changedIds.includes(id)?' · edición':''}</button>)}</div></div>}
 </>;
}
