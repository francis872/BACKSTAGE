import {createContext,useCallback,useContext,useEffect,useMemo,useReducer,useRef} from 'react';
import {initialPanelState,panelReducer,panelLabel} from '../lib/explorerPanels.mjs';

const PanelContext=createContext(null);
export function ExplorerPanelsProvider({children,workspaceVisible=true,onOpen,onClose}){
  const[state,dispatch]=useReducer(panelReducer,undefined,initialPanelState);
  const origins=useRef(new Map());
  const callbacks=useRef({onOpen,onClose});callbacks.current={onOpen,onClose};
  const openPanel=useCallback((id,{navigate=true}={})=>{if(document.activeElement&&!document.activeElement.closest('.explorer-context-panel'))origins.current.set(id,document.activeElement);dispatch({type:'open',id});if(navigate)callbacks.current.onOpen?.(id);},[]);
  const restoreFocus=useCallback(id=>requestAnimationFrame(()=>{const source=origins.current.get(id);const target=source?.isConnected&&!source.closest('[hidden],[inert]')?source:document.querySelector('.explorer-toolbar button');target?.focus({preventScroll:true});}),[]);
  const minimizePanel=useCallback(id=>{dispatch({type:'minimize',id});restoreFocus(id);},[restoreFocus]);
  const markChanged=useCallback(id=>dispatch({type:'changed',id}),[]);
  const clearChanged=useCallback(id=>dispatch({type:'clean',id}),[]);
  const closePanel=useCallback(id=>{
    if(state.changedIds.includes(id)&&!window.confirm('Si tienes cambios sin guardar, podrían perderse al cerrar. Elige Cancelar y luego Minimizar para conservar el panel. ¿Cerrar herramienta?'))return false;
    dispatch({type:'close',id});callbacks.current.onClose?.(id);restoreFocus(id);return true;
  },[state.changedIds,restoreFocus]);
  const value=useMemo(()=>({...state,managed:true,workspaceVisible,openPanel,closePanel,minimizePanel,isVisible:id=>workspaceVisible&&state.activeId===id,markChanged,clearChanged}),[state,workspaceVisible,openPanel,closePanel,minimizePanel,markChanged,clearChanged]);
  useEffect(()=>{
    if(!state.changedIds.length)return;
    const warn=event=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);
  },[state.changedIds.length]);
  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}
const unmanaged=Object.freeze({managed:false,activeId:null,workspaceVisible:true,retainedIds:[],minimizedIds:[],changedIds:[],openPanel:()=>{},closePanel:()=>{},minimizePanel:()=>{},isVisible:()=>false,markChanged:()=>{},clearChanged:()=>{}});
export const useExplorerPanels=()=>useContext(PanelContext)||unmanaged;

export function ExplorerPanel({id,label=panelLabel(id),children,className='',trackChanges=false}){
  const panels=useExplorerPanels(),wasVisible=useRef(false),heading=useRef(null);
  const visible=panels.isVisible(id),retained=panels.retainedIds.includes(id);
  useEffect(()=>{
    if(visible&&!wasVisible.current)heading.current?.focus({preventScroll:true});
    wasVisible.current=visible;
  },[visible]);
  const changed=()=>{if(trackChanges&&visible)panels.markChanged(id);};
  return <aside className={`explorer-context-panel explorer-managed-panel ${className}`} data-panel-id={id} data-panel-visible={visible?'true':'false'} hidden={!visible} inert={!visible?'':undefined} aria-label={`Herramienta: ${label}`} onInputCapture={changed} onChangeCapture={changed}>
    <header><h2 ref={heading} tabIndex={-1}>{label}</h2><div>
      <button type="button" className="secondary" aria-label={`Minimizar ${label}`} onClick={()=>panels.minimizePanel(id)}>Minimizar</button>
      <button type="button" className="secondary" aria-label={`Cerrar ${label}`} onClick={()=>panels.closePanel(id)}>Cerrar</button>
    </div></header>
    {retained&&<div className="explorer-panel-body">{typeof children==='function'?children({visible}):children}</div>}
  </aside>;
}
