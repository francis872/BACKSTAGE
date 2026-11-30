import { useEffect, useRef, useState } from 'react';
import { useLiveResource } from '../lib/useLiveResource';
import { apiRequest } from '../lib/api';

export default function Feed({ user, onNavigate, contextKind, allowedActions, initialDraft = {}, onDraftChange }) {
  const personal = contextKind === 'personal' || !contextKind && !user.organization_id;
  const suffix = personal ? '?context=personal' : '?context=organization';
  const feed = useLiveResource(`/feed${suffix}&limit=40`, 30000);
  const permissions = useLiveResource(`/feed/capabilities${suffix}`, 30000);
  const projects = useLiveResource(personal ? null : '/analysis?limit=100', 60000);
  const [text, setText] = useState(initialDraft.text || ''), [project, setProject] = useState(initialDraft.project || '');
  const [shared, setShared] = useState(initialDraft.shared || []), [visibility, setVisibility] = useState(initialDraft.visibility || 'private');
  const [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const [comments, setComments] = useState(() => Object.fromEntries((initialDraft.comments || []).map(item => [item.id, item.text])));
  const draftCallback = useRef(onDraftChange); draftCallback.current = onDraftChange;
  useEffect(() => {
    draftCallback.current?.({ text, project, shared, visibility, comments: Object.entries(comments).map(([id, value]) => ({ id, text: value })) });
  }, [text, project, shared, visibility, comments]);
  const allowsWriting = !allowedActions || allowedActions.some(action => ['create', 'publish'].includes(typeof action === 'string' ? action : action.action));
  const canWrite = permissions.data?.can_publish === true && allowsWriting;
  const canComment = permissions.data?.can_comment === true && allowsWriting;
  const send = async (path, payload) => {
    const response = await apiRequest(path + suffix, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await response.json(); if (!response.ok) throw Error(data.error || 'No pudimos guardar la publicación.'); return data;
  };
  const post = async event => {
    event.preventDefault(); if (busy || !canWrite) return; setBusy(true); setMessage('');
    try {
      await send('/feed', personal ? { content: text, visibility } : { content: text, analysis_run_id: project ? Number(project) : null, shared_organization_ids: shared });
      setText(''); setShared([]); feed.refresh(); setMessage('Publicación guardada con la visibilidad elegida.');
    } catch (error) { setMessage(error.message); } finally { setBusy(false); }
  };
  const comment = async (row, event) => {
    event.preventDefault(); if (busy || !canComment) return; setBusy(true); setMessage('');
    try { await send(`/feed/${row.operational_event_id}/comments`, { content: comments[row.operational_event_id] || '' }); setComments(old => ({ ...old, [row.operational_event_id]: '' })); feed.refresh(); }
    catch (error) { setMessage(error.message); } finally { setBusy(false); }
  };
  return <section className="feed-workspace" data-feed-scope={personal ? 'personal' : 'organization'}>
    <h2>Feed de trabajo</h2>
    <p>{personal ? 'Tu espacio para compartir ideas y encontrar publicaciones públicas. No necesitas una organización.' : 'Comparte actualizaciones con tu organización y los espacios autorizados. Cada proyecto conserva sus permisos.'}</p>
    {permissions.error && <div role="alert"><p>{permissions.error}</p><button type="button" onClick={permissions.refresh}>Revisar permisos</button></div>}
    {canWrite && <form className="form-section" onSubmit={post}>
      <label htmlFor="feed-content">Qué quieres compartir</label><textarea id="feed-content" value={text} minLength="1" maxLength="4000" required rows="3" onChange={event => setText(event.target.value)}/>
      {personal ? <><label htmlFor="feed-visibility">Quién puede verlo</label><select id="feed-visibility" value={visibility} onChange={event => setVisibility(event.target.value)}><option value="private">Solo yo</option><option value="public">Personas que usan BACKSTAGE</option></select><p className="auth-hint">Compartir públicamente requiere elegir esa opción. Tu profesión declarada no acredita una habilitación profesional.</p></> : <>
        <label htmlFor="feed-project">Vincular un proyecto (opcional)</label><select id="feed-project" value={project} onChange={event => setProject(event.target.value)}><option value="">Sin proyecto</option>{(Array.isArray(projects.data) ? projects.data : []).map(row => <option key={row.analysis_run_id} value={row.analysis_run_id}>{row.project_name}</option>)}</select>
        <details><summary>Quién puede verlo</summary><p>Tu organización, salvo que selecciones otro espacio autorizado.</p>{(user.role === 'admin' ? user.memberships || [] : []).filter(item => Number(item.organization_id) !== Number(user.organization_id) && item.role === 'admin').map(item => <label key={item.organization_id}><input type="checkbox" checked={shared.includes(item.organization_id)} onChange={event => setShared(old => event.target.checked ? [...old, item.organization_id] : old.filter(id => id !== item.organization_id))}/>{item.organization_name}</label>)}</details>
      </>}
      <button disabled={busy}>{busy ? 'Publicando…' : 'Publicar actualización'}</button>
    </form>}
    {feed.loading && <p role="status">Consultando publicaciones…</p>}
    {feed.error && <div role="alert"><p>{feed.error}</p><button type="button" onClick={feed.refresh}>Volver a consultar</button></div>}
    {Array.isArray(feed.data?.data) && feed.data.data.length === 0 && <p>Todavía no hay publicaciones compartidas contigo.</p>}
    {(feed.data?.data || []).map(row => <article className="form-section feed-post" key={row.operational_event_id}>
      <header><strong>{row.author_name || 'Integrante autorizado'}</strong><small>{new Date(row.created_at).toLocaleString('es-CO')} · {personal ? row.visibility === 'public' ? 'Publicación pública' : 'Solo tú' : row.shared ? 'Compartida entre organizaciones' : 'Tu organización'}</small></header>
      <p style={{ whiteSpace: 'pre-wrap' }}>{row.content}</p>
      {row.project_reference && <button type="button" className="secondary" onClick={() => onNavigate('portfolio-projects', { analysis_run_id: row.project_reference.analysis_run_id })}>Abrir proyecto autorizado</button>}
      {(row.comments || []).map(value => <p key={value.operational_event_id}><strong>{value.author_name || 'Integrante'}:</strong> {value.content}</p>)}
      {row.comments_limited && <p>Se muestran los comentarios más recientes de esta consulta.</p>}
      {canComment && <form onSubmit={event => comment(row, event)}><label htmlFor={`comment-${row.operational_event_id}`}>Añadir un comentario</label><input id={`comment-${row.operational_event_id}`} required maxLength="2000" value={comments[row.operational_event_id] || ''} onChange={event => setComments(old => ({ ...old, [row.operational_event_id]: event.target.value }))}/><button disabled={busy}>Comentar</button></form>}
    </article>)}
    {message && <p role="status">{message}</p>}
  </section>;
}
