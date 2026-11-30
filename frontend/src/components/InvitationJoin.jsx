import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import Button from './ui/Button';
import Input from './ui/Input';
import {usePendingChanges} from '../lib/usePendingChanges';

export default function InvitationJoin({ initialToken = '', email, onAccepted, onRejected, onDismiss, onPendingChanges }) {
  const [token, setToken] = useState(initialToken);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [expanded,setExpanded]=useState(Boolean(initialToken));
  const [details,setDetails]=useState(null),[checking,setChecking]=useState(false);
  usePendingChanges(onPendingChanges,Boolean(token.trim()||busy));
  useEffect(()=>{setToken(initialToken);if(initialToken)setExpanded(true);},[initialToken]);
  useEffect(()=>{const controller=new AbortController();setDetails(null);setChecking(false);if(!/^[A-Za-z0-9_-]{43}$/.test(token.trim()))return()=>controller.abort();setChecking(true);setMessage('');
    const timer=setTimeout(()=>apiRequest('/auth/invitations/inspect',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:token.trim()}),signal:controller.signal}).then(async response=>{const data=await response.json();if(!response.ok)throw Error(data.error||'No pudimos consultar la invitación.');if(!data.organization_name||!data.role)throw Error('La respuesta de invitación está incompleta.');if(!controller.signal.aborted)setDetails(data);}).catch(error=>{if(!controller.signal.aborted)setMessage(error.message);}).finally(()=>{if(!controller.signal.aborted)setChecking(false);}),250);
    return()=>{clearTimeout(timer);controller.abort();};
  },[token,email]);
  const act = async (event,reject=false) => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setMessage('');
    try {
      const response = await apiRequest(`/auth/invitations/${reject?'reject':'accept'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: token.trim() }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'No se pudo aceptar la invitación.');
      if(reject)await onRejected?.(body);else await onAccepted(body);
      setToken('');setDetails(null);setMessage(reject?'Invitación rechazada. No se agregó ninguna membresía.':'Invitación aceptada. La organización invitante está activa.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };
  return <details className="form-section" open={expanded} onToggle={event=>setExpanded(event.currentTarget.open)}>
    <summary>Unirse mediante invitación</summary>
    <p>Aceptarás con la cuenta {email}. El acceso y el rol corresponden a la invitación recibida.</p>
    {checking&&<p role="status">Consultando la invitación…</p>}
    {details&&<p>Organización: <strong>{details.organization_name}</strong>. Rol: {({admin:'Administrador',analyst:'Analista',viewer:'Consultor (solo lectura)'})[details.role]}. Vence el {new Date(details.expires_at).toLocaleDateString('es-CO')}.</p>}
    <form onSubmit={act} aria-label="Aceptar invitación">
      <Input label="Código de invitación" value={token} onChange={event => setToken(event.target.value)} autoComplete="off" required minLength={43} maxLength={43} disabled={busy} />
      <Button type="submit" loading={busy} disabled={!details||checking}>Aceptar invitación</Button>
      <Button type="button" variant="secondary" disabled={busy||!details||checking} onClick={event=>act(event,true)}>Rechazar invitación</Button>
      <Button type="button" variant="secondary" disabled={busy} onClick={()=>{setToken('');setDetails(null);setMessage('');setExpanded(false);onDismiss?.();}}>Cerrar invitación</Button>
    </form>
    {message && <p role="status">{message}</p>}
  </details>;
}
