import { cloneElement, useState } from 'react';
import { apiRequest } from '../lib/api';
import { hasVolatileBrowserState, getBrowserValue, setBrowserValue } from '../lib/auth';
import AccountSecurityPanel from '../components/AccountSecurityPanel';
import { usePendingChanges } from '../lib/usePendingChanges';
export default function Account({ user, onProfile, onLogout, onSwitchOrganization, switching, technicalTools, onPendingChanges, invitationContent }) {
  const [name,setName]=useState(user.name||''),[phone,setPhone]=useState(user.phone||'');
  const [savedProfile,setSavedProfile]=useState(()=>({name:user.name||'',phone:user.phone||''})),[securityPending,setSecurityPending]=useState(false);
  const [invitationPending,setInvitationPending]=useState(false);
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const key=`backstage:preferences:${user.user_id}:${user.organization_id}`;
  const [comfortable,setComfortable]=useState(()=>{try{return JSON.parse(getBrowserValue(key)||'{}').comfortable===true;}catch{return false;}});
  const profilePending=Boolean(busy||securityPending||name!==savedProfile.name||phone!==savedProfile.phone);
  const pendingChanges=profilePending||invitationPending;
  usePendingChanges(onPendingChanges,pendingChanges);
  const switchOrganization=value=>{if(pendingChanges){setMessage('Guarda o cancela tus cambios y termina las acciones de seguridad antes de cambiar de organización.');return;}onSwitchOrganization(value);};
  const cancelProfile=()=>{setName(savedProfile.name);setPhone(savedProfile.phone);setMessage('');};
  const save=async e=>{e.preventDefault();if(busy)return;setBusy(true);setMessage('');try{const r=await apiRequest('/auth/me',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.trim(),phone:phone.trim()})});const data=await r.json();if(!r.ok)throw Error(data.error||'No pudimos guardar tu perfil.');const saved={name:data.name??name.trim(),phone:data.phone??phone.trim()};setSavedProfile(saved);setName(saved.name);setPhone(saved.phone);onProfile(data);setMessage('Tu perfil quedó guardado.');}catch(error){setMessage(error.message);}finally{setBusy(false);}};
  return <section className="account-workspace"><h2>Tu cuenta</h2><p>Tu información personal y las opciones para usar BACKSTAGE.</p>
    <form onSubmit={save} className="form-section"><h3>Perfil y contacto</h3><label htmlFor="account-name">Nombre</label><input id="account-name" value={name} required minLength="1" maxLength="120" onChange={e=>setName(e.target.value)}/><label htmlFor="account-phone">Teléfono de contacto (opcional)</label><input id="account-phone" type="tel" maxLength="40" value={phone} onChange={e=>setPhone(e.target.value)}/><p>Correo de acceso: <strong>{user.email}</strong></p><button disabled={busy}>{busy?'Guardando…':'Guardar perfil'}</button><button type="button" className="secondary" disabled={busy} onClick={cancelProfile}>Cancelar cambios</button></form>
    <section className="form-section"><h3>Preferencias</h3><label><input type="checkbox" checked={comfortable} onChange={e=>{setComfortable(e.target.checked);setBrowserValue(key,JSON.stringify({comfortable:e.target.checked}));setBrowserValue('backstage:comfortable-reading:v1',e.target.checked?'true':'false');document.documentElement.dataset.reading=e.target.checked?'comfortable':'standard';}}/> Lectura cómoda</label><p>Se aplica en este navegador para tu cuenta y organización.</p>{hasVolatileBrowserState()&&<p role="status">Este navegador no permite guardar preferencias. Se conservarán mientras esta pestaña siga abierta; guarda tu trabajo en BACKSTAGE antes de salir.</p>}</section>
    <AccountSecurityPanel user={user} onLogout={onLogout} onPendingChanges={setSecurityPending}/>
    {invitationContent&&<section className="form-section" aria-label="Invitaciones a organizaciones"><h3>Trabajar con una organización</h3><p>Tu cuenta personal funciona por sí sola. Para usar los recursos de una organización, acepta una invitación con su rol y permisos.</p>{profilePending&&<p role="status">Guarda o cancela los cambios de tu cuenta y termina las acciones de seguridad antes de aceptar una invitación.</p>}<fieldset disabled={profilePending} style={{border:0,padding:0,margin:0}}>{cloneElement(invitationContent,{onPendingChanges:setInvitationPending})}</fieldset></section>}
    {((user.memberships||[]).length>1 || (!user.organization_id && user.memberships?.length)) ? <section className="form-section"><h3>Espacio de trabajo</h3><label htmlFor="organization-switch">Cambiar organización</label><select id="organization-switch" value={user.organization_id ?? ''} disabled={switching} onChange={e=>switchOrganization(e.target.value)}>{!user.organization_id&&<option value="" disabled>Elige una organización</option>}{user.memberships.map(m=><option key={m.organization_id} value={m.organization_id}>{m.organization_name}</option>)}</select></section> : null}
    {technicalTools}
    {message&&<p role="status">{message}</p>}
  </section>;
}
