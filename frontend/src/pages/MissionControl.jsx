import { getSessionUser } from '../lib/auth';
import { useLiveRefresh } from '../lib/useLiveResource';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FiActivity,
  FiAlertTriangle,
  FiBarChart2,
  FiCheckCircle,
  FiColumns,
  FiFileText,
  FiLayers,
  FiMap,
  FiMapPin,
  FiRefreshCw,
  FiShield,
  FiTarget,
  FiUser,
} from 'react-icons/fi';
import { apiRequest } from '../lib/api';
import AnalysisCommandBar from '../components/AnalysisCommandBar';
import QuickStart from '../components/QuickStart';
import './MissionControl.css';

const FLOWS = [
  ['territorial-explorer', 'Explorador territorial', 'Consulta el territorio y las capas disponibles.', FiMap],
  ['earthart', 'AirHeart', 'Abre el perfil territorial y su evidencia disponible.', FiMapPin],
  ['portfolio-assets', 'Activos', 'Consulta los activos de tu organización.', FiLayers],
  ['portfolio-comparator', 'Comparador', 'Contrasta candidatos con datos disponibles.', FiColumns],
];

const dateTime = (value) => {
  if (!value) return 'Sin actividad registrada';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Fecha no disponible'
    : new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

const statusName = (status) => ({
  completed: 'Completado',
  failed: 'Fallido',
  pending: 'Pendiente',
  running: 'En proceso',
}[status] || status || 'Sin estado');

const actionName = (action) => {
  if (!action) return 'Actividad registrada';
  return String(action)
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

function MissionControl({ onNavigate, operationalContext, diagnosticsOnly = false }) {
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const canDiagnose = getSessionUser()?.technical_permissions?.includes('platform.diagnostics.read') === true;
  const loadingRef = useRef(false);
  const [summary, setSummary] = useState(null);
  const [runs, setRuns] = useState([]);
  const [operationalProjects, setOperationalProjects] = useState([]);
  const [auditRows, setAuditRows] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');
  const [creatingProject, setCreatingProject] = useState(false);
  const [operationalEvents, setOperationalEvents] = useState([]);
  const [realtimeStatus] = useState('polling');
  const [commandingProject, setCommandingProject] = useState(null);
  const [technicalHealth, setTechnicalHealth] = useState(null);



  const load = useCallback(async (manual = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    manual ? setRefreshing(true) : setLoading(true);
    setMessage('');

    try {
      if (diagnosticsOnly) {
        if (!canDiagnose || !diagnosticsOpen) return;
        const response = await apiRequest('/operations/health');
        if (!response.ok) throw new Error(response.status === 403 ? 'Tu cuenta no tiene autorización técnica vigente.' : 'No se pudo consultar el diagnóstico técnico.');
        setTechnicalHealth(await response.json());
        return;
      }
      const [summaryResult, runsResult, operationsResult, eventsResult] = await Promise.allSettled([
        apiRequest('/insights/summary'), apiRequest('/analysis?limit=8'),
        apiRequest('/analysis/operations?limit=8'), apiRequest('/operational-events?limit=20'),
      ]);

      if (summaryResult.status !== 'fulfilled' || !summaryResult.value.ok) {
        throw new Error('No fue posible consultar el estado operativo.');
      }

      const summaryData = await summaryResult.value.json();
      setSummary(summaryData || {});

      if (runsResult.status === 'fulfilled' && runsResult.value.ok) {
        const runsData = await runsResult.value.json();
        setRuns(Array.isArray(runsData) ? runsData : []);
      } else {
        setRuns([]);
      }

      if (operationsResult.status === 'fulfilled' && operationsResult.value.ok) {
        const operationsData = await operationsResult.value.json();
        setOperationalProjects(Array.isArray(operationsData) ? operationsData : []);
      } else {
        setOperationalProjects([]);
      }

      if (eventsResult.status === 'fulfilled' && eventsResult.value.ok) {
        const eventData = await eventsResult.value.json();
        const events = Array.isArray(eventData) ? eventData : [];
        setOperationalEvents(events);
        setAuditRows(events.slice(0, 6).map((event) => ({ audit_log_id: event.operational_event_id, action: event.title || event.event_type, actor_email: event.project_name || 'Actividad del proyecto', target_type: event.message || '', created_at: event.created_at })));
      } else {
        setOperationalEvents([]);
      }
    } catch (error) {
      if (diagnosticsOnly) setTechnicalHealth(null);
      setMessage(error.message || 'No fue posible cargar el Centro de Operaciones.');
    } finally {
      loadingRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, [diagnosticsOpen, canDiagnose, diagnosticsOnly]);

  useEffect(() => {
    load();
  }, [load]);

  useLiveRefresh(() => load(true));

  const executeCommand = async (project, command) => {
    setCommandingProject(project.analysis_run_id);
    try {
      const res = await apiRequest(`/analysis/${project.analysis_run_id}/commands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo ejecutar el comando.');
      await load(false);
      if (data.target) onNavigate(data.target, project);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setCommandingProject(null);
    }
  };

  const createProject = async () => {
    const projectName = window.prompt('Nombre del proyecto operativo');
    if (!projectName?.trim()) return;
    setCreatingProject(true);
    try {
      const res = await apiRequest('/analysis/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project_name: projectName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo crear el proyecto.');
      onNavigate('territorial-explorer', data);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setCreatingProject(false);
    }
  };


  const updateAlert = async (eventId, action) => {
    try {
      const res = await apiRequest(`/operational-events/${eventId}/${action}`, { method: 'PUT' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo actualizar la alerta.');
      await load(true);
    } catch (error) {
      setMessage(error.message);
    }
  };

  const alerts = useMemo(() => {
    if (!summary) return [];

    const result = [];

    if (+summary.analyses_attention > 0) {
      result.push({
        level: 'warning',
        title: 'Análisis requieren revisión',
        detail: summary.analyses_attention + ' ejecuciones no están completadas.',
        target: 'reports',
      });
    }

    if (+summary.locations === 0) {
      result.push({
        level: 'critical',
        title: 'No hay ubicaciones operativas',
        detail: 'Registra ubicaciones antes de ejecutar inteligencia territorial.',
        target: 'territorial-explorer',
      });
    }

    operationalEvents
      .filter((event) => event.severity === 'warning' || event.severity === 'critical')
      .slice(0, 6)
      .forEach((event) => {
        result.push({
          level: event.severity,
          title: event.title,
          detail: event.message || event.project_name || 'Evento operacional.',
          target: event.target || 'mission-control',
          context: event.analysis_run_id ? {
            analysis_run_id: event.analysis_run_id,
            project_name: event.project_name,
            city: event.city,
          } : null,
          eventId: event.operational_event_id,
        });
      });

    return result;
  }, [summary, operationalEvents]);

  const kpis = [
    ['Análisis totales', summary?.analyses_total ?? 0, (summary?.analyses_24h ?? 0) + ' en las últimas 24 h', FiActivity],
    ['Ubicaciones', summary?.locations ?? 0, 'Base territorial disponible', FiMapPin],
    ['Evaluaciones de riesgo', summary?.risk_assessments ?? 0, 'Registros de la organización', FiAlertTriangle],
    ['Recomendaciones', summary?.recommendations ?? 0, 'Decisiones almacenadas', FiTarget],
  ];

  if (diagnosticsOnly) return <section className="form-section">
    <h3>Administración técnica</h3>
    <p>Requiere una autorización de plataforma independiente del rol de organización.</p>
    {!canDiagnose ? <p role="status">Tu cuenta no tiene este permiso.</p> : <details className="platform-diagnostics" onToggle={event=>setDiagnosticsOpen(event.currentTarget.open)}>
      <summary>Diagnóstico interno de plataforma</summary>
      {diagnosticsOpen && <div>
        {(loading || refreshing) && <p role="status">Consultando estado técnico…</p>}
        {technicalHealth && <><p>Estado: <strong>{technicalHealth.status}</strong></p><div className="health-grid">
          <article><FiActivity/><span>MongoDB Atlas</span><strong>{technicalHealth.components?.mongodb?.status ?? 'No informado'}</strong><small>{technicalHealth.components?.mongodb?.latency_ms ?? '—'} ms</small></article>
          <article><FiRefreshCw/><span>Supervisor</span><strong>{technicalHealth.components?.supervisor?.status ?? 'No informado'}</strong><small>{technicalHealth.components?.supervisor?.cycles ?? '—'} ciclos · {technicalHealth.components?.supervisor?.errors ?? '—'} errores</small></article>
          <article><FiShield/><span>Recuperación</span><strong>{technicalHealth.components?.auto_recovery?.status ?? 'No informado'}</strong><small>{technicalHealth.components?.auto_recovery?.success_rate_pct ?? '—'}% de éxito</small></article>
        </div></>}
        {message && <p role="status">{message}</p>}
      </div>}
    </details>}
  </section>;

  return (
    <section className="mission-control">
      <QuickStart onNavigate={onNavigate}/>
      <header className="mission-hero">
        <div>
          <p className="hero-label">OPERACIÓN / CENTRO DE OPERACIONES</p>
          <h1>Centro de Operaciones</h1>
          <p className="hero-desc">
            Supervisa datos, análisis, actividad y decisiones de BACKSTAGE desde un único punto operativo.
          </p>
        </div>
        <div className="hero-actions">
          <span className={'system-status ' + (summary?.operational_status === 'operational' ? 'ok' : 'warn')}>
            <FiActivity />
            {loading ? 'Consultando' : summary?.operational_status === 'operational' ? 'Operación estable' : 'Requiere atención'}
          </span>
          <span className={'realtime-status ' + realtimeStatus}>
            {realtimeStatus === 'polling' ? 'Actualización automática · 30 s' : 'Tiempo real'}
          </span>
          <button className="refresh-btn" onClick={() => load(true)} disabled={refreshing}>
            <FiRefreshCw />
            {refreshing ? 'Actualizando…' : 'Actualizar'}
          </button>
        </div>
      </header>

      <AnalysisCommandBar
        onOpenTerritory={(candidate, center, plan) => {
        const territory = {
          ...candidate,
          name: candidate.name || candidate.properties?.name || candidate.matchedQuery,
          city: candidate.city || candidate.properties?.city || candidate.matchedQuery,
          region: candidate.region || candidate.properties?.region || null,
          country: candidate.country || candidate.properties?.country || null,
          coordinates: center,
          source: candidate.source || candidate.provider || candidate.provenance?.source || null,
        };
        onNavigate('territorial-explorer', {
          territory,
          intent_type: plan?.intentType,
          selectedLocation: territory,
          city: territory.city,
          longitude: center[0],
          latitude: center[1],
        });
        }}
        onOpenComparison={(plan, candidates) => onNavigate('portfolio-comparator', {
          intent_type: plan.intentType,
          territories: plan.territories || plan.territoryQueries || [],
          candidates,
          project_name: 'Comparar territorios',
          city: null,
          comparison_plan: {
            status: plan.status,
            data_status: plan.data_status,
            missing_inputs: plan.missing_inputs || [],
          },
        })}
      />

      <div className="kpi-grid">
        {kpis.map(([label, value, meta, Icon]) => (
          <article className="kpi-card" key={label}>
            <Icon className="kpi-icon" />
            <div>
              <span>{label}</span>
              <strong>{loading ? '—' : value}</strong>
              <small>{meta}</small>
            </div>
          </article>
        ))}
      </div>

      <div className="operations-layout">
        <section className="panel">
          <p className="section-kicker">CONTROL</p>
          <h2>Atención operativa</h2>
          <p className="muted">Condiciones detectadas a partir del estado real de BACKSTAGE.</p>

          {loading ? (
            <p className="state">Evaluando…</p>
          ) : alerts.length ? (
            <div className="alert-list">
              {alerts.map((alert) => (
                <article className={'alert-item ' + alert.level} key={alert.eventId || alert.title}>
                  <FiAlertTriangle />
                  <div>
                    <strong>{alert.title}</strong>
                    <p>{alert.detail}</p>
                  </div>
                  <div className="alert-actions">
                    <button onClick={() => onNavigate(alert.target, alert.context || null)}>Abrir</button>
                    {alert.eventId && (
                      <>
                        <button onClick={() => updateAlert(alert.eventId, 'acknowledge')}>Reconocer</button>
                        <button onClick={() => updateAlert(alert.eventId, 'resolve')}>Resolver</button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="all-clear">
              <FiCheckCircle />
              <div>
                <strong>Sin alertas operativas</strong>
                <p>Las métricas disponibles no muestran pendientes críticos.</p>
              </div>
            </div>
          )}
        </section>

        <section className="panel">
          <p className="section-kicker">ACTIVIDAD</p>
          <h2>Actividad reciente</h2>
          <p className="muted">Últimas acciones auditadas dentro de la organización.</p>

          {loading ? (
            <p className="state">Cargando actividad…</p>
          ) : auditRows.length ? (
            <div className="activity-feed">
              {auditRows.map((row) => (
                <article key={row.audit_log_id}>
                  <div className="activity-icon"><FiUser /></div>
                  <div className="activity-copy">
                    <strong>{actionName(row.action)}</strong>
                    <p>
                      {row.actor_email || row.actor_user_id || 'Actor no identificado'}
                      {' · '}
                      {row.target_type || 'objeto'}
                      {row.target_id ? ' #' + row.target_id : ''}
                    </p>
                    <small>{dateTime(row.created_at)}</small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="state">No hay actividad reciente disponible.</p>
          )}

          {operationalEvents.length > 0 && (
            <div className="operational-event-feed">
              <p className="section-kicker">EVENTOS DEL WORKFLOW</p>
              {operationalEvents.slice(0, 6).map((event) => (
                <button
                  type="button"
                  key={event.operational_event_id}
                  className={`operational-event ${event.severity}`}
                  onClick={() => onNavigate(event.target || 'mission-control', event.analysis_run_id ? {
                    analysis_run_id: event.analysis_run_id,
                    project_name: event.project_name,
                    city: event.city,
                  } : null)}
                >
                  <span>{event.title}</span>
                  <small>{event.project_name || 'Sistema'} · {dateTime(event.created_at)}</small>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>


      <section className="panel">
        <div className="section-head">
          <div>
            <p className="section-kicker">ORQUESTACIÓN</p>
            <h2>Proyectos en operación</h2>
          </div>
          <div className="hero-actions">
            <small>El Centro de Operaciones determina el siguiente paso según el estado real de cada análisis.</small>
            <button className="refresh-btn" type="button" onClick={createProject} disabled={creatingProject}>
              {creatingProject ? 'Creando…' : 'Nuevo proyecto'}
            </button>
          </div>
        </div>
        {loading ? (
          <p className="state">Calculando flujo operativo…</p>
        ) : operationalProjects.length ? (
          <div className="workflow-project-list">
            {operationalProjects.map((project) => (
              <article className="workflow-project" key={project.analysis_run_id}>
                <div>
                  <div className="project-control-badges">
                    <span className={'workflow-state ' + project.workflow.state}>{project.workflow.label}</span>
                    <span className={'priority-badge ' + project.priority}>Prioridad {({critical:'crítica',high:'alta',normal:'normal'})[project.priority]||project.priority}</span>
                    <span className="health-badge">Salud del proyecto {project.health}%</span>
                    {project.sla?.breached && <span className="sla-badge">Plazo vencido · {project.sla.age_hours} h</span>}
                  </div>
                  <strong>{project.project_name || 'Proyecto sin nombre'}</strong>
                  <p>{project.city || 'Sin ciudad'} · {project.candidate_count || 0} candidatos · {project.result_count || 0} resultados</p>
                  {project.timeline && (
                    <div className="project-timeline">
                      <div className="timeline-progress">
                        <span style={{ width: `${project.timeline.progress_pct}%` }} />
                      </div>
                      <div className="timeline-steps">
                        {project.timeline.steps.map((step) => (
                          <button
                            type="button"
                            key={step.key}
                            className={`timeline-step ${step.status}`}
                            onClick={() => step.status !== 'blocked' && onNavigate(step.target, project)}
                            disabled={step.status === 'blocked'}
                            title={step.completed_at ? `${step.label}: ${dateTime(step.completed_at)}` : step.label}
                          >
                            <span className="timeline-dot" />
                            <span>{step.label}</span>
                          </button>
                        ))}
                      </div>
                      <small className="timeline-summary">
                        {project.timeline.completed_steps}/{project.timeline.total_steps} etapas · {project.timeline.progress_pct}% completado
                      </small>
                    </div>
                  )}
                </div>
                <div className="workflow-project-action">
                  <small>{project.blocked_reason || project.recommendation_text || 'Aún no existe recomendación para este proyecto.'}</small>
                  {project.workflow.state === 'stale' && (
                    <strong className="stale-warning">Estos resultados necesitan actualizarse. Vuelve a calcular las etapas que dependen de ellos.</strong>
                  )}
                  <button onClick={() => onNavigate(project.workflow.target, project)}>
                    {project.workflow.next_action} →
                  </button>
                  {project.workflow.state === 'stale' && (
                    <button
                      disabled={commandingProject === project.analysis_run_id}
                      onClick={() => executeCommand(project, 'recalculate_comparison')}
                    >
                      {commandingProject === project.analysis_run_id ? 'Preparando…' : 'Recalcular'}
                    </button>
                  )}
                  {project.workflow.state === 'probability_pending' && project.sla?.breached && (
                    <button onClick={() => executeCommand(project, 'retry_probability')}>Reintentar probabilidad</button>
                  )}
                  {project.workflow.state === 'risk_review_pending' && project.sla?.breached && (
                    <button onClick={() => executeCommand(project, 'reopen_risk_review')}>Reabrir riesgos</button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="state">No hay proyectos operativos registrados.</p>
        )}
      </section>



      <section className="panel">
        <div className="section-head">
          <div>
            <p className="section-kicker">ACCESOS RÁPIDOS</p>
            <h2>Flujos de trabajo</h2>
          </div>
        </div>
        <div className="workflow-grid">
          {FLOWS.map(([key, title, description, Icon]) => (
            <article className="workflow-card" key={key}>
              <Icon />
              <strong>{title}</strong>
              <p>{description}</p>
              <button onClick={() => onNavigate(key)}>Abrir →</button>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <p className="section-kicker">TRAZABILIDAD</p>
            <h2>Ejecuciones recientes</h2>
          </div>
          <button className="link-btn" onClick={() => onNavigate('reports')}>Ver informes →</button>
        </div>

        {loading ? (
          <p className="state">Cargando ejecuciones…</p>
        ) : runs.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Análisis</th>
                  <th>Proyecto</th>
                  <th>Ciudad</th>
                  <th>Estado</th>
                  <th>Creado</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.analysis_run_id}>
                    <td>#{run.analysis_run_id}</td>
                    <td>
                      <strong>{run.project_name || 'Sin nombre'}</strong>
                      <small>{run.objective || run.recommendation_text || 'Sin descripción'}</small>
                    </td>
                    <td>{run.city || '—'}</td>
                    <td><span className={'run-status ' + run.status}>{statusName(run.status)}</span></td>
                    <td>{dateTime(run.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="state">Aún no hay ejecuciones registradas.</p>
        )}
      </section>

      {message && <div className="message-alert">{message}</div>}
    </section>
  );
}

export default MissionControl;
