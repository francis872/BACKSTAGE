const bco=require('../computational/openapi');
const ph=require('../domain/horizontalProperty');
const ref=name=>({$ref:`#/components/schemas/${name}`});
const json=schema=>({'application/json':{schema}});
const errors=Object.fromEntries([400,401,403,404,409,413,429,503].map(code=>[code,{description:`Error ${code}`,content:json(ref('Error'))}]));
const response=(code=200,schema={type:'object'})=>({[code]:{description:'Respuesta autorizada',content:json(schema)},...errors});
const body=schema=>({required:true,content:json(schema)}),id={name:'id',in:'path',required:true,schema:{type:'integer',minimum:1}};
module.exports={...bco,info:{title:'BACKSTAGE Core · contratos de fase 2',version:'1.0.0',description:'API aditiva de orquestación e integraciones. Los contratos heredados conservan sus rutas y su documentación específica.'},servers:[{url:'/'}],paths:{...Object.fromEntries(Object.entries(bco.paths).map(([p,v])=>[`/computational${p}`,v])),
 '/integrations/sources':{get:{summary:'Catálogo de fuentes de la organización, sin configuración privada',responses:response()},post:{summary:'Registrar/actualizar por nombre; requiere admin',requestBody:body(ref('IntegrationSourceInput')),responses:response(201,ref('IntegrationSourceRead'))}},
 '/integrations/sources/{id}':{parameters:[id],get:{summary:'Metadatos de una fuente propia',responses:response()},patch:{summary:'Editar configuración con revisión; admin vigente',requestBody:body(ref('IntegrationSourceChange')),responses:response()},delete:{summary:'Archivar y desactivar; conserva eventos y referencias',requestBody:body(ref('Revision')),responses:{204:{description:'Fuente archivada'},...errors}}},
 '/integrations/events':{post:{summary:'Evento de fuente activa propia; admin. external_id hace idempotente el contenido',requestBody:body(ref('IntegrationEventInput')),responses:response(201)}},
 '/integrations/events/pending':{get:{summary:'Hasta cien eventos pendientes; admin/analyst',responses:response(200,{type:'array',items:{type:'object'}})}},
 '/integrations/events/{id}/complete':{parameters:[id],post:{summary:'pending → processed; admin/analyst; repetición segura',responses:response()}},
 '/assets/layers/horizontal-property/catalog':{get:{summary:'Tipos de entidades de la capa PH; sesión y organización vigentes',responses:response()}},
 '/assets/layers/horizontal-property/geojson':{get:{summary:'Hasta 500 geometrías propias de PH; indica total y truncamiento; sin coordenadas heredadas',responses:response()}},
 '/assets/layers/horizontal-property':{get:{summary:'Entidades activas de PH; raíces por defecto',parameters:[{name:'parent_id',in:'query',schema:{type:'string'},description:'Identificador del contenedor o null para raíces'},{name:'root_id',in:'query',schema:{type:'integer',minimum:1},description:'Todos los elementos de una copropiedad; prevalece sobre parent_id'},{name:'offset',in:'query',schema:{type:'integer',minimum:0,maximum:10000}},{name:'limit',in:'query',schema:{type:'integer',minimum:1,maximum:500}}],responses:response()},post:{summary:'Registrar entidad PH como activo canónico; admin/analyst',parameters:[{name:'Idempotency-Key',in:'header',required:true,schema:{type:'string',pattern:'^[A-Za-z0-9_-]{16,128}$'}}],requestBody:body(ref('HorizontalPropertyInput')),responses:{...response(201),200:{description:'Repetición de la misma creación'}}}},
 '/assets/layers/horizontal-property/{id}':{parameters:[id],get:{summary:'Entidad PH propia, ancestros, referencia espacial explícita y suma declarada de coeficientes',responses:response()},patch:{summary:'Editar con revisión; tipo y jerarquía inmutables; admin/analyst',requestBody:body(ref('HorizontalPropertyChange')),responses:response()}},
 '/assets/layers/horizontal-property/{id}/archive':{parameters:[id],post:{summary:'Archivar hoja conservando evidencia; admin; rechaza hijos activos',requestBody:body({type:'object',additionalProperties:false,required:['revision'],properties:{revision:{type:'integer',minimum:1}}}),responses:response()}},
},components:{...bco.components,schemas:{...bco.components.schemas,
 HorizontalPropertyInput:{type:'object',additionalProperties:false,required:['name','kind','source_name'],properties:{name:{type:'string',minLength:1,maxLength:200},kind:{enum:Object.keys(ph.KINDS)},parent_id:{type:['integer','null'],minimum:1},geometry:{type:['object','null'],description:'GeoJSON propio validado; no se inventa ni se copia desde un ancestro'},crs:{const:'EPSG:4326'},source_name:{type:'string',minLength:1,maxLength:300},coefficient_pct:{type:['string','number','null'],description:'Solo unidad privada; 0 a 100%, máximo cuatro decimales; verificación aritmética, no jurídica'}}},
 HorizontalPropertyChange:{type:'object',additionalProperties:false,required:['revision'],properties:{revision:{type:'integer',minimum:1},name:{type:'string',minLength:1,maxLength:200},geometry:{type:['object','null']},crs:{const:'EPSG:4326'},source_name:{type:'string',minLength:1,maxLength:300},coefficient_pct:{type:['string','number','null']}}},
 IntegrationSourceInput:{type:'object',additionalProperties:false,required:['name','type'],properties:{name:{type:'string',minLength:1,maxLength:200},type:{type:'string',minLength:1,maxLength:100},config:{type:'object',description:'Máximo 32 KB; metadatos públicos. Credenciales en entorno servidor; URL HTTPS sin consulta, credenciales ni fragmento.'}}},
 IntegrationSourceChange:{type:'object',additionalProperties:false,required:['revision'],properties:{revision:{type:'integer',minimum:0},enabled:{type:'boolean'},type:{type:'string',minLength:1,maxLength:100},config:{type:'object'}}},
 IntegrationSourceRead:{type:'object',properties:{source_id:{type:'integer'},organization_id:{type:'integer'},name:{type:'string'},type:{type:'string'},enabled:{type:'boolean'},archived:{type:'boolean'},revision:{type:'integer'},configuration_present:{type:'boolean'}}},
 IntegrationEventInput:{type:'object',additionalProperties:false,required:['source_id'],properties:{source_id:{type:'integer',minimum:1},external_id:{type:'string',minLength:1,maxLength:200},payload:{type:'object',description:'Máximo 200 KB; sin operadores MongoDB o claves de prototipo. No se copia en auditoría.'}}},
}}};
Object.assign(module.exports.paths, require('./unifiedOperationsOpenApi').paths);
Object.assign(module.exports.paths, require('./propertySpatialOpenApi').paths);
Object.assign(module.exports.paths, require('./economicOpenApi').paths);
Object.assign(module.exports.paths, require('./normativeOpenApi').paths);
Object.assign(module.exports.paths, require('./communityOpenApi').paths);
const identity=require('./identityOpenApi');
Object.assign(module.exports.paths,identity.paths);
Object.assign(module.exports.components.schemas,identity.schemas);
const dorsey=require('./dorseyOpenApi');
Object.assign(module.exports.paths,dorsey.paths);
Object.assign(module.exports.components.schemas,dorsey.schemas);
module.exports.components.schemas.Error={type:'object',required:['error'],properties:{error:{type:'string'},code:{type:'string'},request_id:{type:['string','null']}}};
module.exports.info={...module.exports.info,title:'BACKSTAGE Core API',version:'1.1.0',description:'Contratos consolidados de identidad y capacidades existentes. Los endpoints heredados aún no inventariados en OpenAPI se identifican en la auditoría; este documento no certifica producción.'};
