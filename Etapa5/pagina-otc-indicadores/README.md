# OTC Indicadores

Demo web (HTML, CSS y JavaScript puros, sin build) de OT Consulting HR Management con datos reales al corte del 17-nov-2026. Reproduce la estructura del ERP actual (menú, módulos, tablas y botones) y le suma indicadores con meta y semáforo, cuatro herramientas nuevas y un asistente de consulta. El botón de arriba cambia entre **Hoy: ERP actual** y **Con la propuesta**.

Hecho para la clase de Business Intelligence y Analítica de Datos (Tec de Monterrey). Autor: Diego Perez.

## Qué incluye
Todo está escrito en lenguaje sencillo y **sin gráficas**: números grandes, frases y tarjetas. La idea de fondo: **el dinero vive en el CRM y el ERP sabe cuánto cuesta la gente**; juntos dicen si hay trabajo para la banca y si deja margen.

- **Resumen**: una frase con lo que importa hoy (gente en proyecto, banca y su costo), lo que llega del CRM, lo urgente, a dónde se va la nómina y cómo va cada departamento.
- **Conclusiones**: la conclusión general, cómo se llegó a ella, la respuesta a las 11 preguntas del reto (P1 a P11) con qué hacer, el plan de acción (30 días, 60 a 90 días, más adelante) y los límites de los datos.
- **Por departamento**: elige un departamento y ve cuántas personas hay, quién está libre (con sus habilidades fuertes), en qué proyectos trabaja y sus equipos.
- **Indicadores**: tarjetas por tema con una frase que explica qué mide y qué hacer; la fórmula queda escondida. Incluye 4 indicadores que salen del CRM.
- **Colaboradores, Matriz de habilidades, Asignaciones, Habilidades, Roles, Clientes y Activos**: los módulos del ERP con la mejora de la propuesta y una tarjeta **Qué cambió**. Roles muestra costo por hora y uso del rol; la matriz resalta las habilidades en riesgo.
- **Costo por hora** (`features.js`): elige un proyecto, arma el equipo y lee cuánto te cuesta por hora y qué margen deja.
- **Asistente de staffing**: tres pasos para cubrir un proyecto sin gente con personas de la banca, explicando por qué.
- **Pronóstico de banca**: cuántas personas quedan libres en 30, 60 y 90 días.
- **Quién trabaja dónde** (`network.js`): tarjetas por cliente con sus proyectos y personas, habilidades en riesgo y banca agrupada.
- **Cargar archivos** (`files.js`): Excel, CSV, JSON y PDF, varios a la vez y con arrastrar y soltar. Detecta qué tabla es, revisa columnas, calidad, repetidos y datos sensibles, la compara con el ERP, descarga un CSV limpio y, si son oportunidades, las usa como pipeline del CRM. En PDF extrae el texto, busca palabras, montos y fechas y avisa si trae datos personales. SheetJS y pdf.js se descargan de cdnjs solo al subir un Excel o un PDF; los archivos nunca salen del navegador.
- **Integración CRM** (`crm.js`, `api/crm.js`): explica por qué conectar el CRM y qué datos se actualizan solos, cómo se conecta paso a paso, el pipeline, **Del CRM al ERP** (borrador de proyecto con lo que se llena solo), el Pipeline con dos secciones, **IA** y **Comercios**, **¿Hay gente?** (una cuenta simple de lo vendido contra la gente libre, por perfil), mapeo y calidad, y bitácora, y un botón para **simular una sincronización** y ver cómo cambian Resumen, Clientes e Indicadores. Trae un **CRM de muestra** (datos de ejemplo) que se sincroniza de verdad por API, sin configurar nada, y muestra qué cambió. Conector serverless de solo lectura para HubSpot, Pipedrive, Salesforce o REST. Los datos de ejemplo están marcados como ficticios.
- **Clientes** (`clientes.js`): cada cliente con su salud, personas, costo y proyectos **junto a sus oportunidades del CRM**, qué viene a futuro y los prospectos que aún no son clientes del ERP.
- **Pulido** (`polish.js`): una frase de resumen en cada módulo largo, tablas con paginación (25 filas y "mostrar más"), una guía "¿Por dónde empiezo?" en el Resumen, glosario e impresión a PDF en Conclusiones.
- **Historial mensual** (`historial.js`, `alerts-core.js`): guarda "cortes" (fotos de las cifras clave, solo números) y cuenta en una frase qué mejoró, qué empeoró y qué sigue igual, con tarjetas de cambios y una tabla mes a mes. Parte del corte real del 17-nov-2026, permite ver meses de ejemplo (ficticios), descargar CSV y una copia `.json` y volver a cargarla. Se guarda en el navegador.
- **Alertas por correo** (`alertas.js`, `api/alertas.js`, `alerts-core.js`): vista previa del resumen semanal, apartado para **anotar a quién le llega** (nombre, correo, rol, si recibe todo o solo lo urgente y si es cada lunes o el primer lunes del mes), y envío **sin crear cuentas ni llaves**: **Abrir en mi correo** (borrador listo), **Descargar el correo (.eml)** (se abre como borrador en Outlook, Apple Mail o Thunderbird), **Copiar** (con formato o como texto para WhatsApp) y un **recordatorio semanal (.ics o Google Calendar)** cada lunes a las 8:00. Opcional: envío automático con Resend (pasos y botones para revisar la configuración, mandar una prueba o enviar ahora; Vercel lo ejecuta cada lunes). Los correos se guardan solo en el navegador.
- **Asistente del ERP** (botón rojo, `chat.js`, `chat2.js`, `chat3.js`): responde preguntas sobre los datos, en el navegador y sin servidor. `chat3.js` lo pone al día con CRM (cifras en vivo, cómo conectarlo por API/JSON), Conclusiones (P1 a P11, plan de acción, límites), Alertas, Historial, Cargar archivos, costo por hora, glosario de BI, novedades y mapa de módulos.

