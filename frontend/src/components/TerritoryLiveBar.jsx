import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';
import { coordinatesOf, territoryType } from '../lib/territory';
import { useLiveResource } from '../lib/useLiveResource';
import { sourceLabel } from '../lib/sourceLabel.mjs';
import { requestDeviceLocation } from '../lib/deviceLocation.mjs';
import './TerritoryLive.css';

export const formatTime = value => {
  if (!value) return 'Sin fecha disponible';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) : 'Fecha no disponible';
};
export const weatherName = code => code === 0 ? 'Despejado' : code <= 3 ? 'Nubosidad' : [45, 48].includes(code) ? 'Niebla' : code >= 95 ? 'Tormenta' : code >= 71 && code <= 86 ? 'Nieve o chubascos' : 'Precipitación';
export function WeatherSummary({ weather, error, loading }) {
  if (loading && !weather) return <p role="status">Consultando meteorología…</p>;
  if (!weather || weather.status !== 'available') return <p role="status">{error || 'Meteorología no disponible en esta consulta.'} El mapa sigue disponible.</p>;
  const value = field => weather.current?.[field] == null ? 'Sin dato' : `${weather.current[field]} ${weather.units?.[field] || ''}`;
  return <div className="weather-summary">
    {error && <p role="status">No pudimos actualizar la meteorología. Se conserva la última consulta con su fecha.</p>}
    <strong>{value('temperature_2m')} · {weather.current?.weather_code == null ? 'Condición sin dato' : weatherName(weather.current.weather_code)}</strong>
    <span>Viento {value('wind_speed_10m')} · precipitación {value('precipitation')}</span>
    <small>Fuente: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">{weather.source?.name || 'Open-Meteo'}</a> · estimación de modelo · válida {formatTime(weather.validAt)} · consultada {formatTime(weather.fetchedAt)}</small>
  </div>;
}

export function TerritoryWeatherPanel({ operationalContext, active = true }) {
  const territory = operationalContext?.territory;
  const pair = coordinatesOf(territory);
  const weather = useLiveResource(active && pair ? `/spatial/weather?lat=${pair[1]}&lng=${pair[0]}` : null, 5 * 60000);
  return <section className="territory-weather-panel" aria-label="Airheart: meteorología del lugar">
    <h3>Airheart · meteorología</h3>
    <p>{territory?.displayName || territory?.name || 'Selecciona un lugar en el mapa o búscalo para consultar su meteorología.'}</p>
    {pair && <><WeatherSummary weather={weather.data} loading={weather.loading} error={weather.error}/><button type="button" className="secondary" disabled={!active || weather.loading} onClick={weather.refresh}>Actualizar meteorología</button><p className="auth-hint">Pronóstico de modelo; no es una medición de estación ni una evaluación de riesgo. Solo se consulta mientras esta herramienta está abierta.</p></>}
  </section>;
}

export function DeviceLocationButton({ onSelect }) {
  const [busy,setBusy] = useState(false), [message,setMessage] = useState('');
  const cancel = useRef(null), select = useRef(onSelect); select.current = onSelect;
  useEffect(() => () => cancel.current?.(), []);
  useEffect(() => { if (!message || busy) return; const timer = setTimeout(() => setMessage(''),12000); return () => clearTimeout(timer); }, [message,busy]);
  const locate = () => {
    cancel.current?.();
    if (busy) { setBusy(false); setMessage('Solicitud de ubicación cancelada. El lugar seleccionado se conserva.'); return; }
    setBusy(true); setMessage('Esperando permiso y ubicación del dispositivo…');
    cancel.current = requestDeviceLocation(navigator.geolocation, territory => {
      setBusy(false); select.current?.(territory);
      setMessage(`Ubicación del dispositivo seleccionada.${territory.accuracyM == null ? '' : ` Precisión aproximada: ${Math.round(territory.accuracyM)} m.`}`);
    }, error => { setBusy(false); setMessage(error); });
  };
  return <div className="device-location-control"><button type="button" className="secondary" aria-label={busy ? 'Cancelar solicitud de ubicación' : 'Mi ubicación'} aria-pressed={busy} onClick={locate}>{busy ? 'Cancelar ubicación' : 'Mi ubicación'}</button>{message && <span className="device-location-status" role="status">{message}</span>}</div>;
}

const normalized = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const responseRows = body => {
  const rows = Array.isArray(body) ? body : body?.results;
  if (!Array.isArray(rows) || rows.some(row => !row || !coordinatesOf(row))) throw new Error('El servicio de búsqueda devolvió lugares incompletos. Inténtalo de nuevo.');
  return rows;
};

