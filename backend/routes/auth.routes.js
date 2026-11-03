const express = require('express');
const { authenticate } = require('../auth');
const authController = require('../controllers/auth.controller');
const { createRateLimiter } = require('../middleware/platformSecurity');
const { createAtlasRateLimiter } = require('../middleware/atlasRateLimiter');
const limiter = process.env.VERCEL ? createAtlasRateLimiter : createRateLimiter;

const router = express.Router();
router.use((req,res,next)=>{res.set('Cache-Control','no-store');res.vary('Authorization');next();});
const {requireActiveSession}=require('./accountSecurity.routes');

const loginLimiter = limiter({ namespace: 'login',
  windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 10),
});
const registerLimiter = limiter({ namespace: 'register',
  windowMs: Number(process.env.AUTH_REGISTER_RATE_LIMIT_WINDOW_MS || 60 * 60 * 1000),
  max: Number(process.env.AUTH_REGISTER_RATE_LIMIT_MAX || 5),
});

router.post('/login', loginLimiter, authController.login);
router.post('/register', registerLimiter, authController.register);
router.use('/mfa', require('./identityMfa.routes').createIdentityMfaRouter());
for(const[action,method]of [['accept','acceptInvitation'],['inspect','inspectInvitation'],['reject','rejectInvitation']])router.post(`/invitations/${action}`,authenticate,requireActiveSession,limiter({namespace:'invitation_'+action,windowMs:15*60*1000,max:20}),authController[method]);
router.get('/me', authenticate, requireActiveSession, authController.me);
router.patch('/me',authenticate,requireActiveSession,authController.updateProfile);
router.get('/permissions',authenticate,requireActiveSession,authController.permissions);
router.get('/organizations', authenticate, requireActiveSession, authController.listOrganizations);
router.post('/switch-organization', authenticate, requireActiveSession, authController.switchOrganization);
router.use(require('./accountSecurity.routes').createAccountSecurityRouter());

module.exports = router;
