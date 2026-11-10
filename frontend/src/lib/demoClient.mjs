import {requestTransport} from './requestTransport.mjs';
export const DEMO_SESSION_KEY='backstage:demo:session';
export function createDemoClient({storage,transport=requestTransport}={}){
 let token='',revision=0,queue=Promise.resolve(),starting=null;
 try{const saved=storage?.getItem(DEMO_SESSION_KEY);if(/^[A-Za-z0-9_-]{43}$/.test(saved||''))token=saved;}catch{}
 function remember(value){token=value;try{value?storage?.setItem(DEMO_SESSION_KEY,value):storage?.removeItem(DEMO_SESSION_KEY);}catch{}}
 async function request(route,options={}){
  if(typeof route!=='string'||!/^\/(?:session|scenario|reset|catalog|search|context|analyze|measure|layers\/[a-zA-Z0-9_-]+)(?:\?[^#]*)?$/.test(route))throw Error('La operación no pertenece a la demostración.');
  const headers=new Headers(options.headers);headers.delete('Authorization');headers.delete('X-Organization-Id');headers.delete('Cookie');headers.delete('X-Backstage-Demo-Session');if(token)headers.set('X-Backstage-Demo-Session',token);
  return transport('/api/demo'+route,{...options,headers,credentials:'omit'});
 }
 async function json(route,options={}){const response=await request(route,options),body=await response.json();if(!response.ok){const error=Object.assign(Error(body.error||'La demostración no pudo completar la solicitud.'),{status:response.status});throw error;}return body;}
 const post=(route,body,options={})=>json(route,{...options,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body??{})});
 function accept(body){if(body.session_token)remember(body.session_token);if(Number.isSafeInteger(body.revision))revision=body.revision;return body;}
 return{
  start(){if(starting)return starting;starting=(async()=>{if(token){try{return accept(await json('/session'));}catch(error){if(![401,410].includes(error.status))throw error;remember('');}}return accept(await post('/session'));})().finally(()=>{starting=null;});return starting;},
  catalog:()=>json('/catalog'),layer:(id,bbox,signal)=>json('/layers/'+encodeURIComponent(id)+(bbox?'?bbox='+encodeURIComponent(bbox.join(',')):''),{signal}),
  search:(q,signal)=>json('/search?q='+encodeURIComponent(q),{signal}),context:(geometry,signal)=>post('/context',{geometry},{signal}),
  analyze:(scenario,signal)=>post('/analyze',{scenario},{signal}),
  save(scenario){const task=queue.catch(()=>{}).then(()=>json('/scenario',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({scenario,revision})})).then(accept);queue=task;return task;},
  async reset(){await queue.catch(()=>{});return accept(await post('/reset'));},
  mapRequest:(route,options)=>{if(route!=='/spatial/measure')throw Error('Esta operación cartográfica requiere el entorno organizacional.');return request('/measure',options);},
 };
}