export default function TerritoryLiveBar({ operationalContext, onSelect, onOpenProject, compact = false, active = true, onDraftChange, request=apiRequest, privateAccess=true }) {
  const territory = operationalContext?.territory;
  const [query,setQuery] = useState(''), [results,setResults] = useState([]), [suggestions,setSuggestions] = useState([]);
  const [message,setMessage] = useState(''), [busy,setBusy] = useState(false), [predictive,setPredictive] = useState(false);
  const [suggestionError,setSuggestionError] = useState(''), [submitted,setSubmitted] = useState(false), [resolvedQuery,setResolvedQuery] = useState('');
  const [internalIndex,setInternalIndex] = useState({assets:[],projects:[]}), [highlight,setHighlight] = useState(-1);
  const searchAbort = useRef(null), suggestionAbort = useRef(null), draftCallback = useRef(onDraftChange);
  const searchId = 'territorial-search-results';
  draftCallback.current = onDraftChange;
  useEffect(() => { draftCallback.current?.(Boolean(query.trim() && query.trim() !== resolvedQuery)); }, [query,resolvedQuery]);
  useEffect(() => () => { searchAbort.current?.abort(); suggestionAbort.current?.abort(); }, []);
  useEffect(() => {
    if (!active) { searchAbort.current?.abort(); suggestionAbort.current?.abort(); setBusy(false); setSuggestions([]); return; }
    const controller = new AbortController();
    Promise.allSettled([privateAccess?'/assets?limit=100':null,privateAccess?'/analysis?limit=100':null,'/geography/capabilities'].map(async path => {
      if(!path)return null;
      const response = await request(path,{signal:controller.signal}); return response.ok ? response.json() : null;
    })).then(rows => {
      if (controller.signal.aborted) return;
      const values = rows.map(row => row.status === 'fulfilled' ? row.value : null);
      setInternalIndex({assets:Array.isArray(values[0]?.data) ? values[0].data : [],projects:Array.isArray(values[1]) ? values[1] : []});
      setPredictive(values[2]?.autocomplete === true);
    });
    return () => controller.abort();
  }, [active,operationalContext?.organization_id,request,privateAccess]);
  useEffect(() => {
    if (!active || !predictive || busy || submitted || query.trim().length < 3) { setSuggestions([]); return; }
    setSuggestionError('');
    const controller = new AbortController(); suggestionAbort.current = controller;
    const timer = setTimeout(() => request(`/geography/autocomplete?q=${encodeURIComponent(query.trim())}`,{signal:controller.signal,timeoutMs:18000}).then(async response => {
      const body = await response.json(); if (!response.ok) throw new Error(body.error || 'No se pudieron consultar las sugerencias.');
      const rows = responseRows(body); if (!controller.signal.aborted) { setSuggestions(rows); setHighlight(-1); }
    }).catch(error => { if (!controller.signal.aborted) { setSuggestions([]); setSuggestionError(`${error.message} Puedes pulsar Buscar lugar.`); } }),600);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query,active,predictive,busy,submitted]);
  const internalMatches = active && !submitted && query.trim().length >= 2 ? [
    ...internalIndex.projects.filter(project => normalized(project.project_name).includes(normalized(query.trim()))).slice(0,4).map(project => ({kind:'project',project,name:project.project_name})),
    ...internalIndex.assets.filter(asset => normalized(asset.name).includes(normalized(query.trim()))).slice(0,4).map(asset => ({kind:'asset',asset,name:asset.name})),
  ] : [];
  const selectPlace = item => {
    searchAbort.current?.abort(); suggestionAbort.current?.abort(); setBusy(false);
    onSelect?.(item); setResults([]); setSuggestions([]); setHighlight(-1); setSubmitted(true); setResolvedQuery(query.trim());
    setMessage(item.precision?.level === 'street' ? `${item.name || 'Calle'} seleccionada como tramo de vía. El número de dirección y el predio no están verificados.` : `${item.name || 'Lugar'} seleccionado. Ya puedes explorarlo o preparar un análisis.`);
  };
  const search = async event => {
    event.preventDefault(); const q = query.trim();
    if (q.length < 2 || q.length > 120) { setMessage('Escribe entre 2 y 120 caracteres para buscar un lugar.'); return; }
    searchAbort.current?.abort(); suggestionAbort.current?.abort();
    const controller = new AbortController(); searchAbort.current = controller;
    setBusy(true); setMessage(''); setResults([]); setSuggestions([]); setSubmitted(true); setHighlight(-1); setSuggestionError('');
    try {
      const response = await request(`/geography/geocode?${new URLSearchParams({q,limit:'5'})}`,{signal:controller.signal,timeoutMs:18000});
      const body = await response.json(); if (!response.ok) throw new Error(body.error || 'La búsqueda no está disponible.');
      const rows = responseRows(body); if (controller.signal.aborted) return;
      setResults(rows);
      setMessage(body.clarification?.message || (rows.length ? 'Elige y confirma el lugar que buscas.' : 'No se encontraron lugares. Añade el municipio, departamento o país a la búsqueda.'));
    } catch (error) { if (!controller.signal.aborted) setMessage(`${error.message} Vuelve a pulsar Buscar lugar para reintentar; tu territorio no ha cambiado.`); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  };
  const shown = results.length ? results : suggestions;
  const keyboard = event => {
    if (shown.length && ['ArrowDown','ArrowUp'].includes(event.key)) { event.preventDefault(); setHighlight(value => value < 0 ? (event.key === 'ArrowDown' ? 0 : shown.length - 1) : (value + (event.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length); }
    else if (event.key === 'Enter' && highlight >= 0 && shown[highlight]) { event.preventDefault(); selectPlace(shown[highlight]); }
    else if (event.key === 'Escape' && (results.length || suggestions.length)) { event.preventDefault(); event.stopPropagation(); searchAbort.current?.abort(); suggestionAbort.current?.abort(); setResults([]); setSuggestions([]); setHighlight(-1); setSubmitted(true); setBusy(false); }
  };
  const editQuery = event => {
    searchAbort.current?.abort(); suggestionAbort.current?.abort(); setBusy(false); setResults([]); setSuggestions([]); setMessage(''); setSuggestionError(''); setSubmitted(false); setHighlight(-1); setQuery(event.target.value);
  };
  const attribution = territory?.source_metadata?.attribution || (typeof territory?.source === 'object' ? territory.source?.attribution : null);
  return <section className={`territory-live-bar ${compact ? 'universal-search' : ''}`} aria-label="Búsqueda territorial">
    {!compact && <h3>Buscar un lugar</h3>}
    <p className="search-current-place">Lugar seleccionado: <strong>{territory?.displayName || territory?.name || 'Ninguno todavía'}</strong></p>
    <div className="territory-live-controls"><form onSubmit={search}>
      <div className="place-query-field"><label htmlFor="live-place-query">¿Qué lugar quieres explorar?</label><input type="search" id="live-place-query" placeholder="Lugar o dirección, municipio y país" value={query} minLength={2} maxLength={120} required role="combobox" aria-autocomplete={predictive ? 'list' : 'none'} aria-expanded={shown.length > 0} aria-controls={shown.length ? searchId : undefined} aria-activedescendant={highlight >= 0 ? `${searchId}-${highlight}` : undefined} onKeyDown={keyboard} onChange={editQuery}/></div>
      <button disabled={busy || !active}>{busy ? 'Buscando…' : 'Buscar lugar'}</button>
    </form></div>
    {internalMatches.length > 0 && <ul className="live-place-results" aria-label="Proyectos y activos de tu organización">{internalMatches.map((item,index) => <li key={`${item.kind}:${index}`}><button type="button" className="secondary" onClick={() => {
      searchAbort.current?.abort(); suggestionAbort.current?.abort(); setResults([]); setSuggestions([]); setSubmitted(true); setResolvedQuery(query.trim());
      if (item.kind === 'project') onOpenProject?.(item.project);
      else { const pair = coordinatesOf(item.asset); if (pair) onSelect?.({...item.asset,id:item.asset.asset_id,coordinates:pair,source:item.asset.source || 'Registro de tu organización'}); else setMessage('Este activo no tiene ubicación. Abre Activos para completarla.'); }
    }}><strong>{item.name}</strong><small>{item.kind === 'project' ? 'Proyecto de tu organización' : 'Activo de tu organización'}</small></button></li>)}</ul>}
    {shown.length > 0 && <ul className="live-place-results" id={searchId} role="listbox" aria-label={results.length ? 'Resultados: confirma el lugar' : 'Sugerencias de búsqueda'}>{shown.map((item,index) => <li key={item.id || index} role="presentation"><button type="button" className="secondary" id={`${searchId}-${index}`} role="option" aria-selected={highlight === index} onFocus={() => setHighlight(index)} onClick={() => selectPlace(item)}><strong>{item.name || item.displayName}</strong><small>{item.displayName && item.displayName !== item.name ? `${item.displayName} · ` : ''}{territoryType(item.type)} · {sourceLabel(item.source)} · Confirma el lugar</small></button></li>)}</ul>}
    {suggestions.length > 0 && <small className="search-source-attribution">{[...new Set(suggestions.map(item => item.source?.attribution).filter(value => typeof value === 'string'))].join(' · ')}</small>}
    {suggestionError && <p role="status">{suggestionError}</p>}
    {!predictive && query.trim().length >= 3 && !submitted && <p className="auth-hint">Las sugerencias automáticas no están disponibles. Pulsa Buscar lugar para consultar la dirección completa.</p>}
    {typeof attribution === 'string' && <details className="search-source-details"><summary>Fuente de la ubicación</summary><small>{sourceLabel(territory.source)} · {attribution}</small></details>}
    {message && <p className="auth-hint" role="status">{message}</p>}
  </section>;
}