## Datos y privacidad
`data.js` y `data2.js` contienen datos ya acondicionados (respaldo sin credenciales): sin sueldos individuales, contactos, CURP, NSS, RFC ni contraseñas. El costo por persona que usa la calculadora es el promedio de su puesto redondeado a $500. La tarifa de venta ($520) y las horas (160) de la calculadora son supuestos editables, porque el ERP no guarda la tarifa.

## Ver en local
Abre `index.html` en el navegador, o corre `npx serve .`.

## Publicar en Vercel
1. En vercel.com entra con GitHub y pulsa **Add New… → Project**.
2. Importa `otc-indicadores` (funciona con repositorio privado).
3. Framework Preset: **Other**; deja Build Command y Output Directory vacíos. Pulsa **Deploy**.

## El asistente («Pregúntale al ERP»)
**Funciona solo**: sin servidor, sin llaves y sin internet. Entiende preguntas escritas a la brava (con faltas de ortografía), contesta con los datos reales del ERP y trae una base de conocimiento (`kb.js`, unos 100 temas) con la clase de Business Intelligence, el negocio y cómo usar cada módulo.

Qué sabe contestar sin ningún servicio extra:
- **Datos del ERP**: personas, proyectos, clientes, banca, utilización, habilidades, equipos, departamentos, puestos, antigüedad, indicadores, pronóstico y costos agregados.
- **CRM**: tratos por etapa, cierre, monto, y por línea (**IA** y **Comercios**); «¿hay gente para IA?».
- **Clase de BI**: dato vs. analítica, historia del BI, ETL/OLAP/Data Warehouse, los 4 escenarios de Gartner y cómo aplican a una consultoría.
- **El sitio**: alertas por correo y WhatsApp, conectar el CRM, variables de Vercel, qué hay de nuevo.
- Entiende seguimientos («¿y en banca?», «¿y su equipo?») y no responde sueldos individuales, contactos ni documentos personales.

