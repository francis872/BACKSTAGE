const express=require('express');
const {authenticate}=require('../auth');
const {requireOrganizationContext}=require('../middleware/organizationContext');
const wrap=require('../utils/asyncHandler');
const {service}=require('../services/collaboration.service');
const {createPersonalFeedService}=require('../services/personalFeed.service');
const ApiError=require('../utils/ApiError');
function createFeedRouter({collaboration=service,personal=createPersonalFeedService(),organizationContext=requireOrganizationContext}={}){
 const router=express.Router();
 router.use(authenticate,(req,res,next)=>{res.set('Cache-Control','no-store');res.vary('Authorization');res.vary('X-Organization-Id');next();});
 router.use(wrap(async(req,res,next)=>{
  await personal.validateSession(req.user);
  if(req.query.context!=null&&!['personal','organization'].includes(req.query.context))throw new ApiError(400,'Selecciona Feed personal u organizacional.');
  req.personalFeed=req.query.context==='personal'||req.query.context==null&&req.user.organization_id==null&&!req.get('X-Organization-Id');
  if(req.personalFeed)return next();
  return organizationContext(req,res,next);
 }));
 router.get('/capabilities',wrap(async(req,res)=>res.json(req.personalFeed?await personal.capabilities(req.user):{scope:'organization',can_read:true,can_publish:['admin','analyst'].includes(req.organization.role),can_comment:['admin','analyst'].includes(req.organization.role)})));
 router.get('/',wrap(async(req,res)=>res.json(req.personalFeed?await personal.list(req.user,req.query):await collaboration.list(req.organization.organization_id,req.user.user_id,req.query))));
 router.post('/',wrap(async(req,res)=>res.status(201).json(req.personalFeed?await personal.publish(req.user,req.body):await collaboration.publish(req.organization.organization_id,req.user.user_id,req.body))));
 router.post('/:id/comments',wrap(async(req,res)=>res.status(201).json(req.personalFeed?await personal.comment(req.user,req.params.id,req.body):await collaboration.comment(req.organization.organization_id,req.user.user_id,req.params.id,req.body))));
 return router;
}
module.exports=createFeedRouter();module.exports.createFeedRouter=createFeedRouter;
