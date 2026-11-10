import { useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';
import {attachDrawingInteraction,drawingGeometry,drawingCollection,EMPTY_DRAWING} from '../lib/mapDrawing.mjs';

function MapDrawingTools({ map, exclusiveMode = false, enabled = true, onInteractionChange, onDirtyChange, onUseGeometry, request=apiRequest }) {
  const [mode, setMode] = useState('');
  const [coordinates, setCoordinates] = useState([]);
  const [finished,setFinished]=useState(false),[editing,setEditing]=useState(false),[opened,setOpened]=useState(true);
  const [vertex,setVertex]=useState(0),[vertexDraft,setVertexDraft]=useState({lng:'',lat:''});
  const [exported,setExported]=useState(''),[measuring,setMeasuring]=useState(false);
  const [measurement, setMeasurement] = useState(null);
  const [message, setMessage] = useState('');
  const coordinatesRef=useRef(coordinates);coordinatesRef.current=coordinates;
  const vertexRef=useRef(vertex);vertexRef.current=vertex;
  const callbacks=useRef({onInteractionChange,onDirtyChange});callbacks.current={onInteractionChange,onDirtyChange};
  const abort=useRef(null),fingerprint=JSON.stringify({mode,coordinates,finished}),latest=useRef(fingerprint);latest.current=fingerprint;
  const dirty=coordinates.length>0&&fingerprint!==exported,active=enabled&&opened&&!exclusiveMode&&Boolean(mode);
  const result=useMemo(()=>{try{return{geometry:drawingGeometry(mode,coordinates,finished),error:''};}catch(error){return{geometry:null,error:error.message};}},[mode,coordinates,finished]);
  const geometry=result.geometry;
  useEffect(()=>{callbacks.current.onDirtyChange?.(dirty);},[dirty]);
  useEffect(()=>{callbacks.current.onInteractionChange?.(active);return()=>callbacks.current.onInteractionChange?.(false);},[active]);
  useEffect(()=>{abort.current?.abort();setMeasuring(false);setMeasurement(null);},[fingerprint]);
  useEffect(()=>()=>abort.current?.abort(),[]);
  useEffect(()=>()=>{map?.getSource('backstage-drawing')?.setData(EMPTY_DRAWING);},[map]);
  useEffect(()=>{const p=coordinates[vertex];setVertexDraft({lng:p?String(p[0]):'',lat:p?String(p[1]):''});},[vertex,coordinates]);
  useEffect(() => {
    if(!map||!active)return undefined;
    return attachDrawingInteraction(map,{mode,finished:finished||mode==='circle'&&coordinates.length===2,editing,getCoordinates:()=>coordinatesRef.current,getVertex:()=>vertexRef.current,onCoordinates:next=>{setCoordinates(next);setMessage('');},onError:setMessage});
  },[map,active,mode,finished,editing,mode==='circle'&&coordinates.length===2]);
  useEffect(()=>{map?.getSource('backstage-drawing')?.setData(drawingCollection(mode,coordinates,finished));},[map,mode,coordinates,finished]);
  const chooseMode=next=>{
    if(dirty&&!window.confirm('Cambiar de geometría descartará este dibujo sin exportar. ¿Continuar?'))return;
    setMode(next);setCoordinates([]);setFinished(false);setEditing(false);setVertex(0);setExported('');setMessage('');
  };
  const clear=()=>{setMode('');setCoordinates([]);setFinished(false);setEditing(false);setVertex(0);setExported('');setMessage('');map?.getSource('backstage-drawing')?.setData(EMPTY_DRAWING);};
  const finish=()=>{try{if(!drawingGeometry(mode,coordinates,true))throw Error('Marca más vértices para completar la geometría.');setFinished(true);setMessage('Geometría completada. Puedes medir o editar sus vértices.');}catch(error){setMessage(error.message);}};
  const applyVertex=event=>{
    event.preventDefault();
    if(!vertexDraft.lng.trim()||!vertexDraft.lat.trim())return setMessage('Indica longitud y latitud para este vértice.');
    const next=coordinates.map(point=>[...point]);next[vertex]=[Number(vertexDraft.lng),Number(vertexDraft.lat)];
    try{drawingCollection(mode,next,finished);drawingGeometry('point',[next[vertex]]);if(finished||mode==='circle'&&next.length===2)drawingGeometry(mode,next,finished);setCoordinates(next);setMessage('Vértice actualizado.');}catch(error){setMessage(error.message);}
  };
  const measure = async () => {
    if (!geometry) return;
    abort.current?.abort();const controller=new AbortController();abort.current=controller;const requested=fingerprint;setMeasuring(true);setMessage('');
    try {
      const response = await request('/spatial/measure', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ geometry }),signal:controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No fue posible medir la geometría.');
      if(!controller.signal.aborted&&latest.current===requested){setMeasurement(data);setMessage('');}
    } catch (error) { if(!controller.signal.aborted)setMessage(error.message); }
    finally{if(!controller.signal.aborted)setMeasuring(false);}
  };
  const download = () => {
    if (!geometry) return;
    const blob = new Blob([JSON.stringify({ type: 'Feature', geometry, properties: { measurement } }, null, 2)], { type: 'application/geo+json' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `backstage-${mode}.geojson`; anchor.click(); URL.revokeObjectURL(url);setExported(fingerprint);
  };

  return (
    <details className="card map-drawing-tools" open={opened} onToggle={event=>setOpened(event.currentTarget.open)} data-drawing-mode={mode} data-drawing-vertex-count={coordinates.length} data-drawing-complete={!!geometry} style={{ marginBottom: 16 }}>
      <summary><strong>Dibujo, medición y exportación</strong></summary>
      <p className="auth-hint">Elige una geometría y marca sus puntos en el mapa. Para un círculo, marca el centro y luego su borde. Cierra un polígono o termina una línea antes de medir. Las distancias y áreas se calculan sobre la esfera terrestre.</p>
      <div className="form-actions">
        {[['point', 'Punto'], ['line', 'Línea'], ['polygon', 'Polígono'],['circle','Círculo']].map(([key, label]) => <button key={key} type="button" aria-pressed={mode===key} className={mode === key ? '' : 'secondary'} onClick={() => chooseMode(key)}>{label}</button>)}
        {['line','polygon'].includes(mode)&&!finished&&<button type="button" onClick={finish} disabled={coordinates.length<(mode==='polygon'?3:2)}>{mode==='polygon'?'Cerrar polígono':'Terminar línea'}</button>}
        <button type="button" onClick={measure} disabled={!geometry||measuring||editing}>{measuring?'Midiendo…':'Medir'}</button>
        {onUseGeometry&&<button type="button" onClick={()=>onUseGeometry(geometry)} disabled={!geometry||editing}>Usar esta selección</button>}
        <button type="button" className="secondary" onClick={download} disabled={!geometry||editing}>Exportar GeoJSON</button>
        <button type="button" className="secondary" onClick={clear}>Limpiar</button>
      </div>
      {mode&&<p role="status">{coordinates.length} {mode==='circle'?'puntos de definición':'vértices'} · {geometry?'geometría completa':coordinates.length?'dibujo en curso':'marca sobre el mapa'}{active?'':' · captura de puntos pausada'}.</p>}
      {coordinates.length>0&&<><button type="button" className="secondary" aria-pressed={editing} onClick={()=>setEditing(value=>!value)}>{editing?'Terminar edición':'Editar vértices'}</button>{editing&&<p>Elige el vértice y marca su nueva posición en el mapa. Puedes desplazar el mapa para acercarte. Termina la edición antes de medir o exportar.</p>}
      <label>Vértice que quieres ajustar<select value={vertex} onChange={event=>setVertex(Number(event.target.value))}>{coordinates.map((_point,index)=><option key={index} value={index}>{mode==='circle'?(index===0?'Centro':'Borde'):`Vértice ${index+1}`}</option>)}</select></label>
      <details><summary>Edición por coordenadas (avanzada)</summary><form onSubmit={applyVertex} aria-label="Editar vértice del dibujo"><label>Longitud WGS84<input type="number" step="any" min="-180" max="180" required value={vertexDraft.lng} onChange={event=>setVertexDraft(old=>({...old,lng:event.target.value}))}/></label><label>Latitud WGS84<input type="number" step="any" min="-90" max="90" required value={vertexDraft.lat} onChange={event=>setVertexDraft(old=>({...old,lat:event.target.value}))}/></label><button type="submit">Aplicar vértice</button></form></details></>}
      {measurement?.distanceM != null && <p>Distancia: <strong>{(measurement.distanceM / 1000).toFixed(3)} km</strong> · {measurement.vertexCount} vértices</p>}
      {measurement?.areaM2 != null && <p>Área: <strong>{(measurement.areaM2 / 1e6).toFixed(3)} km²</strong> · perímetro {(measurement.perimeterM / 1000).toFixed(3)} km</p>}
      {measurement?.coordinate && <p>Coordenada: <strong>{measurement.coordinate.map((value) => Number(value).toFixed(6)).join(', ')}</strong></p>}
      {(message||result.error) && <p className="message" role="status">{message||result.error}</p>}
    </details>
  );
}

export default MapDrawingTools;
