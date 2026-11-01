const express=require('express'),{authenticate}=require('../auth'),{createRequireOrganizationContext}=require('../middleware/organizationContext'),{authorizeRoles,ROLES}=require('../middleware/rbac'),wrap=require('../utils/asyncHandler');
function createOfficialLayersRouter(service=require('../services/officialLayers.service').service,organizationService){const r=express.Router();r.use(authenticate,createRequireOrganizationContext(organizationService),authorizeRoles(ROLES.ADMIN,ROLES.ANALYST,ROLES.VIEWER));r.get('/layers',(req,res)=>res.json(service.catalog()));
 const cancelled=(req,res)=>{const c=new AbortController();res.once('close',()=>{if(!res.writableEnded)c.abort();});return c.signal;};
 r.get('/layers/:id/features',wrap(async(req,res)=>res.set('Cache-Control','private, max-age=30').json(await service.query(req.params.id,{bbox:req.query.bbox,signal:cancelled(req,res)}))));
 r.post('/context',wrap(async(req,res)=>res.set('Cache-Control','no-store').json(await service.context(req.body?.geometry,{signal:cancelled(req,res)}))));return r;}
module.exports={createOfficialLayersRouter};
