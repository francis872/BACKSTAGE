const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');const root=path.resolve(__dirname,'../..');Object.assign(process.env,{NODE_ENV:'test',BACKSTAGE_RUNTIME_ENV:'development',MONGODB_URI:'',MAPBOX_ACCESS_TOKEN:'',MAPBOX_GEOCODING_PERMANENT:'false',RESEND_API_KEY:'',JWT_SECRET:crypto.randomBytes(48).toString('hex')});delete process.env.VERCEL;delete process.env.VERCEL_ENV;
const backend=path.join(root,'backend'),app=require(path.join(backend,'index')),regexp=require(require.resolve('path-to-regexp',{paths:[path.join(backend,'node_modules/express')]}));const modules=[];function tree(directory){for(const entry of fs.readdirSync(directory,{withFileTypes:true})){if(['node_modules','.vercel','data','logs','__pycache__','historical','uploads'].includes(entry.name)||entry.name.startsWith('.env'))continue;const file=path.join(directory,entry.name);if(entry.isDirectory())tree(file);else if(file.endsWith('.js'))modules.push(file);}}tree(backend);const mounts=new Set(['/']);for(const file of modules)for(const match of fs.readFileSync(file,'utf8').matchAll(/\b(?:app|router|r)\.use\(\s*['"]([^'"]+)['"]/g))mounts.add(match[1]);for(const file of modules){const source=fs.readFileSync(file,'utf8'),values=Object.fromEntries([...source.matchAll(/const\s+(\w+)\s*=\s*['"]([^'"]+)['"]/g)].map(m=>[m[1],m[2]]));for(const match of source.matchAll(/\.use\(\s*`([^`]+)`/g)){const expanded=match[1].replace(/\$\{(\w+)\}/g,(whole,name)=>values[name]||whole);if(!expanded.includes('${'))mounts.add(expanded);}}const endpoints=[],unknown=[];
function walk(stack,prefix='',inherited=[]){let middleware=[...inherited];for(const layer of stack){if(layer.route){const routes=Array.isArray(layer.route.path)?layer.route.path:[layer.route.path];for(const route of routes)for(const method of Object.keys(layer.route.methods).filter(m=>layer.route.methods[m]))endpoints.push({method:method.toUpperCase(),path:prefix+(route==='/'?'':route)||'/',middleware:[...middleware],handlers:layer.route.stack.map(s=>s.name||'anonymous')});}else if(layer.handle?.stack){const mount=[...mounts].find(m=>regexp(m,[],{end:false}).source===layer.regexp.source);if(mount===undefined){unknown.push({parent:prefix,regexp:layer.regexp.source});walk(layer.handle.stack,prefix+'[unresolved:'+layer.regexp.source+']',middleware);}else walk(layer.handle.stack,prefix+(mount==='/'?'':mount),middleware);}else if(!['query','expressInit','serveStatic','jsonParser','corsMiddleware'].includes(layer.name))middleware.push(layer.name||'anonymous');}}
walk(app._router.stack);const openapi=require(path.join(backend,'infrastructure/coreOpenApi'));const documented=new Set();for(const[p,item]of Object.entries(openapi.paths||{}))for(const method of Object.keys(item))if(['get','post','put','patch','delete','head','options'].includes(method))documented.add(method.toUpperCase()+' '+p.replace(/\{([^}]+)\}/g,':param'));
const runtimeMatches=operation=>{const split=operation.indexOf(' '),method=operation.slice(0,split),documentPath=operation.slice(split+1).replaceAll(':param','1');return endpoints.some(e=>e.method===method&&e.path!=='*'&&regexp(e.path,[],{end:true}).test(documentPath));};
const { execFileSync } = require('node:child_process');
function git(args) { return execFileSync('git',['-c','safe.directory='+root.replace(/\\/g,'/'),...args],{cwd:root,encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']}).trim(); }
let sourceState;
try { sourceState={source_commit:git(['rev-parse','HEAD']),working_branch:git(['branch','--show-current']),uncommitted_changes:Boolean(git(['status','--porcelain']))}; }
catch { sourceState={source_commit:null,working_branch:null,uncommitted_changes:null}; }
const summary={
  checked_at:new Date().toISOString(),...sourceState,
  scope:'local_runtime_router_inventory_no_database_or_external_calls',
  endpoint_count:endpoints.length,
  unique_endpoint_count:new Set(endpoints.map(e=>e.method+' '+e.path)).size,
  unresolved_mounts:unknown,
  OpenAPI:{
    document_version:openapi.openapi,contract_version:openapi.info.version,
    documented_operations:documented.size,
    matched_operations:[...documented].filter(runtimeMatches).length,
    unmatched_operations:[...documented].filter(operation=>!runtimeMatches(operation)),
  },
  components:Object.fromEntries(['controllers','services','repositories','routes','middleware','domain'].map(name=>[name,modules.filter(f=>path.relative(backend,f).startsWith(name+path.sep)&&!f.endsWith('.test.js')).length])),
  endpoints:endpoints.sort((a,b)=>(a.path+a.method).localeCompare(b.path+b.method)),
};
const destination=path.resolve(root,process.argv[2]||'docs/core-api/2026-11-02/ENDPOINT_INVENTORY_CURRENT.json');
if(!destination.startsWith(path.join(root,'docs')+path.sep)||path.extname(destination)!=='.json')throw Error('El destino debe ser un JSON dentro de docs/.');
fs.mkdirSync(path.dirname(destination),{recursive:true});
fs.writeFileSync(destination,JSON.stringify(summary,null,2));
console.log(JSON.stringify({...summary,endpoints:undefined}));
process.exitCode=unknown.length||summary.OpenAPI.unmatched_operations.length?1:0;
