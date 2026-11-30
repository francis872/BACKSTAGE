# DORSEY en la plataforma existente

Trabajo iniciado el 15 de noviembre y revisado el 29 de noviembre de 2026. Rama local `feature/dorsey-20261115`, base `e7f06ae`. El trabajo anterior de validación quedó conservado en `bbea7f9`, rama `stabilization/demo-1-20261109`; no se fusiona ni se despliega. El checkout original y sus modificaciones permanecen separados.

DORSEY compone herramientas; no crea otra identidad, base de datos, motor geográfico ni aplicación por profesión. Sus decisiones se calculan en el servidor mediante el [motor matemático ejecutable](MATHEMATICS.md). No depende de IA generativa ni de VELA.

```mermaid
flowchart LR
  N[Navegación intencional] --> API[Core /dorsey]
  API --> I[Identity y sesión vigentes]
  I --> P[Política: contexto, recurso, concesión y denegación]
  P --> C[Catálogo y compositor puro]
  C --> M[Manifiesto validado y hash]
  M --> UI[Registro de componentes existentes]
  API --> W[Estado cifrado y CAS]
  W --> H[Hebra y auditoría nativa]
  P --> R[Proyecto canónico / analysis_runs]
  UI --> E[Explorador Territorial existente]
```

## Autoridad y contexto

La misma identidad tiene contextos personales, organizacionales y de proyecto. El perfil contiene declaraciones; las credenciales profesionales permanecen no verificadas cuando no existe una fuente autorizada. El evaluador ejecuta `A = S ∧ C ∧ G ∧ Q ∧ ¬D` con denegación predeterminada. Sesión, membresía, concesiones, vigencia y versiones se consultan en almacenamiento; ni el manifiesto ni un rol enviado por el cliente sustituyen esa autoridad.

Un grant de proyecto permite únicamente sus operaciones explícitas sobre el proyecto canónico. No crea membresías ni abre colecciones de la organización. La lectura y el cambio de nombre se sirven desde `/dorsey/projects/:id`; el cambio usa CAS y la misma fila `analysis_runs`. Las listas, enlaces nativos y referencias del Feed respetan denegaciones de proyecto. Firmas profesionales, contratación y comparaciones externas sin vínculo canónico permanecen indisponibles.

Las mutaciones DORSEY y los recorridos heredados de proyectos, comparaciones y recomendaciones cubiertos por esta integración hacen comprobaciones dentro de su transacción y tocan barreras de acceso compartidas con la revocación. La revisión de autorización cambia por concesiones/revocaciones; guardar un borrador propio no cambia artificialmente esa revisión. Los endpoints integrados vuelven a autorizar cada operación. El cliente cancela el ámbito anterior y retira datos al recibir invalidación/denegación. La información ya descargada no puede borrarse retroactivamente del dispositivo. Esta revisión no constituye una auditoría exhaustiva de todos los servicios de la plataforma.

## Ciclo y persistencia

`AUSENTE → PREPARADO → ACTIVO → SUSPENDIDO → RECUPERADO` son estados distintos; las revisiones incompatibles requieren reevaluación y se consideran `INVALIDADO`. La preparación devuelve un plan sin escrituras y la precarga utiliza código estático permitido. La activación es otro comando, originado por navegación intencional. Ninguno crea proyectos, publica, invita o contrata implícitamente.

La colección `dorsey_worlds` conserva manifiesto, especificación y estado con sobres Hebra AES-256-GCM. El AAD enlaza identidad, contexto, mundo, revisión, estado y vencimiento. Conserva filtros, selección, cámara y borradores permitidos; tiene retención de 30 días desde el último guardado. El índice TTL retira únicamente estado de interfaz, nunca proyectos/documentos/historial. La comprobación lógica de vencimiento no espera al recolector TTL.

`dorsey_preferences` conserva perfiles declarados y preferencias cifrados por usuario, con revisión y CAS. `dorsey_grants` guarda concesiones específicas y sus versiones. Se reutilizan `operational_events` para Feed personal cifrado y `soi_audit_events`/`soi_audit_heads` para la cadena de integridad. No hay fallback silencioso a memoria cuando MongoDB o las claves fallan. Los dobles Mongo pertenecen exclusivamente a las pruebas identificadas.

El frontend espera un guardado satisfactorio antes de descargar una vista con borrador. Un conflicto o fallo mantiene el borrador en memoria y muestra recuperación; las preferencias son independientes del objeto de negocio. Suspender un mundo no borra activos ni proyectos. Reanudar vuelve a consultar autorización y composición, no confía solamente en un TTL.

Los adaptadores explícitos conservan borradores del Feed, proyectos/zonas, activos generales y nombre del proyecto compartido, además de cámara y selección. Los formularios de cuenta, contraseñas, MFA y sus códigos de recuperación e invitaciones comunican únicamente un booleano de cambios pendientes; no se serializan en el estado del mundo. Herramientas sin adaptador, como una edición de Propiedad Horizontal o del GeoRepositorio nativo, un dibujo sin aplicar o un formulario inmobiliario abierto, conservan su componente montado y bloquean el abandono hasta guardar o cancelar. No se promete persistencia universal de formularios ni una integración con el futuro motor GIO. El comparador conserva su mecanismo existente aislado por usuario y organización.

El acceso a Organización desde contexto personal utiliza la capacidad Cuenta para mostrar las invitaciones nativas; no materializa administración organizacional sin membresía. Los enlaces de invitación evitan restaurar un Feed anterior y preparan Cuenta sin activarla. Aceptar o rechazar conserva los contratos de Identity y requiere la acción explícita del destinatario. El token se mantiene en memoria y puede descartarse localmente sin mutar la invitación ni crear membresías.

## Carga y limitaciones

El conjunto `x` describe herramientas seleccionadas; `z` contiene las materializadas ahora. Abrir otra herramienta requiere un nuevo plan autorizado; no se montan todas las páginas ocultas. El plan limita estimaciones normalizadas de carga/precarga y complejidad visible. Esas estimaciones configurables no constituyen mediciones del sistema operativo ni un límite duro de tráfico de teselas.

Los módulos estáticos pueden compartir caché pública. Respuestas, borradores y manifiestos privados se aíslan por identidad/contexto/recurso/parámetros/versiones. La precarga no consulta datos privados de otros ámbitos ni ejecuta servicios de negocio. Las capacidades no implementadas tienen motivos explícitos; no se sustituyen por botones decorativos.

El renderer consume el manifiesto validado y sus componentes materializados; no decide permisos por profesión. Conserva los cuatro destinos nativos y los enlaces existentes. El mapa personal y el del colaborador externo utilizan los componentes del Explorador con medición y búsqueda pública autorizadas, sin APIs demo ni listas de otra organización. La consulta del proyecto compartido utiliza su registro canónico autorizado. Las vistas organizacionales reutilizan el Explorador completo y sus paneles.

La revalidación se realiza al recuperar, al volver el foco a la ventana y cada 20 segundos mientras el entorno está abierto y no hay un comando en curso. Un rechazo retira componentes y etiquetas privadas. Esto no promete notificaciones push instantáneas en el dispositivo: el servidor sí vuelve a comprobar autoridad en cada operación y rechaza nuevas operaciones tras revocar.

No se ejecutó migración, validación de estos cambios en Atlas ni despliegue. Se comprobó únicamente el plan de índices, sin aplicarlo. Las comprobaciones de Atlas de la tarea anterior tienen fecha y no acreditan DORSEY. La aceptación humana previa se limita al recorrido de la demo anterior. Pruebas locales, revisión visual y estados finales se documentan en [REPORT.md](REPORT.md).
