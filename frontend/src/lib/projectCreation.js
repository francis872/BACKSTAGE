import {apiRequest} from './api';
import {getSessionUser} from './auth';
const pending=new Map();
function canonical(v){if(Array.isArray(v))return v.map(canonical);if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));return v;}
export async function submitProject(payload){
 const user=getSessionUser(),body=JSON.stringify(canonical(payload));
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
 const storageKey=`backstage:project-request:${user?.organization_id}:${user?.user_id}:`+Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
 let key=pending.get(storageKey);try{key ||= sessionStorage.getItem(storageKey);}catch{}
 key ||= crypto.randomUUID();pending.set(storageKey,key);try{sessionStorage.setItem(storageKey,key);}catch{}
 let failure;
 for(let attempt=0;attempt<2;attempt++){
  try{
   const response=await apiRequest('/analysis/projects',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body});
   const project=await response.json();if(!response.ok){const error=new Error(project.error||'No se pudo crear el proyecto.');error.status=response.status;throw error;}
   if(!Number.isSafeInteger(project.analysis_run_id))throw Error('No se pudo confirmar el proyecto guardado.');
   pending.delete(storageKey);try{sessionStorage.removeItem(storageKey);}catch{}return project;
  }catch(error){failure=error;if(error.code==='SESSION_CONTEXT_CHANGED'||error.status&&error.status<500)throw error;if(attempt===0)continue;}
 }
 const error=new Error('No pudimos confirmar si el proyecto quedó guardado. Vuelve a pulsar Crear proyecto con los mismos datos: se recuperará la misma solicitud, sin duplicarla.');error.code='PROJECT_OUTCOME_UNKNOWN';error.cause=failure;throw error;
}
