import { useEffect,useState } from 'react';
import { apiRequest } from '../lib/api';
import IdentityMfaPanel from './IdentityMfaPanel';
import { usePendingChanges } from '../lib/usePendingChanges';
const cancelled=error=>error?.name==='AbortError'||['DORSEY_CONTEXT_CHANGED','SESSION_CONTEXT_CHANGED'].includes(error?.code);
export async function readAccountSessions(request=apiRequest,signal){
 const response=await request('/auth/sessions',{signal});const data=await response.json();
 if(!response.ok)throw new Error(data?.error||'No pudimos consultar las sesiones. Vuelve a intentarlo.');
 if(!Array.isArray(data?.data))throw new Error('El servicio no pudo confirmar la lista de sesiones. Vuelve a consultar.');
 return data;
}
export default function AccountSecurityPanel({user,onLogout,onPendingChanges}){
 const [capabilities,setCapabilities]=useState(null),[sessions,setSessions]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [sessionsLoading,setSessionsLoading]=useState(false),[sessionsError,setSessionsError]=useState('');
 const [current,setCurrent]=useState(''),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState(''),[revokePassword,setRevokePassword]=useState('');
 const [mfaPending,setMfaPending]=useState(false);
 usePendingChanges(onPendingChanges,busy||mfaPending||Boolean(current||password||confirmation||revokePassword));
 const clearPassword=()=>{setCurrent('');setPassword('');setConfirmation('');};
 const load=async(signal)=>{setSessionsLoading(true);setSessionsError('');try{const data=await readAccountSessions(apiRequest,signal);setSessions(data);return data;}catch(error){if(!cancelled(error))setSessionsError(error.message);throw error;}finally{setSessionsLoading(false);}};
 useEffect(()=>{const c=new AbortController();load(c.signal).catch(()=>{});apiRequest('/auth/capabilities',{signal:c.signal}).then(async r=>{if(r.ok)setCapabilities(await r.json());}).catch(()=>{});return()=>c.abort();},[user.user_id]);
 const action=async(path,body,method='POST')=>{if(busy)return;setBusy(true);setMessage('');try{const r=await apiRequest(`/auth/${path}`,{method,headers:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});const data=await r.json();if(!r.ok)throw Error(data.error||'No pudimos completar esta acción.');if(path==='change-password')clearPassword();if(path==='sessions/revoke-all')setRevokePassword('');setMessage(data.message||'La acción quedó guardada.');if(data.requires_login||data.current_session_closed){onLogout({serverRevoked:true});return;}await load().catch(()=>{});}catch(error){if(!cancelled(error))setMessage(error.message);}finally{setBusy(false);}};
 return <section className="form-section account-security"><h3>Seguridad y sesiones</h3><p>Correo {user.email_verified?'verificado':'pendiente de verificar'}.</p>
   <IdentityMfaPanel user={user} onPendingChanges={setMfaPending}/>
   {!user.email_verified&&<><button type="button" className="secondary" disabled={busy||!capabilities?.email_verification} onClick={()=>action('request-verification',{})}>Enviar enlace de verificación</button>{capabilities?.email_verification===false&&<p className="auth-hint">Falta configurar el proveedor de correo. Tu acceso actual se conserva.</p>}</>}
   <details><summary>Cambiar mi contraseña</summary><form onSubmit={e=>{e.preventDefault();if(password!==confirmation){setMessage('Las contraseñas no coinciden.');return;}action('change-password',{current_password:current,password});}}>
     <label htmlFor="security-current-password">Contraseña actual</label><input id="security-current-password" type="password" autoComplete="current-password" required maxLength={72} value={current} onChange={e=>setCurrent(e.target.value)}/>
     <label htmlFor="security-new-password">Nueva contraseña</label><input id="security-new-password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)}/>
     <label htmlFor="security-confirm-password">Repite la nueva contraseña</label><input id="security-confirm-password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={confirmation} onChange={e=>setConfirmation(e.target.value)}/>
     <p>Al guardarla se cerrarán las sesiones anteriores. Volverás a entrar con la nueva contraseña.</p><button disabled={busy}>Guardar contraseña y volver a entrar</button><button type="button" className="secondary" disabled={busy} onClick={clearPassword}>Cancelar cambio de contraseña</button>
   </form></details>
   <details><summary>Mis sesiones abiertas</summary><p>Se muestran los accesos registrados desde esta versión; no se recopilan ubicaciones del dispositivo.</p>
     {sessionsLoading&&<p role="status">Consultando sesiones…</p>}
     {sessionsError&&<p role="alert">{sessionsError}{sessions?' Conservamos la última lista consultada.':''}</p>}
     {sessions?.legacy_sessions_may_exist&&<p>Puede haber sesiones de una versión anterior que no aparecen individualmente. Cerrar todas también las invalida.</p>}
     {sessions?.data?.map(row=><div className="session-entry" key={row.id}><span>{row.current?'Esta sesión':'Otro acceso'} · iniciada {new Date(row.started_at).toLocaleString()} · vence {new Date(row.expires_at).toLocaleString()}</span><button type="button" className="secondary" disabled={busy} onClick={()=>action(`sessions/${row.id}`,undefined,'DELETE')}>Cerrar esta sesión</button></div>)}
     {sessions&&sessions.data.length===0&&<p>No hay sesiones registradas en esta consulta.</p>}
     <button type="button" className="secondary" disabled={sessionsLoading} aria-busy={sessionsLoading||undefined} onClick={()=>load().catch(()=>{})}>{sessionsLoading?'Consultando sesiones…':sessionsError?'Volver a consultar sesiones':sessions?'Actualizar sesiones':'Consultar sesiones'}</button>
     <details><summary>Cerrar todas mis sesiones</summary><form onSubmit={e=>{e.preventDefault();action('sessions/revoke-all',{current_password:revokePassword});}}><label htmlFor="security-revoke-password">Confirma tu contraseña actual</label><input id="security-revoke-password" type="password" autoComplete="current-password" required maxLength={72} value={revokePassword} onChange={e=>setRevokePassword(e.target.value)}/><p>También saldrás de este navegador.</p><button disabled={busy}>Confirmar cierre de todas las sesiones</button><button type="button" className="secondary" disabled={busy} onClick={()=>setRevokePassword('')}>Cancelar cierre de sesiones</button></form></details>
   </details>
   <button type="button" className="secondary" onClick={()=>onLogout()}>Cerrar sesión</button>{message&&<p role="status">{message}</p>}
 </section>;
}