### Modo Gemini (opcional)
Un botón **Gemini** en el encabezado del chat manda cada pregunta a Gemini (Google), que razona con la base de conocimiento y un resumen de los datos del ERP (más lo que haya en el Pipeline), y contesta escribiendo en vivo. Sirve para análisis abiertos, comparaciones, planes, guiones o correos. Si algo falla, el asistente local contesta.

Para activarlo, en Vercel (Settings → Environment Variables) agrega y vuelve a desplegar:

| Variable | Para qué |
|---|---|
| `GEMINI_API_KEY` | tu llave de Google AI Studio (aistudio.google.com/apikey). También sirve `GOOGLE_API_KEY`. Sin ella el modo queda apagado. |
| `ASSISTANT_ACCESS_KEY` | clave larga al azar que se escribe una vez en el chat (se queda solo en esa pestaña). Sin clave **nadie** puede gastar tu cuenta. Si no la defines se usa `ALERT_ACCESS_KEY`. |
| `ASSISTANT_MODEL` | opcional; un modelo de Gemini fijo (por ejemplo `gemini-2.5-flash`). Si no lo pones, el sitio prueba `gemini-3.8-flash`, luego `gemini-3-flash-preview` y luego `gemini-2.5-flash`, y se queda con el primero que exista en tu cuenta. |
| `ASSISTANT_EFFORT` | opcional: `low`, `medium`, `high` (por defecto), `xhigh` o `max`. Más alto razona más y gasta más. |
| `ASSISTANT_MAX_TOKENS` | opcional; tope por respuesta (1000–32000, por defecto 16000) |
| `ASSISTANT_PROVIDER` | opcional; `gemini` (por defecto) o `claude` para que el mismo botón use Claude (entonces se necesita `ANTHROPIC_API_KEY`). |

Qué hay que saber:
- **Costo**: los modelos Flash tienen un nivel gratis con límites; los Pro se cobran. Cada respuesta muestra cuántos tokens usó y cuántos leyó de caché. Con una llave de pago, Google cobra por token.
- **Qué sale hacia Google**: lo mismo que ya muestra el tablero (personas activas con puesto, departamento, situación, antigüedad y habilidades; proyectos, asignaciones, clientes, equipos y los tratos del Pipeline que estés viendo). **No sale** ningún sueldo individual, correo, teléfono ni documento personal, ni ninguna llave. Ojo: en el nivel gratis Google puede usar lo que se envía para mejorar sus productos; con datos reales conviene una llave de pago.
- **Protecciones**: clave de acceso obligatoria, 30 preguntas cada 10 minutos por persona, pregunta de máximo 800 caracteres, 8 mensajes de historial, tiempo límite de 55 segundos. La llave de Gemini vive solo en Vercel, nunca en el navegador ni en el repositorio.
- **Solo lectura**: Gemini no puede cambiar nada en el ERP ni en el CRM, ni mandar correos. Y puede equivocarse: las cifras importantes se confirman en el módulo correspondiente.
- **Los nombres de modelo cambian**: si Google retira uno y el botón avisa que el modelo no existe, pon el vigente en `ASSISTANT_MODEL`.
- Para probarlo en tu computadora: `npm install` y luego `GEMINI_API_KEY=… ASSISTANT_ACCESS_KEY=… node pruebas/servidor-local.js`.

## CRM de muestra: ver todo funcionando sin tener un CRM
Mientras no haya un CRM real conectado, el proyecto trae uno **de ejemplo** (datos ficticios, solo lectura). No es un CRM: no guarda nada, no se edita y no tiene usuarios; solo responde por API como lo haría uno de verdad (lista en `data.items`, página siguiente en `meta.next`, cuenta anidada, etapas en inglés).

