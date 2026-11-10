// Explicit local launcher for the existing application, never a deployed store.
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
function startLocalDemo(args=process.argv.slice(2)){
 if(process.env.VERCEL||process.env.VERCEL_ENV||process.env.NODE_ENV==='production'||process.env.BACKSTAGE_RUNTIME_ENV==='production')throw Error('La visita local no se puede iniciar en un entorno alojado o de producción.');
 const root=path.resolve(__dirname,'../..'),offset=args.indexOf('--port'),port=offset<0?4175:Number(args[offset+1]);
 if(!Number.isSafeInteger(port)||port<1024||port>65535||args.some((arg,index)=>!['--local','--check','--port'].includes(arg)&&!(offset>=0&&index===offset+1)))throw Error('Usa --local y, opcionalmente, --port seguido de un puerto local.');
 const plan={url:`http://127.0.0.1:${port}/demo`,storage:'explicit encrypted process memory; expires after 30 minutes; no restart persistence',Atlas:false,production:false,build_present:fs.existsSync(path.join(root,'frontend/dist/index.html')),geodata_present:fs.existsSync(path.join(root,'backend/data/demo-medellin/manifest.json'))};
 if(args.includes('--check')){console.log(JSON.stringify(plan));return;}
 if(!args.includes('--local'))throw Error('Confirma el modo local con --local.');
 if(!plan.build_present||!plan.geodata_present)throw Error('Compila primero el frontend y verifica los datos públicos del repositorio.');
 for(const key of ['MONGODB_URI','MONGODB_DB','MONGODB_SPATIAL_DB','MAPBOX_ACCESS_TOKEN','RESEND_API_KEY','HEBRA_ENCRYPTION_KEYS','HEBRA_ACTIVE_KEY_ID','SOI_SCIENCE_RPC_URL','SOI_SCIENCE_RPC_SECRET','BACKSTAGE_ATLAS_NETWORK_CLIENT_ID','BACKSTAGE_ATLAS_NETWORK_CLIENT_SECRET'])process.env[key]='';
 Object.assign(process.env,{NODE_ENV:'development',BACKSTAGE_RUNTIME_ENV:'local',BACKSTAGE_DEMO_ENABLED:'true',BACKSTAGE_DEMO_STORE:'memory',BACKSTAGE_ATLAS_NETWORK_MODE:'direct',MAPBOX_GEOCODING_PERMANENT:'false',JWT_SECRET:crypto.randomBytes(48).toString('base64url')});
 const app=require('../index'); // Same Core/routes/static application; no supervisor.
 const server=require('node:http').createServer((req,res)=>{if(req.url==='/api'||req.url.startsWith('/api/')){req.backstageApiRequest=true;req.url=req.url.slice(4)||'/';}app(req,res);});
 server.listen(port,'127.0.0.1',()=>console.log(`BACKSTAGE Demo local: ${plan.url}\nEscenarios temporales cifrados; no se utiliza Atlas. Ctrl+C para cerrar.`));
 const stop=()=>{server.closeAllConnections();server.close(()=>process.exit(0));};process.once('SIGINT',stop);process.once('SIGTERM',stop);return server;
}
if(require.main===module){try{startLocalDemo();}catch(error){console.error(error.message);process.exitCode=1;}}
module.exports={startLocalDemo};
