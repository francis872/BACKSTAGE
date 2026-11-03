const { assertRuntimeConfiguration } = require('../infrastructure/runtimeConfiguration');
const { logFailure } = require('../infrastructure/safeLogger');
function createHandler({ getApp=()=>require('../index'), environment=()=>process.env, writeFailure=logFailure, admitNetwork=env=>require('../infrastructure/atlasNetworkAdmission').ensureAtlasNetworkAdmission(env) }={}) {
  let app;
  return (req,res) => {
    const failure=error=>{
      const configuration=error.code==='RUNTIME_CONFIGURATION_INVALID',network=error.code==='ATLAS_NETWORK_UNAVAILABLE';
      writeFailure(configuration?'api.configuration.rejected':'api.request.failed',error,{requestId:req.requestId});
      if(res.headersSent)return res.end();
      res.setHeader('Cache-Control','no-store');
      const status=configuration||network?503:500,body={error:'El servicio no está disponible. Contacta al administrador.',code:configuration?'RUNTIME_CONFIGURATION_INVALID':network?'ATLAS_NETWORK_UNAVAILABLE':'SERVICE_UNAVAILABLE'};
      if(network)res.setHeader('Retry-After','5');
      if(typeof res.status==='function')return res.status(status).json(body);
      res.statusCode=status;res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(body));
    };
    const dispatch=()=>{
      app ||= getApp();
      req.backstageApiRequest=true;
      const url=new URL(req.url,'http://localhost'),routedPath=url.searchParams.get('__vercel_path');
      if(routedPath!==null){url.searchParams.delete('__vercel_path');url.pathname=`/${routedPath.replace(/^\/+/, '')}`;}
      else if(url.pathname==='/api'||url.pathname.startsWith('/api/'))url.pathname=url.pathname.replace(/^\/api(?=\/|$)/,'')||'/';
      req.url=`${url.pathname}${url.search}`;delete req._parsedUrl;delete req._parsedPath;
      return app(req,res);
    };
    try {
      const env=environment();assertRuntimeConfiguration(env);
      if(env.BACKSTAGE_ATLAS_NETWORK_MODE==='dynamic-ip')return Promise.resolve(admitNetwork(env)).then(dispatch).catch(failure);
      return dispatch();
    }catch(error){return failure(error);}
  };
}
module.exports=createHandler();
module.exports.createHandler=createHandler;
