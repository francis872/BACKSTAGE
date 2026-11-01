const express=require('express'),wrap=require('../utils/asyncHandler');
const {authorizeRoles,ROLES}=require('../middleware/rbac');
const {service}=require('../services/territorialStudy.service');
function createStudyRouter(studies=service){const router=express.Router();
 router.use(authorizeRoles(ROLES.ADMIN,ROLES.ANALYST));
 const context=req=>({organizationId:req.organization.organization_id,userId:req.user.user_id,session:{session_version:req.user.session_version??0,session_id:req.user.session_id||null}});
 const options=body=>({includePublic:body?.include_public_context===true});
 router.get('/',wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.json({data:await studies.list(context(req))});}));
 router.post('/preview',wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.json({data:await studies.preview(context(req),req.body.study,options(req.body))});}));
 router.post('/',wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.status(201).json({data:await studies.save(context(req),req.body.study,{...options(req.body),previousId:req.body.previous_study_id,commandKey:req.get('Idempotency-Key')||null})});}));
 router.get('/:id',wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.json({data:await studies.get(context(req),req.params.id)});}));
 router.post('/:id/recalculate',wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.json({data:await studies.recalculate(context(req),req.params.id,options(req.body))});}));
 return router;}
module.exports={createStudyRouter};