- **Cómo usarlo:** en **Integración CRM → Conexión** elige **CRM de muestra** y pulsa **Probar conexión**, **Ver los campos que trae** y **Sincronizar**. No pide variables, token ni clave. La página muestra qué oportunidades llegaron, cuáles cambiaron y cómo se movieron los números del ERP; Resumen, Clientes, Indicadores, Alertas y el Asistente usan esos datos, marcados como ejemplo.
- **Qué prueba:** el mismo conector (`api/_crm.js`) que usará el CRM real: lee la lista, entiende los campos sin mapa, pide las 3 páginas, normaliza etapas y calcula los cambios. Solo cambia de dónde vienen los datos.
- **Cómo pasar al CRM real:** define `CRM_BASE_URL`, `CRM_PATH`, `CRM_TOKEN` y `CRM_ACCESS_KEY` en Vercel (ver abajo). La pantalla y el resto del tablero no cambian.
- **Dónde está:** `api/_demo-crm.js` (los datos y la lógica), `api/demo-crm.js` (ruta pública `/api/demo-crm?page=1&per_page=4`, solo lectura) y la opción `?demo=1` de `/api/crm`, que ignora por completo el CRM real y sus llaves.
- **Por HTTP real:** con `CRM_PROVIDER=rest`, `CRM_BASE_URL=<tu sitio>`, `CRM_PATH=/api/demo-crm`, `CRM_AUTH=none`, `CRM_ARRAY_PATH=data.items` y `CRM_NEXT_PATH=meta.next` el conector consulta esa ruta como a cualquier API (si el proyecto tiene protección de despliegues, hay que agregar el bypass en `CRM_HEADERS`).
- **Alertas:** con `CRM_PROVIDER=demo` en Vercel (y `CRM_ACCESS_KEY` si quieres usar `/api/crm`), el correo semanal suma la línea de ventas marcada como **datos de ejemplo**.
- **En tu computadora:** `node pruebas/servidor-local.js` sirve la página y las tres funciones en `http://localhost:8780`, sin instalar nada.

## Conectar un CRM real (opcional)
En Vercel → Settings → Environment Variables define `CRM_PROVIDER` (hubspot, pipedrive, salesforce o rest), `CRM_TOKEN` y `CRM_ACCESS_KEY` (clave que escribes en el módulo para poder leer; sin ella la función no entrega datos). Salesforce y REST también usan `CRM_BASE_URL`; REST además `CRM_PATH` y `CRM_FIELD_MAP`. Vuelve a desplegar y en **Integración CRM → Conexión** pulsa Probar conexión y luego Sincronizar; Clientes, Resumen, Indicadores y Conclusiones se actualizan solos. La función es de solo lectura y aún no se ha probado contra un CRM real: empieza con una cuenta de pruebas. Nunca pongas el token en el repositorio.

### CRM propio o cualquier API que devuelva JSON (por ejemplo, uno en Vercel)
Con `CRM_PROVIDER=rest` el tablero lee cualquier API de solo lectura que responda JSON. Hace falta `CRM_BASE_URL` (https), `CRM_PATH`, `CRM_TOKEN` y `CRM_ACCESS_KEY`. Si el CRM ya devuelve un arreglo con `cliente`, `nombre`, `etapa`, `monto`, `probabilidad` y `cierre` (o sus nombres en inglés), no hace falta mapa. Opcionales: `CRM_AUTH` (`bearer`, `header`, `basic`, `query` o `none`), `CRM_AUTH_HEADER`, `CRM_AUTH_QUERY`, `CRM_USER`, `CRM_HEADERS`, `CRM_METHOD`/`CRM_BODY` (consulta por POST), `CRM_ARRAY_PATH` (dónde está la lista, p. ej. `data.items`), `CRM_NEXT_PATH` o `CRM_PAGE_PARAM`/`CRM_PAGE_MAX` (paginación) y `CRM_FIELD_MAP` (qué campo del CRM es cada dato). En **Integración CRM → API / JSON** hay una guía paso a paso y el botón **Ver los campos que trae** muestra qué nombres de campo tiene tu CRM y cuáles ya reconoce el tablero. Todo el código está documentado en `api/_crm.js` (lo usan `api/crm.js` y `api/alertas.js`) y `variables-vercel.example` lista todas las variables. Medidas de seguridad: solo lectura, token solo en variables de entorno, HTTPS obligatorio (salvo localhost), sin seguir redirecciones, la siguiente página debe ser del mismo servidor y la función exige la clave de acceso.

