const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),express=require('express');
const {frontendStatic}=require('../middleware/frontendStatic'),{createHandler}=require('../api');
test('a compiled assets directory cannot redirect the protected assets API into the SPA',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'backstage-static-route-')),assets=path.join(dir,'assets'),file=path.join(assets,'application.js');fs.mkdirSync(assets);fs.writeFileSync(file,'/* actual static asset fixture */');
 const app=express();app.use(frontendStatic(dir));app.get('/assets',(req,res)=>res.status(401).json({error:'Authentication required'}));app.get('*',(req,res)=>res.type('html').send('<!doctype html>SPA fixture'));
 const server=http.createServer(createHandler({getApp:()=>app,environment:()=>({NODE_ENV:'test'})}));await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(async()=>{await new Promise(r=>server.close(r));fs.unlinkSync(file);fs.rmdirSync(assets);fs.rmdirSync(dir);});
 const origin='http://127.0.0.1:'+server.address().port;
 const api=await fetch(origin+'/api/assets',{redirect:'manual'});assert.equal(api.status,401);assert.equal(api.headers.get('location'),null);assert(api.headers.get('content-type').includes('application/json'));
 const asset=await fetch(origin+'/assets/application.js');assert.equal(asset.status,200);assert((await asset.text()).includes('static asset fixture'));
 const page=await fetch(origin+'/dashboard');assert.equal(page.status,200);assert((await page.text()).includes('SPA fixture'));
});
