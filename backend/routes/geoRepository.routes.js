const express=require('express'),{authenticate}=require('../auth'),{createRequireOrganizationContext}=require('../middleware/organizationContext'),{authorizeRoles,ROLES}=require('../middleware/rbac'),wrap=require('../utils/asyncHandler');
function createGeoRepositoryRouter(service=require('../services/geoRepository.service').service,organizationService){const r=express.Router();r.use(authenticate,createRequireOrganizationContext(organizationService),authorizeRoles(ROLES.ADMIN,ROLES.ANALYST,ROLES.VIEWER));const context=req=>({organizationId:req.organization.organization_id,userId:req.user.user_id,role:req.organization.role}),write=authorizeRoles(ROLES.ADMIN,ROLES.ANALYST);
 r.get('/repositories',wrap(async(req,res)=>res.json({data:await service.list(context(req))})));
 r.post('/inspect',write,wrap(async(req,res)=>res.json({data:await service.inspect(context(req),req.body)})));
 r.post('/repositories',write,wrap(async(req,res)=>res.status(201).json({data:await service.repository(context(req),req.body)})));
 r.get('/snapshots',wrap(async(req,res)=>{let bounds=null;if(req.query.active_bbox){bounds=String(req.query.active_bbox).split(',').map(Number);if(bounds.length!==4||!bounds.every(Number.isFinite)||bounds[0]<-180||bounds[2]>180||bounds[1]<-90||bounds[3]>90||bounds[0]>bounds[2]||bounds[1]>bounds[3])return res.status(400).json({error:'La extensión activa no es válida.'});}res.json({data:await service.snapshots(context(req),req.query.repository_id,bounds)});}));
 r.post('/snapshots',write,wrap(async(req,res)=>res.status(201).json({data:await service.incorporate(context(req),req.body)})));
 r.post('/snapshots/from-official',write,wrap(async(req,res)=>res.status(201).json({data:await service.fromOfficial(context(req),req.body)})));
 r.get('/snapshots/:id',wrap(async(req,res)=>res.set('Cache-Control','no-store').json({data:await service.read(context(req),req.params.id)})));
 r.post('/snapshots/:id/link',write,wrap(async(req,res)=>res.json({data:await service.link(context(req),req.params.id,req.body)})));return r;}
module.exports={createGeoRepositoryRouter};