## Alertas semanales por correo
### Sin cuentas (funciona hoy)
No hace falta Resend ni ninguna variable. En **Alertas por correo** anotas a quién le llega (se queda solo en tu navegador) y usas:
- **Abrir en mi correo**: abre tu programa de correo con el resumen ya escrito (si hay varias personas van en copia oculta; quienes reciben solo lo urgente tienen su propio borrador). Revisas y envías.
- **Descargar el correo (.eml)**: el correo completo con formato; se abre como borrador listo para enviar.
- **Abrir en WhatsApp**: enlace oficial `wa.me`; abre WhatsApp (celular, escritorio o web) con el mensaje ya escrito y tú escoges el chat o el grupo. No usa cuentas ni llaves.
- **Copiar para pegar en un correo** o **Copiar como texto**.
- **Recordatorio cada lunes a las 8:00**: archivo `.ics` (Calendario de Apple, Outlook, Google Calendar) o enlace a Google Calendar. Sin un servidor no hay forma de que el correo salga solo, así que el calendario avisa y tú das el último clic.
Todo se arma en el navegador con los datos del tablero; nada se sube a ningún servidor.

### Envío automático opcional (con Resend)
`api/alertas.js` arma el resumen con los mismos datos del tablero (`data.js`, `data2.js` y `alerts-core.js`) y, si el CRM está configurado, suma una línea de ventas. `vercel.json` lo programa cada lunes a las 14:00 UTC (8:00 en Ciudad de México). Variables en Vercel (solo ahí, nunca en el repositorio ni en el chat):

| Variable | Para qué |
|---|---|
| `RESEND_API_KEY` | llave de Resend (resend.com) |
| `ALERT_EMAIL_FROM` | remitente, p. ej. `OT Consulting <alertas@tudominio.com>`; sin dominio verificado, Resend solo entrega al dueño de la cuenta |
| `ALERT_RECIPIENTS` | JSON con la lista; lo genera el módulo **Alertas por correo** (o usa `ALERT_EMAIL_TO` con correos separados por coma) |
| `CRON_SECRET` | secreto largo; Vercel lo manda solo al ejecutar el envío semanal |
| `ALERT_ACCESS_KEY` | clave de los botones del módulo (revisar, vista previa, prueba, enviar ahora) |
| `ALERT_BASE_URL` | opcional, enlaces del correo |

Después de definirlas, vuelve a desplegar, abre **Alertas por correo**, escribe `ALERT_ACCESS_KEY`, revisa la configuración y manda una prueba (llega solo a la primera persona de la lista). Los datos siguen siendo los del respaldo del 17-nov-2026 hasta que el ERP y el CRM se conecten, así que el correo repetirá las mismas cifras. En el plan gratis de Vercel el envío programado puede variar hasta una hora.

## Pruebas
`npm test` corre las dos baterías (necesita `npm install` una vez). La del asistente (`node pruebas/asistente.test.js`, Node 20 o más nuevo) revisa la base de conocimiento, el resumen que recibe el modelo (sin sueldos ni correos) y la función del modo Gemini (y la opción Claude) con un Google y un Anthropic de mentiras: clave de acceso, tope de preguntas, streaming, historial, errores y que nunca se filtre una llave. No gasta tokens.

`node pruebas/conector-crm.test.js` (Node 18 o más nuevo) corre 47 pruebas contra un servidor falso en tu computadora y un Resend simulado: autenticación (bearer, header, basic, query, none), listas anidadas, paginación, POST, mapa de campos, mensajes de error, protecciones (HTTPS, redirecciones, otro servidor), la clave de acceso de `/api/crm`, el CRM de muestra (sus 3 páginas por HTTP real, `?demo=1` sin llaves y sin tocar el CRM configurado) y el envío de `/api/alertas`. No usa ningún CRM real ni manda correos. Cuando exista un CRM real, la prueba de verdad es **Probar conexión** y **Ver los campos que trae** en Integración CRM.
