# Atlas: verificación de cierre de Fase 2

Comprobación nueva del 3 de noviembre de 2026. Referencia local `96a2659`; no se conectó este incremento a producción ni se desplegó. [Resultado técnico redactado](evidence/atlas-preflight.json).

## Destino y bloqueo comprobados

Se inspeccionó por lectura únicamente `backstage-staging-api`, proyecto `prj_b8QR9h6618xv5xhAdAWLGheZhJsO`, y las variables cuyo único destino es Preview. Se confirmó la protección del proyecto con el contrato existente `validateProtectedProject`. No se consultaron valores de producción.

La lectura específica de `MONGODB_URI` devuelve `type: sensitive`, `decrypted: false` y omite `value`. El secreto no se puede recuperar mediante esa sesión para iniciar una prueba local. No se cambió a un tipo legible ni se extrajeron conexiones de paquetes de despliegues históricos. El intento de lectura administrativa `projects.getGroup` con el perfil `backstage-preview` terminó con código 1 y diagnóstico de sesión expirada. No hay evidencia de un rechazo por permisos del proyecto; no corresponde pedir ampliar roles por este resultado.

El contrato de staging existente exige `BACKSTAGE_RUNTIME_ENV=staging`, usuario `backstage_staging_app`, base `backstage_staging_20261027`, host autorizado y huella distinta de producción; rechaza opciones que desactiven TLS o la validación del certificado. **Esta ejecución no logró leer la conexión y por tanto no certifica que el valor actual cumpla ese contrato.** No se abrió un cliente MongoDB, no se leyeron documentos, no se crearon identidades de prueba y no hubo limpieza pendiente.

## Matriz de pruebas reales

| Verificación solicitada | Estado | Evidencia actual |
| --- | --- | --- |
| Registro y autenticación | BLOQUEADO | No se inició una sesión contra Atlas con el código de esta rama. |
| Cuentas y sesiones persistentes | BLOQUEADO | Sin conexión mínima de staging disponible para la ejecución local. |
| Crear y recuperar organizaciones | BLOQUEADO | No se realizaron escrituras reales. |
| Invitaciones, aceptación y rechazo | BLOQUEADO | La prueba aislada de Core no sustituye este recorrido en Atlas. |
| Membresías y cambio de organización | BLOQUEADO | No se comprobaron desde una segunda conexión ni tras reiniciar. |
| Roles y permisos efectivos | BLOQUEADO | No se pudo ejecutar `connectionStatus` en esta ocasión. |
| Aislamiento entre organizaciones | BLOQUEADO | No se certifica a partir de fixtures o de una versión anterior publicada. |
| Crear y recuperar proyectos | BLOQUEADO | No se guardaron documentos reales con esta rama. |
| Recuperación tras reiniciar servicios | BLOQUEADO | Falta el recorrido con procesos independientes y Atlas. |
| Protección de información privada | BLOQUEADO | Las regresiones aisladas verifican el contrato; no certifican el almacenamiento actual. |
| Cifrado en tránsito | BLOQUEADO | Configuración defensiva revisada en código; sin handshake autenticado nuevo. |
| Cifrado en reposo administrado y claves Hebra | BLOQUEADO | Sin inspección administrativa actual ni verificación de documentos cifrados en el destino. |

Las evidencias históricas de `1f84b78` y de octubre se conservan como antecedentes. No validan `a1aca2c`, `96a2659` ni sus correcciones de cierre.

## Operación exacta para desbloquear

1. Renovar el perfil administrativo `backstage-preview` con la cuenta autorizada y sus permisos existentes. Para revisar destino y controles se necesitan lecturas de `projects.getGroup`, descripción de `Cluster0`, `databaseUsers.getDatabaseUser` de `backstage_staging_app` y `accessLists.list`, exclusivamente en `BACKSTAGE-STAGING` (`6ae0e2120349e62a8663053c`). No hace falta modificar roles o red para esa inspección.
2. Facilitar al proceso de validación una conexión **exclusiva de staging** mediante un almacén seguro o ejecutar el verificador en un entorno autorizado donde ya exista el secreto. Conservar la variable Vercel como sensible; no compartir contraseñas por chat ni hacerla legible para extraerla. El usuario de datos debe tener únicamente `readWrite` sobre `backstage_staging_20261027`, limitado al clúster autorizado. El acceso administrativo de Atlas no sustituye esa conexión.
3. Antes de escribir, validar identidad, huella, base, TLS, permisos efectivos y acceso de red ya permitido. Si la red impide la conexión, detener esa operación y documentarla; esta entrega no autoriza una nueva apertura de red ni un despliegue de diagnóstico.
4. Ejecutar los diez recorridos con cuentas `example.invalid` y marcas únicas de ejecución, segunda conexión y reinicio real del servicio. Comprobar el cifrado con evidencia inspeccionable. Retirar exclusivamente esos registros tras verificar su propiedad y confirmar cero restos; conservar las secuencias compartidas.

**Resultado: BLOQUEADO.** La inspección por lectura se realizó; la persistencia, el aislamiento y el cifrado real siguen sin aprobación. No se simula un resultado exitoso ni se bloquean por ello las correcciones locales independientes.
