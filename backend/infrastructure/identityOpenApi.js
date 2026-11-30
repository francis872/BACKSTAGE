const { ORGANIZATION_ROLES, POLICY_VERSION, TECHNICAL_DIAGNOSTICS } = require('../domain/authorizationPolicy');
const ref=name=>({$ref:`#/components/schemas/${name}`});
const object=(properties,required=[])=>({type:'object',additionalProperties:false,properties,required});
const text={type:'string'},email={type:'string',format:'email'},password={type:'string',minLength:8,maxLength:72,writeOnly:true},role={enum:Object.values(ORGANIZATION_ROLES)};
const orgId={type:'integer',minimum:1},token={type:'string',pattern:'^[A-Za-z0-9_-]{43}$',writeOnly:true};
const json=schema=>({'application/json':{schema}});
const errors=Object.fromEntries([400,401,403,404,409,410,413,429,503].map(status=>[status,{description:'Validación, autorización, estado o dependencia no disponible',content:json(ref('Error'))}]));
function operation(summary,{schema,output={type:'object'},status=200,publicAccess=false,description}={}){
  return{summary,tags:['Backstage Identity'],...(description?{description}:{}),...(publicAccess?{security:[]}:{}),...(schema?{requestBody:{required:true,content:json(schema)}}:{}),responses:{[status]:{description:'Operación completada',headers:{'Cache-Control':{schema:{const:'no-store'}}},content:json(output)},...errors}};
}
const paths={
 '/auth/register':{post:operation('Crear una identidad personal, una organización propia o aceptar una invitación',{publicAccess:true,status:201,schema:ref('IdentityRegistrationInput'),output:ref('IdentitySession'),description:'Sin organización se registra una cuenta personal sin membresías. account_type=personal no se combina con organización ni invitación. El token de invitación debe corresponder al correo y estar vigente; no crea otra organización. No admite rol, identificador de organización ni privilegios técnicos.'})},
 '/auth/login':{post:operation('Autenticar identidad personal, con o sin membresías',{publicAccess:true,schema:object({email,password,organization_id:orgId},['email','password']),output:{oneOf:[ref('IdentitySession'),ref('IdentityMfaChallenge')]},description:'Una identidad con MFA recibe un desafío, nunca una sesión antes de comprobar el segundo factor. Una cuenta sin membresías recibe contexto organizacional nulo.'})},
 '/auth/me':{get:operation('Perfil personal y membresías actuales',{output:ref('IdentityProfile')}),patch:operation('Actualizar únicamente nombre o teléfono personal',{schema:{...object({name:{type:'string',minLength:1,maxLength:120},phone:{type:'string',maxLength:40}}),minProperties:1},output:ref('IdentityProfile')})},
 '/auth/permissions':{get:operation('Matriz organizacional y autorización técnica propias, tomadas del almacenamiento vigente',{output:object({policy_version:{const:POLICY_VERSION},organization_id:{type:['integer','null']},role:{enum:[...role.enum,null]},organization_permissions:{type:'array',items:text},technical_permissions:{type:'array',items:{const:TECHNICAL_DIAGNOSTICS}},organization_roles:{type:'array',items:{type:'object'}}})})},
 '/auth/organizations':{get:operation('Membresías propias activas; no es un directorio público de organizaciones',{output:{type:'array',items:ref('IdentityMembership')}})},
 '/auth/switch-organization':{post:operation('Elegir contexto personal o una membresía vigente del titular',{schema:object({organization_id:{anyOf:[orgId,{type:'null'}]}},['organization_id']),output:ref('IdentitySession'),description:'organization_id=null selecciona Personal sin borrar membresías. Omitir organization_id en login conserva el contexto predeterminado anterior.'})},
 '/auth/invitations/inspect':{post:operation('Consultar invitación pendiente; solo para su destinatario autenticado',{schema:object({token},['token'])})},
 '/auth/invitations/accept':{post:operation('Aceptar invitación y activar el espacio invitante',{schema:object({token},['token']),output:ref('IdentitySession'),description:'Repetir con el mismo destinatario devuelve la membresía actual sin duplicarla. Una membresía posteriormente revocada no se restaura mediante repetición.'})},
 '/auth/invitations/reject':{post:operation('Rechazar invitación pendiente sin agregar una membresía',{schema:object({token},['token'])})},
 '/auth/capabilities':{get:operation('Disponibilidad real de recuperación y verificación por correo',{publicAccess:true})},
 '/auth/forgot-password':{post:operation('Solicitar recuperación sin revelar si el correo está registrado',{schema:object({email},['email']),publicAccess:true,status:202})},
 '/auth/reset-password':{post:operation('Consumir un token de recuperación y revocar sesiones anteriores',{schema:object({token,password},['token','password']),publicAccess:true})},
 '/auth/verify-email':{post:operation('Consumir token de verificación de correo',{schema:object({token},['token']),publicAccess:true})},
 '/auth/request-verification':{post:operation('Solicitar verificación con el proveedor configurado',{status:202})},
 '/auth/change-password':{post:operation('Cambiar contraseña con credencial actual y revocar sesiones',{schema:object({current_password:text,password},['current_password','password'])})},
 '/auth/sessions':{get:operation('Hasta veinte sesiones propias; sin identificadores bearer ni hashes internos')},
 '/auth/sessions/revoke-all':{post:operation('Revocar todas las sesiones con contraseña actual',{schema:object({current_password:text},['current_password'])})},
 '/auth/sessions/{id}':{parameters:[{name:'id',in:'path',required:true,schema:text}],delete:operation('Revocar una sesión propia mediante su referencia pública')},
 '/auth/logout':{post:operation('Revocar la sesión actual en el servidor')},
 '/auth/mfa/status':{get:operation('Estado real del segundo factor propio')},
 '/auth/mfa/setup':{post:operation('Preparar un factor TOTP con contraseña actual',{schema:object({current_password:text},['current_password'])})},
 '/auth/mfa/confirm':{post:operation('Confirmar TOTP y entregar códigos de recuperación una sola vez',{schema:object({code:text},['code'])})},
 '/auth/mfa/disable':{post:operation('Desactivar factor con contraseña y código válido',{schema:object({current_password:text,code:text},['current_password','code'])})},
 '/auth/mfa/verify-login':{post:operation('Consumir desafío y código TOTP o de recuperación',{publicAccess:true,schema:object({challenge:text,code:text},['challenge','code']),output:ref('IdentitySession')})},
 '/users':{get:operation('Hasta mil miembros de la organización activa; administrador vigente',{output:{type:'array',items:{type:'object'}}}),post:operation('Crear identidad nueva y membresía; no reclamar una cuenta existente por correo',{status:201,schema:object({name:text,email,password,role},['email','password'])})},
 '/users/{id}':{parameters:[{name:'id',in:'path',required:true,schema:orgId}],get:operation('Miembro de la propia organización'),put:operation('Modificar rol y nombre local; no privilegios técnicos',{schema:object({name:text,role})}),delete:operation('Revocar membresía conservando la cuenta global y otras organizaciones')},
 '/users/{id}/password':{parameters:[{name:'id',in:'path',required:true,schema:orgId}],put:operation('Cambio administrativo restringido; no permite cuentas multiempresa',{schema:object({password},['password'])})},
 '/users/invitations':{get:operation('Hasta cien invitaciones propias con estado y entrega declarados'),post:operation('Crear invitación y enlace manual; no afirma envío de correo',{status:201,schema:object({email,role},['email']),description:'El token se entrega una sola vez; solo su hash se almacena. Expira en siete días. delivery.method=manual_link y state=ready_to_share no significan entrega por correo.'})},
 '/users/invitations/{id}':{parameters:[{name:'id',in:'path',required:true,schema:{type:'string',format:'uuid'}}],delete:operation('Revocar invitación pendiente de la propia organización')},
 '/operations/health':{get:operation('Diagnóstico global reservado al permiso técnico persistido',{description:`Requiere ${TECHNICAL_DIAGNOSTICS} vigente y sesión nativa válida. Ser administrador de organización no concede este permiso. No existe un endpoint público para asignarlo.`})},
};
const schemas={
 IdentityRegistrationInput:object({name:{type:'string',minLength:1,maxLength:120},email,password,account_type:{enum:['personal','organization']},organization_name:{type:'string',minLength:2,maxLength:120},invitation_token:token},['name','email','password']),
 IdentityMembership:object({organization_id:orgId,organization_slug:text,organization_name:text,role},['organization_id','role']),
 IdentityProfile:{type:'object',required:['user_id','email','memberships','organization_id','role'],properties:{user_id:orgId,email,name:text,phone:text,organization_id:{type:['integer','null']},organization_name:{type:['string','null']},organization_slug:{type:['string','null']},role:{enum:[...role.enum,null]},memberships:{type:'array',items:ref('IdentityMembership')},technical_permissions:{type:'array',items:{const:TECHNICAL_DIAGNOSTICS}}}},
 IdentitySession:{type:'object',required:['token','user'],properties:{token:{type:'string',readOnly:true},user:ref('IdentityProfile'),organization:{type:['object','null']},invitation_accepted:{type:'boolean'},invitation_replayed:{type:'boolean'}}},
 IdentityMfaChallenge:{type:'object',required:['requires_mfa','challenge'],properties:{requires_mfa:{const:true},challenge:{type:'string',writeOnly:true}}},
};
module.exports={paths,schemas};
