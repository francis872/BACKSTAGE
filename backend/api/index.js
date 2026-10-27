const { assertRuntimeConfiguration } = require('../infrastructure/runtimeConfiguration');
const { logFailure } = require('../infrastructure/safeLogger');
function createHandler({ getApp=()=>require('../index'), environment=()=>process.env, writeFailure=logFailure }={}) {
  let app;
  return (req,res) => {
    try {
      assertRuntimeConfiguration(environment());
      app ||= getApp();
      const url=new URL(req.url,'http://localhost'),routedPath=url.searchParams.get('__vercel_path');
      if(routedPath!==null){url.searchParams.delete('__vercel_path');url.pathname=`/${routedPath.replace(/^\/+/, '')}`;}
      else if(url.pathname==='/api'||url.pathname.startsWith('/api/'))url.pathname=url.pathname.replace(/^\/api(?=\/|$)/,'')||'/';
      req.url=`${url.pathname}${url.search}`;delete req._parsedUrl;delete req._parsedPath;
      return app(req,res);
    } catch(error) {
      const configuration=error.code==='RUNTIME_CONFIGURATION_INVALID';
      writeFailure(configuration?'api.configuration.rejected':'api.request.failed',error,{requestId:req.requestId});
      if(res.headersSent)return res.end();
      res.setHeader('Cache-Control','no-store');
      return res.status(configuration?503:500).json({error:'El servicio no está disponible. Contacta al administrador.',code:configuration?'RUNTIME_CONFIGURATION_INVALID':'SERVICE_UNAVAILABLE'});
    }
  };
}
module.exports=createHandler();
module.exports.createHandler=createHandler;
