/* Base de conocimiento del asistente (la misma para el navegador y para el servidor).
   - En el navegador la usa chat4.js para contestar sin servidor ni llaves (buscador por palabras, tolera faltas de ortografía).
   - En el servidor la usa api/asistente.js como contexto del «modo IA» con Gemini (si activas GEMINI_API_KEY) o Claude (ASSISTANT_PROVIDER=claude).
   Formato de cada entrada: id, categoría, título, palabras con las que la gente lo pregunta, respuesta, preguntas relacionadas.
   En las respuestas: párrafos separados por una línea vacía, «- » para viñetas y **negritas**. Nada de datos personales ni correos.
   Las cifras que cambian con los datos (banca, utilización, ventas…) NO van aquí: las calcula el asistente en vivo. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.OTC_KB = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const KB = [];
  const E = (id, c, t, k, a, r) => KB.push({ id, c, t, k: k.split('|').map(s => s.trim()).filter(Boolean), a: a.trim(), r: r ? r.split('|').map(s => s.trim()) : [] });

  /* =========================================================================================
     CLASE DE BUSINESS INTELLIGENCE Y ANALÍTICA DE DATOS (apuntes de la clase)
     ========================================================================================= */
  E('bi-dato', 'Clase de BI', 'Datos (data)', 'dato|datos|data|que es un dato|que son los datos|hechos puros|materia prima|registro individual',
    `Los **datos** son la materia prima de la información: hechos puros, cifras, símbolos o registros sueltos, **sin procesar y sin contexto**.

Por sí solos no dicen nada. Son pasivos y descriptivos, pero son la base de cualquier análisis.

Ejemplos: el número 150 aislado; una hora (14:32:05); una compra de $45.00 en la Tienda X; un sensor que marca 22 °C.`,
    'que es la analitica|diferencia entre datos y analitica|que es la informacion');
  E('bi-analitica', 'Clase de BI', 'Analítica (analytics)', 'analitica|analytics|analisis de datos|que es la analitica|que es analytics|proceso de transformacion e interpretacion',
    `La **analítica** es el proceso lógico, matemático y técnico para **examinar e interpretar** los datos brutos y convertirlos en información útil (insights).

Sirve para encontrar patrones, predecir tendencias y resolver problemas. A diferencia de los datos, es **activa, interpretativa y orientada a la acción**.

Ejemplos: descubrir que las ventas cayeron 15% por los precios de la competencia (diagnóstico); segmentar clientes para predecir quién se va (predictivo); calcular la ruta de entrega que ahorra más combustible (prescriptivo).`,
    'tipos de analitica|diferencia entre datos y analitica|que es BI');
  E('bi-dato-vs-analitica', 'Clase de BI', 'Diferencia entre datos y analítica', 'diferencia entre datos y analitica|datos vs analitica|datos contra analitica|datos y analitica|dato o analitica|datos analitica diferencia|en que se diferencian los datos y la analitica',
    `**Datos** = la materia prima. **Analítica** = el proceso que la transforma en algo útil.

- **Datos:** hechos sin procesar, sin contexto, pasivos. Ej.: «150».
- **Analítica:** examina esos hechos, encuentra patrones y recomienda qué hacer, es activa. Ej.: «las ventas cayeron 15% por los precios de la competencia».

Sin datos no hay qué analizar; sin analítica los datos solo ocupan espacio.`,
    'que es un dato|que es la analitica|tipos de analitica');
  E('bi-info', 'Clase de BI', 'Dato, información y conocimiento', 'informacion|dato e informacion|diferencia entre dato e informacion|dato informacion conocimiento|insight|insights|piramide dikw|sabiduria',
    `Una forma sencilla de verlo:

- **Dato:** un hecho suelto («150»).
- **Información:** el dato con contexto («150 clientes nuevos en octubre»).
- **Conocimiento / insight:** lo que entiendes al analizarlo («octubre fue 20% mejor que septiembre por la campaña»).
- **Decisión:** lo que haces con eso («repetimos la campaña»).

La analítica es lo que lleva de un escalón al siguiente.`,
    'que es un dato|que es la analitica|que es BI');
  E('bi-tipos-analitica', 'Clase de BI', 'Tipos de analítica', 'tipos de analitica|clases de analitica|niveles de analitica|descriptiva diagnostica predictiva prescriptiva|cuatro tipos de analitica|4 tipos de analitica',
    `Hay cuatro tipos, de menos a más avanzado:

- **Descriptiva:** ¿qué pasó? (ventas del mes, gente en banca).
- **Diagnóstica:** ¿por qué pasó? (las ventas cayeron 15% por los precios de la competencia).
- **Predictiva:** ¿qué va a pasar? (segmentar clientes para predecir cuáles se van, el pronóstico de banca).
- **Prescriptiva:** ¿qué debo hacer? (la ruta de entrega óptima para ahorrar combustible, a quién proponer para un proyecto).

En esta página hay de los cuatro tipos: los indicadores son descriptivos, las conclusiones son diagnósticas, el Pronóstico de banca es predictivo y el Asistente de staffing es prescriptivo.`,
    'que es analitica descriptiva|que es analitica predictiva|que es analitica prescriptiva|que es analitica diagnostica');
  E('bi-descriptiva', 'Clase de BI', 'Analítica descriptiva', 'analitica descriptiva|descriptiva|que paso|reportes historicos',
    `La **analítica descriptiva** responde **¿qué pasó?** Resume datos pasados: ventas del mes, cuántas personas están en banca, cuántos proyectos hay vencidos. Es la base de los reportes y tableros, y lo más común en BI.`,
    'tipos de analitica|que es analitica diagnostica');
  E('bi-diagnostica', 'Clase de BI', 'Analítica diagnóstica', 'analitica diagnostica|diagnostica|por que paso|causas|causa raiz',
    `La **analítica diagnóstica** responde **¿por qué pasó?** Busca la causa. Ejemplo de la clase: las ventas cayeron 15% **por los precios de la competencia**. Se apoya en comparar periodos, segmentar y buscar relaciones entre cifras.`,
    'tipos de analitica|que es analitica predictiva');
  E('bi-predictiva', 'Clase de BI', 'Analítica predictiva', 'analitica predictiva|predictiva|prediccion|predecir|pronostico|que va a pasar|machine learning|aprendizaje automatico',
    `La **analítica predictiva** responde **¿qué va a pasar?** Usa datos pasados y modelos para estimar el futuro. Ejemplo de la clase: segmentar clientes para predecir cuáles van a irse (churn).

Aquí el **Pronóstico de banca** y el **pronóstico ponderado del CRM** son predictivos: estiman cuánta gente quedará libre y cuánta venta se espera cerrar.`,
    'tipos de analitica|que es analitica prescriptiva|que es el churn');
  E('bi-prescriptiva', 'Clase de BI', 'Analítica prescriptiva', 'analitica prescriptiva|prescriptiva|que debo hacer|recomendacion|optimizacion|ruta optima',
    `La **analítica prescriptiva** responde **¿qué debo hacer?** No solo predice: recomienda la mejor acción. Ejemplo de la clase: calcular la **ruta de entrega óptima** para ahorrar combustible.

Aquí lo más parecido es el **Asistente de staffing**: propone qué personas de la banca conviene poner en cada proyecto.`,
    'tipos de analitica|que es el asistente de staffing');
  E('bi-bi', 'Clase de BI', 'Business Intelligence (BI)', 'bi|b i|business intelligence|inteligencia de negocios|inteligencia de negocio|que es bi|que es business intelligence|que es la inteligencia de negocios',
    `**Business Intelligence (BI)** es el conjunto de procesos, herramientas y arquitectura que convierte los datos de la empresa en información para **tomar mejores decisiones**: se juntan datos de varias fuentes, se limpian, se guardan en un repositorio central y se muestran en reportes, cubos y tableros.

El término lo definió **Howard Dresner** en los años 80. Esta página es un ejemplo de BI aplicado a una consultoría: toma datos del ERP (y del CRM) y los muestra en indicadores, alertas y tableros.`,
    'historia del BI|componentes de la arquitectura de BI|que es un data warehouse|diferencia entre BI y analytics');
  E('bi-bi-vs-analytics', 'Clase de BI', 'Diferencia entre BI y analítica', 'diferencia entre bi y analitica|bi vs analytics|bi o analitica|bi contra analytics|business intelligence vs analytics|bi y analytics',
    `En la práctica se traslapan, pero la idea general es:

- **BI:** mira sobre todo **lo que ya pasó y lo que pasa hoy** (reportes, tableros, indicadores) con datos ordenados y gobernados.
- **Analítica (analytics):** va más lejos: **explica el porqué, predice y recomienda** (diagnóstica, predictiva, prescriptiva).

Hoy las plataformas de BI incorporan analítica avanzada e IA, por eso la línea se difumina.`,
    'que es BI|tipos de analitica|futuro de analytics');
  E('bi-historia', 'Clase de BI', 'Historia del BI (línea del tiempo)', 'historia del bi|evolucion del bi|linea del tiempo del bi|cronologia del bi|como surgio el bi|origen del bi|historia de business intelligence|evolucion cronologica|que paso en los 60|que paso en los 70|que paso en los 80|que paso en los 90|anos 60|anos 70|anos 80|anos 90|decada|decadas|etapas de la historia del bi|etapas del bi|cuando se creo el bi|cuando se creo el termino business intelligence|cuando nacio el bi',
    `La evolución del BI, década por década:

- **1960s, sistemas mainframe:** informes estáticos y procesamiento por lotes centralizado.
- **1970s, modelo relacional:** **Edgar F. Codd** introduce las bases de datos relacionales y nacen los sistemas de apoyo a la decisión (DSS).
- **1980s, nace el término BI:** **Howard Dresner** lo define; aparecen los primeros data warehouse.
- **1990s–2000s, OLAP y ETL:** cubos multidimensionales y motores ETL empresariales.
- **Hoy, cloud y BI con IA:** autoservicio, IA predictiva y análisis en la nube.`,
    'quien es Edgar Codd|quien es Howard Dresner|que es OLAP|que es ETL');
  E('bi-codd', 'Clase de BI', 'Edgar F. Codd', 'edgar codd|codd|edgar f codd|modelo relacional|bases de datos relacionales|dss|sistemas de apoyo a la decision',
    `**Edgar F. Codd** introdujo en los **años 70** el **modelo relacional**: guardar los datos en tablas relacionadas entre sí. Sobre esa idea nacen las bases de datos relacionales (las del ERP, por ejemplo) y los **DSS** (sistemas de apoyo a la decisión), antecesores del BI.`,
    'historia del BI|quien es Howard Dresner');
  E('bi-dresner', 'Clase de BI', 'Howard Dresner', 'howard dresner|dresner|quien invento el bi|quien creo el bi|quien acuno el termino bi|termino bi',
    `**Howard Dresner** definió el término **Business Intelligence** en los **años 80**, en la misma década en que aparecieron los primeros **data warehouse**.`,
    'historia del BI|que es BI|que es un data warehouse');
  E('bi-mainframe', 'Clase de BI', 'Sistemas mainframe (años 60)', 'mainframe|mainframes|sistemas mainframe|computadoras centrales|procesamiento por lotes|batch|informes estaticos',
    `Los **mainframes** (años 60) eran computadoras centrales enormes. Los informes eran **estáticos** y se generaban por **procesamiento por lotes** (batch): se juntaban datos, se corría el proceso (a veces de noche) y al día siguiente llegaba el reporte impreso. Nada de consultas al momento.`,
    'historia del BI|que es ETL');
  E('bi-olap', 'Clase de BI', 'OLAP y cubos', 'olap|cubo|cubos|cubo multidimensional|cubos multidimensionales|analisis multidimensional|dimension|dimensiones|rollup|drill down',
    `**OLAP** (procesamiento analítico en línea) organiza los datos en **cubos multidimensionales** para analizarlos rápido desde varios ángulos: por ejemplo ventas por **cliente × mes × producto**. Permite «bajar» al detalle (drill-down) o «subir» al total.

Apareció en los **90–2000** junto con los motores ETL. Es la capa de análisis que se alimenta del data warehouse.`,
    'diferencia entre OLTP y OLAP|que es un data warehouse|que es ETL');
  E('bi-oltp', 'Clase de BI', 'OLTP y fuentes de datos', 'oltp|fuentes de datos|sistema transaccional|bases transaccionales|transaccional|sistemas operativos|erp crm fuentes',
    `**OLTP** (procesamiento transaccional en línea) son los sistemas que **registran el día a día**: el **ERP**, el **CRM** y otras bases transaccionales. Generan el volumen diario de datos (cada venta, cada alta, cada pago).

Son la **fuente** de la arquitectura de BI: de ahí se extraen los datos hacia el data warehouse. Están hechos para registrar rápido, no para analizar.`,
    'diferencia entre OLTP y OLAP|componentes de la arquitectura de BI|que es ETL');
  E('bi-oltp-vs-olap', 'Clase de BI', 'Diferencia entre OLTP y OLAP', 'diferencia entre oltp y olap|oltp vs olap|oltp contra olap|oltp o olap|oltp y olap',
    `- **OLTP:** registra el día a día (ventas, altas, pagos). Muchas operaciones pequeñas y rápidas. Ejemplo: el ERP o el CRM.
- **OLAP:** analiza grandes volúmenes ya consolidados. Pocas consultas, pero pesadas y desde varios ángulos. Ejemplo: un cubo de ventas.

Los datos viajan de OLTP a OLAP pasando por el **ETL** y el **data warehouse**.`,
    'que es OLAP|que es OLTP|que es ETL');
  E('bi-etl', 'Clase de BI', 'ETL (extraer, transformar, cargar)', 'etl|extract transform load|extraccion transformacion carga|proceso etl|motor etl|limpiar datos|consolidar datos',
    `**ETL** significa **Extraer, Transformar y Cargar**:

1. **Extraer** los datos de las fuentes (ERP, CRM, archivos).
2. **Transformar:** limpiar, consolidar y estandarizar (mismas fechas, mismos nombres de cliente).
3. **Cargar** el resultado en el data warehouse.

Es el paso que hace confiables los números. Aquí el equivalente son los conectores del CRM y la carga de archivos, que normalizan columnas y etapas antes de mostrar nada.`,
    'diferencia entre ETL y ELT|que es un data warehouse|componentes de la arquitectura de BI');
  E('bi-elt', 'Clase de BI', 'ELT y diferencia con ETL', 'elt|diferencia entre etl y elt|etl vs elt|etl o elt|etl contra elt|etl y elt|extract load transform',
    `- **ETL:** primero **transformas** y luego **cargas**. La limpieza ocurre en un servidor intermedio.
- **ELT:** primero **cargas** los datos crudos y luego los **transformas dentro** del almacén (el data warehouse o lakehouse en la nube).

ELT se volvió común con la nube, porque ahí hay mucha capacidad para transformar sin mover los datos. Idea de fondo igual: limpiar, consolidar y estandarizar.`,
    'que es ETL|que es un data warehouse|que es un data lake');
  E('bi-dw', 'Clase de BI', 'Data warehouse (almacén de datos)', 'data warehouse|datawarehouse|dw|almacen de datos|bodega de datos|repositorio central|para que sirve un data warehouse',
    `Un **data warehouse** es el **repositorio central estructurado** donde se guardan los datos ya limpios de toda la empresa, listos para consultas complejas y análisis. Los primeros aparecieron en los años 80.

Se alimenta con ETL/ELT desde los sistemas transaccionales (ERP, CRM) y de él leen los reportes, cubos OLAP y tableros. Hoy casi siempre vive en la nube (Snowflake, Databricks, etc.).`,
    'que es un data mart|que es un data lake|que es ETL');
  E('bi-dm', 'Clase de BI', 'Data mart', 'data mart|datamart|mercado de datos|dm|subconjunto del data warehouse',
    `Un **data mart** es un pedazo del data warehouse pensado para **un área**: ventas, finanzas, recursos humanos. Es más pequeño y rápido de consultar, y cada equipo ve solo lo suyo.`,
    'que es un data warehouse|diferencia entre data warehouse y data mart');
  E('bi-dw-vs-dm', 'Clase de BI', 'Diferencia entre data warehouse y data mart', 'diferencia entre data warehouse y data mart|data warehouse vs data mart|data warehouse o data mart|data mart vs data warehouse',
    `- **Data warehouse:** el repositorio central de **toda** la empresa.
- **Data mart:** un subconjunto del warehouse para **un área** (ventas, finanzas, RH). Más chico y específico.`,
    'que es un data warehouse|que es un data mart');
  E('bi-lake', 'Clase de BI', 'Data lake', 'data lake|datalake|lago de datos|lakehouse|datos sin estructura|datos no estructurados',
    `Un **data lake** (lago de datos) guarda datos **tal como llegan** (tablas, archivos, textos, imágenes) sin estructurarlos de antemano. Es barato y flexible, pero sin orden se vuelve un «pantano».

El **data warehouse** guarda datos ya limpios y estructurados; el **lakehouse** intenta combinar ambos. En la clase se mencionan plataformas como Databricks y Snowflake, que analizan «donde viven los datos».`,
    'que es un data warehouse|diferencia entre data lake y data warehouse|escenarios de gartner');
  E('bi-lake-vs-dw', 'Clase de BI', 'Diferencia entre data lake y data warehouse', 'diferencia entre data lake y data warehouse|data lake vs data warehouse|lake o warehouse|data warehouse vs data lake|data lake contra data warehouse',
    `- **Data warehouse:** datos **estructurados y limpios**, listos para reportes. Primero se diseña el modelo y luego se guarda.
- **Data lake:** datos **crudos de cualquier tipo**; se decide cómo usarlos después. Más flexible, pero necesita gobierno para no desordenarse.`,
    'que es un data lake|que es un data warehouse');
  E('bi-arquitectura', 'Clase de BI', 'Componentes de la arquitectura de BI', 'arquitectura de bi|componentes de la arquitectura de bi|componentes del bi|arquitectura de business intelligence|capas del bi|como funciona el bi|partes de un sistema de bi|componentes de un sistema de bi|sistema de bi|partes de un sistema de business intelligence',
    `La arquitectura de BI tiene cuatro piezas:

1. **Fuentes de datos (OLTP):** ERP, CRM y bases transaccionales que generan el volumen diario.
2. **Proceso ETL/ELT:** extrae, transforma y carga; limpia, consolida y estandariza.
3. **Data warehouse / data mart:** repositorio central estructurado para análisis y consultas complejas.
4. **Capa analítica y de presentación:** reportes, OLAP, dashboards y tableros ejecutivos (autoservicio).

Esta página sigue ese camino en pequeño: ERP y CRM → carga y normalización → datos en memoria → indicadores, alertas y asistente.`,
    'que es OLTP|que es ETL|que es un data warehouse|que es un dashboard');
  E('bi-dashboard', 'Clase de BI', 'Dashboard (tablero)', 'dashboard|dashboards|tablero|tableros|tablero ejecutivo|tableros ejecutivos|panel de control|cuadro de mando|reporte|reportes|dashboards en 2028|2028|que pasara con los dashboards|futuro de los dashboards',
    `Un **dashboard** (tablero) junta en una sola pantalla los indicadores más importantes para que se entiendan de un vistazo. Es la capa de presentación del BI.

Según Gartner (apuntes de clase), para **2028 el 60%** de los dashboards existentes serán reemplazados por narrativas y visualizaciones generadas con IA generativa. Aun así, los reportes de producción seguirán gobernados en las plataformas de BI.

Aquí el **Resumen** es el tablero principal y no hay gráficas a propósito: todo se lee en frases y semáforos.`,
    'escenarios de gartner|que es un kpi|que es self service');
  E('bi-selfservice', 'Clase de BI', 'Autoservicio (self-service BI)', 'self service|selfservice|autoservicio|bi de autoservicio|self-service|analitica de autoservicio|que es el autoservicio en bi|autoservicio en bi',
    `El **autoservicio** (self-service) permite que **el usuario de negocio** haga sus propios análisis sin pedirle cada reporte a TI. Requiere datos confiables, una capa semántica clara y permisos bien definidos.

Según la clase (Gartner), para 2028 el **60% de los usuarios de autoservicio** usará LLM (ChatGPT, Claude, Gemini) para hacer análisis exploratorio y ad hoc.`,
    'que es una capa semantica|escenarios de gartner|que es un LLM');
  E('bi-semantica', 'Clase de BI', 'Capa semántica', 'capa semantica|capa semantica compuesta|herramientas semanticas|modelo semantico|definiciones de negocio|metricas nativas|ontologias|entidades y relaciones',
    `La **capa semántica** es el «diccionario del negocio» entre los datos y quien los consulta. Define entidades, relaciones y reglas para que **«margen bruto», «rotación» o «cliente activo» signifiquen lo mismo en toda la empresa**, sin importar la herramienta.

En el escenario A de Gartner la capa semántica es compuesta (entidades, ontologías, relaciones) y busca ser abierta con el estándar **Open Semantic Interchange (OSI)**. Proveedores mencionados: Databricks, Snowflake y Cube.`,
    'escenarios de gartner|que es el open semantic interchange|que es un LLM');
  E('bi-osi', 'Clase de BI', 'Open Semantic Interchange (OSI)', 'osi|open semantic interchange|interoperabilidad abierta|estandar semantico|interoperabilidad',
    `**Open Semantic Interchange (OSI)** es la iniciativa de **interoperabilidad abierta** para que las definiciones semánticas (métricas, entidades, relaciones) se puedan **compartir entre herramientas y proveedores** sin atarse a uno. Se menciona en el escenario A de Gartner.`,
    'que es una capa semantica|escenarios de gartner');
  E('bi-gartner', 'Clase de BI', 'Gartner y el futuro de Analytics & BI', 'gartner|futuro de analytics|futuro del bi|futuro de analytics y bi|escenarios de gartner|cuatro escenarios|4 escenarios|cuales son los 4 escenarios de gartner|escenarios del futuro|hacia donde va el bi|tendencias del bi',
    `Gartner plantea **cuatro escenarios** para el futuro de Analytics & BI (apuntes de clase):

- **A. Plataformas de gestión de datos y herramientas semánticas:** analizar donde viven los datos (Databricks, Snowflake, Cube) con una capa semántica común.
- **B. Analítica en plataformas de BI:** Power BI/Fabric, Tableau, Sisense con agentes de IA que preparan datos y escriben narrativas.
- **C. Analítica en aplicaciones de dominio:** análisis y recomendaciones **dentro** del software operativo (SAP Business AI, FICO, Aera).
- **D. Analítica en aplicaciones nativas de LLM:** ChatGPT, Claude o Gemini como interfaz para preguntarle a los datos en lenguaje natural.

Pregúntame por cada uno, por ejemplo «escenario B» o «cómo aplica a una consultoría».`,
    'escenario A de gartner|escenario B de gartner|escenario C de gartner|escenario D de gartner|como aplican los escenarios de gartner a una consultoria');
  E('bi-gartner-a', 'Clase de BI', 'Gartner, escenario A: plataformas de datos y herramientas semánticas', 'escenario a|escenario a de gartner|plataformas de gestion de datos|herramientas semanticas|analitica donde residen los datos|databricks|snowflake|cube|analytics developers',
    `**Escenario A: plataformas de gestión de datos y herramientas semánticas.**

- La analítica ocurre **donde residen los datos** (data warehouse o lake en la nube), sin moverlos a una herramienta de BI externa.
- Proveedores: **Databricks, Snowflake, Cube**, con métricas nativas, visualización e IA integradas.
- **Capa semántica compuesta** (entidades, ontologías, relaciones) para que las métricas signifiquen lo mismo en toda la empresa, con interoperabilidad abierta (OSI).
- Usuarios: analytics developers, ingenieros de datos y arquitectos.

En una consultoría: el staffing, las horas facturables y el margen se definirían una sola vez y todos los tableros usarían la misma definición.`,
    'escenario B de gartner|que es una capa semantica|escenarios de gartner');
  E('bi-gartner-b', 'Clase de BI', 'Gartner, escenario B: analítica en plataformas de BI', 'escenario b|escenario b de gartner|plataformas de bi|power bi|microsoft fabric|fabric|tableau|sisense|agentes de ia en bi|dashboards estaticos|interfaces agenticas|bi agentico|agentico|agentes de ia|agentes',
    `**Escenario B: analítica en plataformas de BI.**

- El BI tradicional (**Microsoft Fabric / Power BI, Tableau, Sisense**) sigue siendo el punto de entrada, pero con **agentes de IA** que preparan datos y crean visualizaciones y narrativas.
- Gartner: para **2028, el 60%** de los dashboards existentes serán reemplazados por narrativas o visualizaciones con IA generativa; los reportes de producción siguen gobernados en estas plataformas.
- Pasamos de dashboards estáticos a **interfaces agénticas**, conservando seguridad, permisos y modelos.
- Nuevo rol: los desarrolladores de BI **supervisan, configuran y depuran agentes** en vez de construir tableros.

En una consultoría: el tablero de utilización y banca se vería como un resumen escrito por IA, con el detalle a un clic.`,
    'escenario C de gartner|que es un dashboard|escenarios de gartner');
  E('bi-gartner-c', 'Clase de BI', 'Gartner, escenario C: analítica en aplicaciones de dominio', 'escenario c|escenario c de gartner|aplicaciones de dominio|analitica embebida|embedded analytics|sap business ai|fico|aera technology|aera|decisiones aumentadas|analitica accionable',
    `**Escenario C: analítica en aplicaciones de dominio.**

- La analítica, la predicción y las recomendaciones van **embebidas dentro del software operativo** (CRM, ERP, gestión de recursos).
- Se pasa de información pasiva a **decisiones activas y aumentadas** (embedded y actionable).
- Enfocada en procesos concretos: finanzas, supply chain, salud, RH, ventas.
- Usuarios: negocio operativo, product managers e ingenieros de decisiones.
- Proveedores: **SAP Business AI, FICO, Aera Technology**.

En una consultoría: la recomendación «esta persona de la banca encaja en ese proyecto» aparecería **dentro** del CRM o del ERP, justo cuando se cierra la venta. Es lo que hace el cruce CRM → banca de esta página.`,
    'escenario D de gartner|que es el cruce crm banca|escenarios de gartner');
  E('bi-gartner-d', 'Clase de BI', 'Gartner, escenario D: analítica en aplicaciones nativas de LLM', 'escenario d|escenario d de gartner|aplicaciones nativas de llm|llm para analitica|chatgpt claude gemini para datos|preguntarle a los datos|lenguaje natural|analisis exploratorio|analisis ad hoc|gobernanza baja',
    `**Escenario D: analítica en aplicaciones nativas de LLM.**

- Un LLM de propósito general (**ChatGPT, Claude, Gemini**) se usa como interfaz para consultar datos en **lenguaje natural**.
- Gartner: para **2028, el 60%** de los usuarios de autoservicio usará LLM para análisis exploratorio o ad hoc; los reportes de producción siguen en las plataformas tradicionales.
- **Flexibilidad alta, gobernanza baja**, con riesgo de **alucinaciones**.
- Recomendación: gobernanza y **human-in-the-loop**, pilotos de bajo riesgo y monitoreo de prompts, contexto y retroalimentación.

En esta página: este asistente es el ejemplo. Funciona con reglas locales (sin alucinar) y, si se activa, con el **modo Gemini**, que sí es un LLM y por eso conviene revisar sus respuestas.`,
    'que es un LLM|que son las alucinaciones|que es human in the loop|que es el modo gemini');
  E('bi-gartner-aplicado', 'Clase de BI', 'Los escenarios de Gartner aplicados a una consultoría', 'como aplican los escenarios de gartner a una consultoria|escenarios de gartner consultoria|gartner staffing|gartner asignacion de personal|aplicar gartner|ejemplo de consultoria gartner|gartner en ot consulting|como se aplica gartner a una consultora|gartner consultora|consultora|gartner a una consultora',
    `Ejemplos de clase con el caso de una consultoría (asignación de personal):

- **A. Datos y capa semántica:** «utilización», «banca» y «margen» se definen una vez y valen igual en todos los tableros.
- **B. Plataformas de BI con IA:** el tablero de banca se convierte en un resumen escrito por un agente, con el detalle a un clic.
- **C. Aplicaciones de dominio:** la sugerencia de quién cubre un proyecto aparece dentro del CRM/ERP cuando se gana la venta.
- **D. LLM:** el director pregunta en lenguaje natural «¿quién queda libre en 60 días?», con gobernanza y revisión humana.

Esta página toca los cuatro: capa de definiciones comunes (indicadores), resumen automático (Alertas), recomendaciones dentro del flujo (CRM → banca) y preguntas en lenguaje natural (este asistente).`,
    'escenarios de gartner|que es el cruce crm banca|que es el modo gemini');
  E('bi-llm', 'Clase de BI', 'LLM (modelo de lenguaje grande)', 'llm|llms|modelo de lenguaje|modelo de lenguaje grande|large language model|chatgpt|gemini|inteligencia artificial generativa|ia generativa|genai|que es un llm',
    `Un **LLM** (modelo de lenguaje grande) es una IA entrenada con muchísimo texto que puede **conversar, resumir, explicar y escribir**: por ejemplo ChatGPT, Claude o Gemini.

En BI sirve como interfaz: le preguntas a los datos **en lenguaje natural**. Su gran ventaja es la flexibilidad; su riesgo, que a veces **inventa respuestas** (alucinaciones) y que la gobernanza es baja si no se supervisa.`,
    'que son las alucinaciones|que es human in the loop|escenario D de gartner|que es el modo gemini');
  E('bi-alucinaciones', 'Clase de BI', 'Alucinaciones de los LLM', 'alucinacion|alucinaciones|alucinar|inventa respuestas|inventa datos|errores de la ia|respuestas incorrectas de la ia',
    `Una **alucinación** es cuando un LLM da una respuesta que **suena segura pero es falsa** o inventada (una cifra que no existe, una fuente falsa).

Cómo se reduce: darle solo datos verificados, pedirle que **cite de dónde sacó cada cifra**, dejar que diga «no sé», y que **una persona revise** lo importante (human-in-the-loop). Por eso este asistente local solo contesta con datos que tiene y, en modo Gemini, le damos los datos del tablero para que no invente.`,
    'que es human in the loop|que es un LLM|escenario D de gartner');
  E('bi-hitl', 'Clase de BI', 'Human-in-the-loop (una persona en el circuito)', 'human in the loop|humano en el circuito|persona en el circuito|supervision humana|revision humana|hitl|gobernanza de ia|gobernanza',
    `**Human-in-the-loop** significa que **una persona revisa y aprueba** lo que hace o dice la IA antes de que tenga consecuencias, sobre todo en cosas importantes (dinero, personas, clientes).

Junto con la **gobernanza** (quién puede ver qué, reglas de uso, registro de lo que se pregunta) y **pilotos de bajo riesgo**, es la recomendación de la clase para usar LLM en analítica.

Aquí todo es **solo lectura**: el asistente consulta, pero no cambia nada ni manda mensajes por su cuenta.`,
    'que son las alucinaciones|escenario D de gartner|que significa solo lectura');
  E('bi-kpi', 'Clase de BI', 'KPI (indicador clave)', 'kpi|kpis|indicador clave|indicadores clave|key performance indicator|que es un kpi|metrica|metricas|indicador|indicadores',
    `Un **KPI** (indicador clave de desempeño) es una cifra que mide qué tan bien va algo importante contra una **meta**: por ejemplo la utilización de la gente (meta sugerida 85%).

Un buen indicador tiene **fórmula clara, meta y semáforo**. En el módulo **Indicadores** de esta página tienes cada uno con su fórmula, meta y estado.`,
    'resumen de indicadores|que es la utilizacion|indicadores fuera de meta');
  E('bi-churn', 'Clase de BI', 'Churn (abandono de clientes)', 'churn|abandono de clientes|clientes que se van|tasa de abandono|fuga de clientes|retencion de clientes',
    `El **churn** es la proporción de clientes (o suscriptores) que **dejan de comprar** en un periodo. La analítica predictiva lo usa para segmentar clientes y detectar **cuáles están por irse** antes de que se vayan.

Ojo: en recursos humanos el equivalente se llama **rotación** (bajas entre plantilla).`,
    'que es la rotacion|que es la analitica predictiva');
  E('bi-nube', 'Clase de BI', 'BI en la nube (Cloud BI)', 'cloud bi|bi en la nube|nube|cloud|analisis en la nube|ia predictiva|bi con ia|bi moderno',
    `El **BI moderno** vive en la **nube**: más capacidad, autoservicio, IA predictiva y análisis casi en tiempo real. Es la etapa actual en la línea del tiempo (después de mainframes, modelo relacional, data warehouse y OLAP/ETL).`,
    'historia del BI|escenarios de gartner');
  E('bi-power-bi', 'Clase de BI', 'Power BI, Tableau y Fabric', 'power bi|powerbi|tableau|sisense|microsoft fabric|looker|qlik|herramientas de bi|software de bi',
    `**Power BI** (con **Microsoft Fabric**), **Tableau** y **Sisense** son herramientas de BI tradicional: se conectan a los datos y arman reportes y tableros. En el escenario B de Gartner siguen siendo el punto de entrada, ahora con agentes de IA.

Esta página no usa ninguna: es una web ligera hecha a la medida del reto. El mismo análisis se podría llevar a Power BI cargando los mismos datos.`,
    'escenario B de gartner|que es un dashboard');
  E('bi-databricks', 'Clase de BI', 'Databricks, Snowflake y Cube', 'databricks|snowflake|cube|cube dev|plataformas de datos|data cloud|lakehouse',
    `**Databricks, Snowflake y Cube** son plataformas del escenario A de Gartner: la analítica se hace **donde viven los datos** (en la nube), con métricas nativas, visualización e IA integradas y una capa semántica común.

- **Databricks:** plataforma de datos e IA basada en el lakehouse.
- **Snowflake:** data warehouse en la nube.
- **Cube:** capa semántica y de métricas.`,
    'escenario A de gartner|que es una capa semantica|que es un data lake');
  E('bi-sap-ai', 'Clase de BI', 'SAP Business AI, FICO y Aera', 'sap business ai|sap|fico|aera|aera technology|ingenieria de decisiones|decision intelligence',
    `**SAP Business AI, FICO y Aera Technology** son los proveedores que Gartner menciona en el escenario C (analítica en aplicaciones de dominio): recomendaciones y decisiones **dentro** del software de negocio, para finanzas, supply chain, RH o ventas.`,
    'escenario C de gartner');


  E('bi-riesgos-llm', 'Clase de BI', 'Riesgos de usar un LLM para analizar datos', 'riesgos de un llm|riesgos de usar un llm|que riesgos tiene usar un llm|que riesgos tiene un llm|riesgos de la ia|peligros de la ia|problemas de los llm|desventajas de los llm|limitaciones de los llm|riesgos de la ia generativa',
    `Los riesgos principales de usar un LLM para analizar datos (según la clase, escenario D):

- **Alucinaciones:** respuestas que suenan seguras pero son falsas.
- **Gobernanza baja:** cuesta controlar quién ve qué y qué se le pregunta.
- **Datos sensibles:** lo que se le manda sale de la empresa; por eso aquí se excluyen sueldos y contactos.
- **Respuestas distintas cada vez** y sin trazabilidad de la cifra.

Cómo se reducen: **human-in-the-loop** (una persona revisa lo importante), pilotos de **bajo riesgo**, monitorear prompts, contexto y retroalimentación, y darle al modelo solo datos verificados pidiéndole que cite de dónde sale cada cifra.`,
    'que son las alucinaciones|que es human in the loop|escenario D de gartner');
  E('sitio-destinatarios', 'El sitio', 'A quién le llega el correo', 'a quien le llega el correo|destinatarios|quien recibe el correo|a quien le mando el correo|para quien es el correo|agregar destinatarios|anadir correos|lista de correos|quien recibe las alertas',
    `En el módulo **Alertas por correo** anotas a **quién le llega** (nombre, correo, área, **qué recibe** de las 9 opciones y cada cuánto: semanal o mensual). Esa lista se **queda solo en tu navegador** y genera el valor de la variable \`ALERT_RECIPIENTS\` para pegarlo en Vercel (o usa \`ALERT_EMAIL_TO\` con correos separados por coma).

Sin dominio propio, **Resend solo entrega al correo de la cuenta de Resend**; para mandar a otras personas hay que verificar un dominio o reenviar el correo.`,
    'que opciones hay en que recibe|como activo las alertas|que variables necesito');
  E('sitio-prueba-correo', 'El sitio', 'Probar el correo', 'probar el correo|prueba del correo|mandarme una prueba|revisar configuracion|como pruebo las alertas|como se que funciona el correo|el correo no llega|no me llega el correo|no llego el correo',
    `En **Alertas** hay dos botones: **Revisar configuración** (te dice en verde qué variables de Vercel están bien) y **Mandarme una prueba** (manda un correo de prueba). Ambos piden la clave de acceso (\`ALERT_ACCESS_KEY\`).

Si no llega: revisa spam, que el destinatario sea el correo de la cuenta de Resend (sin dominio propio solo entrega ahí) y que hayas hecho **Redeploy** después de cambiar variables.`,
    'a quien le llega el correo|como activo las alertas|que variables necesito');

  /* =========================================================================================
     NEGOCIO: términos de una consultoría de staffing
     ========================================================================================= */
  E('neg-banca', 'Negocio', 'Banca (bench)', 'banca|bench|en banca|personas en banca|gente en banca|sin proyecto|que es la banca',
    `La **banca** (bench) es la gente **activa que hoy no está asignada a ningún proyecto**. Cuesta nómina pero no genera ingreso.

Se divide en tres: **banca de consultoría** (puesto de consultor, la que se puede vender), **banca no consultiva** (administrativos, soporte) y **banca sin puesto** (sin puesto registrado). Pregúntame «¿quién está en banca?» para ver las personas.`,
    'quien esta en banca|cuantos estan en banca|cuanto cuesta la banca|que es la utilizacion');
  E('neg-utilizacion', 'Negocio', 'Utilización', 'utilizacion|tasa de utilizacion|utilizacion de la gente|personas ocupadas|billable|facturable',
    `La **utilización** es, de cada 100 personas activas, **cuántas trabajan en un proyecto**. La meta sugerida es **85%**. Una utilización baja significa mucha banca (nómina sin ingreso).`,
    'tasa de utilizacion|que es la banca|resumen de indicadores');
  E('neg-costo-hora', 'Negocio', 'Costo por hora', 'costo por hora|costo hora|costo de una persona por hora|costo por hora promedio|calculadora de costo|tarifa',
    `El **costo por hora** es lo que cuesta una persona en una hora de trabajo (su costo mensual entre las horas del mes). El módulo **Costo por hora** calcula el de un equipo y, si le pones la tarifa de venta, el **margen**.

Importante: el ERP todavía **no guarda la tarifa de venta**, así que el margen real no se puede calcular solo; la calculadora sirve para simularlo.`,
    'costo por hora promedio|que es el margen|abrir costo por hora');
  E('neg-margen', 'Negocio', 'Margen', 'margen|margen de un proyecto|margen bruto|utilidad|rentabilidad',
    `El **margen** es lo que queda del ingreso de un proyecto después de pagar lo que cuesta la gente. Aquí aún no se calcula real porque el ERP **no guarda la tarifa de venta**; el módulo Costo por hora lo simula.`,
    'costo por hora|que es la utilizacion');
  E('neg-pipeline', 'Negocio', 'Pipeline de ventas', 'pipeline|pipeline de ventas|embudo de ventas|embudo|funnel|que es un pipeline|oportunidades en proceso',
    `El **pipeline** (o embudo) es la lista de **oportunidades de venta** y la etapa en que va cada una. En el CRM las etapas son: **Prospecto → Calificado → Propuesta → Negociación → Ganada** (o **Perdida**).

Sirve para estimar cuánto se va a vender y cuánta gente se va a necesitar. En el módulo **Integración CRM → Pipeline** lo ves por etapa y, desde ahora, también separado en **IA** y **Comercios**.`,
    'etapas del pipeline|que es el pipeline ponderado|pipeline de IA|pipeline de comercios');
  E('neg-etapas', 'Negocio', 'Etapas del pipeline', 'etapas del pipeline|etapas de venta|etapas del crm|prospecto calificado propuesta negociacion|estados de una oportunidad|fases de venta',
    `Las etapas de una oportunidad, de menos a más avanzada:

- **Prospecto:** alguien que podría comprar (probabilidad típica 10%).
- **Calificado:** ya sabemos que tiene necesidad y presupuesto (25%).
- **Propuesta:** ya se le mandó una propuesta (50%).
- **Negociación:** se discuten precio y condiciones (75%).
- **Ganada:** cerró (100%). **Perdida:** no se dio (0%).

Si el CRM no manda la probabilidad, el tablero usa esos porcentajes de referencia.`,
    'que es el pipeline ponderado|que es una oportunidad|tasa de cierre');
  E('neg-ponderado', 'Negocio', 'Pronóstico ponderado', 'pronostico ponderado|pipeline ponderado|venta ponderada|monto ponderado|ponderado|venta esperada|probabilidad por monto|forecast ponderado',
    `El **pronóstico ponderado** es lo que **se espera vender** sumando cada oportunidad abierta por su probabilidad: **monto × probabilidad**. Ejemplo: $1,000,000 al 50% pesa $500,000.

No es una promesa: es un estimado. Lo mismo se hace con la gente: **personas × probabilidad** da cuánta gente se necesitaría.`,
    'cuanto se espera vender|que es un forecast|oportunidades abiertas del crm');
  E('neg-forecast', 'Negocio', 'Forecast (pronóstico)', 'forecast|pronostico|proyeccion|prediccion de ventas|que es un forecast',
    `Un **forecast** es un pronóstico: una **estimación del futuro** a partir de datos del pasado y del presente. Aquí hay dos: el **Pronóstico de banca** (cuánta gente queda libre en 30, 60 o 90 días según las fechas de fin de proyecto) y el **pronóstico ponderado de ventas** del CRM.`,
    'que es el pronostico de banca|que es el pipeline ponderado');
  E('neg-oportunidad', 'Negocio', 'Oportunidad de venta', 'oportunidad|oportunidades|oportunidad de venta|trato|tratos|deal|deals|que es una oportunidad',
    `Una **oportunidad** (o trato) es una posible venta a un cliente: tiene **cliente, nombre, etapa, monto, probabilidad, fecha de cierre, fecha de inicio, personas y meses** que pediría. Cada una vive en el CRM y aquí se cruza con la banca para ver si hay quién la cubra.`,
    'etapas del pipeline|hay gente para las ventas del crm|oportunidades abiertas del crm');
  E('neg-lead', 'Negocio', 'Lead, prospecto y cuenta', 'lead|leads|prospecto|prospectos|cuenta|cuentas|cliente potencial|que es un lead|que es una cuenta',
    `- **Lead / prospecto:** alguien que **podría** comprar pero aún no se ha calificado.
- **Cuenta (cliente):** una empresa con la que ya se trabaja o se está vendiendo.
- **Oportunidad:** una venta concreta a una cuenta.

En el módulo **Clientes** ves cada cliente con sus proyectos, sus oportunidades del CRM y los prospectos.`,
    'que es una oportunidad|clientes|etapas del pipeline');
  E('neg-staffing', 'Negocio', 'Staffing (asignación de personal)', 'staffing|asignacion de personal|asignar gente|cubrir un proyecto|quien cubre un proyecto|que es staffing|asistente de staffing',
    `**Staffing** es decidir **qué persona va a qué proyecto**. El **Asistente de staffing** propone candidatos de la banca para un proyecto sin gente, comparando las habilidades que pide el proyecto con las de cada persona (en niveles Básico, Intermedio, Avanzado o Experto) y explicando por qué encajan.

Solo propone: la decisión final es de una persona.`,
    'proyectos sin personal|quien sabe DBA|hay gente para las ventas del crm');
  E('neg-rotacion', 'Negocio', 'Rotación de personal', 'rotacion|rotacion de personal|bajas|tasa de rotacion|bajas del mes',
    `La **rotación** es el porcentaje de personas que se van en un mes entre la plantilla del inicio del mes. Aquí solo se puede medir con las bajas que tienen **fecha registrada**; las demás se cuentan como bajas pero no se pueden ubicar en el tiempo.`,
    'cuantas bajas hay|resumen de indicadores');
  E('neg-antiguedad', 'Negocio', 'Antigüedad', 'antiguedad|anos en la empresa|cuanto tiempo lleva|fecha de ingreso|ingreso',
    `La **antigüedad** son los años que lleva la persona en la empresa, calculados desde su fecha de ingreso al corte de los datos (17-nov-2026). La ves en la tarjeta de cada persona.`,
    'quien tiene mas antiguedad|quien es Abraham');
  E('neg-expediente', 'Negocio', 'Expediente', 'expediente|expedientes|documentos del personal|7 documentos|siete documentos|documentacion',
    `El **expediente** de cada persona son **7 documentos básicos**: acta de nacimiento, INE, CURP, constancia fiscal, NSS, comprobante de domicilio y datos del banco. El tablero cuenta cuántos tiene cada quien, **nunca muestra los documentos ni los datos**.`,
    'quien tiene expediente incompleto|resumen de indicadores');
  E('neg-comodin', 'Negocio', 'Proyecto comodín / asignación indefinida', 'comodin|proyecto comodin|asignacion indefinida|asignaciones indefinidas|sin fecha de fin|proyecto generico',
    `Un **proyecto comodín** es uno como **«Asignación indefinida»**, donde se junta gente **sin decir en qué trabaja realmente** ni cuándo termina. Hace que parezca que hay menos banca de la real y que no se pueda pronosticar cuándo quedan libres.`,
    'que es la banca|proyectos sin personal');
  E('neg-habilidades', 'Negocio', 'Habilidades y niveles', 'habilidades|habilidad|matriz de habilidades|niveles de habilidad|basico intermedio avanzado experto|skills|competencias|nivel de experto',
    `Cada persona puede tener evaluadas varias **habilidades** (por ejemplo Oracle eBS GL, Cloud, DBA, PL/SQL). El nivel va de **Básico** a **Experto**; una celda vacía significa que **no se evaluó** (no que no sepa).

La **Matriz de Habilidades** muestra quién sabe qué y marca las habilidades en **riesgo** (pocas personas con nivel Avanzado o Experto).`,
    'quien sabe DBA|habilidades en riesgo|abrir matriz de habilidades');
  E('neg-semaforo', 'Negocio', 'Semáforo', 'semaforo|semaforos|colores|rojo amarillo verde|que significa el rojo',
    `El **semáforo** resume el estado de un indicador contra su meta: **rojo** = fuera de meta, **amarillo** = en riesgo, **verde** = cerca de la meta.`,
    'resumen de indicadores|indicadores fuera de meta');
  E('neg-nomina', 'Negocio', 'Nómina y sueldos', 'nomina|sueldos|salarios|cuanto gana|cuanto cuesta la plantilla|sueldo de|salario de',
    `La **nómina** es lo que cuesta al mes el personal activo. Aquí solo se muestran **totales y promedios** (por departamento, proyecto o banca), **nunca el sueldo de una persona** en particular.`,
    'nomina total|cuanto cuesta la banca|costo por proyecto');
  E('neg-pm', 'Negocio', 'PM (Project Manager)', 'pm|project manager|gerente de proyecto|lider de proyecto|responsable del proyecto|proyectos sin pm',
    `El **PM** (Project Manager) es el responsable de OTC de cada proyecto. Si un proyecto **no tiene PM** nadie responde por él; es de las alertas que ves en el tablero.`,
    'proyectos sin pm|proyectos sin personal');
  E('neg-erp-crm', 'Negocio', 'ERP y CRM', 'erp|crm|que es un erp|que es un crm|erp y crm|sistemas de la empresa|diferencia entre erp y crm|erp vs crm|erp contra crm|erp o crm|el dinero esta en el crm',
    `- **ERP:** el sistema que **maneja la operación interna** de la empresa: personas, nómina, proyectos, finanzas, inventarios. Aquí es la fuente de los datos reales (colaboradores, asignaciones, equipos).
- **CRM:** el sistema de **ventas y clientes**: oportunidades, etapas, montos y probabilidades.

Idea clave de esta página: **el dinero vive en el CRM y el ERP sabe cuánto cuesta la gente**. Al cruzarlos se ve si hay gente para lo que se está vendiendo.`,
    'que es el cruce crm banca|para que sirve conectar el crm');
  E('neg-banca-cruce', 'Negocio', 'Cruce CRM → banca (¿hay gente?)', 'cruce crm banca|que es el cruce crm banca|hay gente|hay gente para lo que se vende|alcanza la banca|alcanza la gente|para que sirve conectar el crm|cruzar crm y erp',
    `El **cruce CRM → banca** responde una pregunta sencilla: **¿la gente que está libre alcanza para lo que se está vendiendo?**

Para cada oportunidad se calcula la gente que pediría (personas × probabilidad) y se busca en la banca a quien tenga las habilidades. Si faltan personas para algún perfil, la pantalla **¿Hay gente?** te lo dice en una frase, por ejemplo cuántas personas faltarían y para qué perfil.`,
    'hay gente para las ventas del crm|hay gente para IA|hay gente para comercios');

  /* =========================================================================================
     EL SITIO: módulos y cómo usarlos
     ========================================================================================= */
  E('sitio-que-es', 'El sitio', 'Qué es esta página', 'que es esta pagina|que es esto|para que sirve esta pagina|para que sirve el sitio|que hace esta pagina|de que trata|que es otc indicadores|acerca de|proposito|reto bi|que es este tablero',
    `Esta página es el **tablero de indicadores de OT Consulting** para el reto de BI: toma los datos del ERP (corte **17-nov-2026**), los cruza con un **CRM** y los convierte en indicadores, alertas, un asistente y un resumen semanal por correo o WhatsApp.

Responde, sobre todo, tres preguntas: **¿dónde está la gente? ¿qué se está vendiendo? ¿alcanza la gente para lo que se vende?** Es **solo lectura**: consulta, no cambia nada del ERP ni del CRM.`,
    'para que sirve cada modulo|los datos son reales|que significa solo lectura|que hay de nuevo');
  E('sitio-modulos', 'El sitio', 'Módulos de la página', 'modulos|modulo|para que sirve cada modulo|que modulos hay|mapa del sitio|secciones|menu|que hay en la pagina|que tiene la pagina|contenido|que puedo ver',
    `La página tiene estos módulos (menú de la izquierda):

- **Resumen:** el panorama de personas, banca, nómina y lo urgente.
- **Conclusiones:** la conclusión general y las 11 preguntas del reto respondidas.
- **Por departamento, Indicadores, Historial mensual:** cómo vamos y cómo ha cambiado.
- **Alertas por correo:** el resumen semanal (correo y WhatsApp).
- **Colaboradores, Matriz de Habilidades, Asignaciones:** las personas, qué saben y dónde están.
- **Costo por hora, Asistente de staffing, Pronóstico de banca:** simular, proponer y anticipar.
- **Quién trabaja dónde, Clientes:** la vista por cliente.
- **Cargar archivos, Integración CRM:** meter datos y conectar el CRM.
- **Habilidades, Roles, Inventario Activos:** catálogos.

Pídeme «abrir» seguido del nombre, por ejemplo «abrir crm».`,
    'que hay de nuevo|que es esta pagina|abrir crm');
  E('sitio-novedades', 'El sitio', 'Novedades', 'que hay de nuevo|novedades|que cambio|que se agrego|ultimas mejoras|que nuevo hay|nuevas funciones|nuevas funciones del sitio',
    `Lo más nuevo:

- **Pipeline con dos secciones, IA y Comercios,** con más ejemplos de tratos.
- **¿Hay gente?**, antes «¿Alcanza la banca?»: una sola frase que dice si la gente libre alcanza para lo vendido.
- **Alertas con 9 opciones en «Qué recibe»** (todo, solo urgente, solo ventas, solo gente, solo proyectos, equipos y datos, buenas noticias, solo cifras…).
- **Aviso por WhatsApp** (un programa en la computadora que manda el resumen a tu propio WhatsApp).
- **Asistente 2.0:** responde conceptos de BI (datos vs analítica, ETL, Gartner…), explica la página y, si se activa, tiene **modo Gemini**.`,
    'que es el pipeline de IA|que opciones hay en que recibe|que es el modo gemini');
  E('sitio-datos-reales', 'El sitio', '¿Los datos son reales?', 'los datos son reales|son reales los datos|datos reales o ficticios|datos de ejemplo|de donde salen los datos|fuente de los datos|datos ficticios|que tan confiables son|de donde sale la informacion|corte de los datos',
    `- **ERP (personas, proyectos, clientes, equipos, habilidades):** son **datos reales** de OT Consulting, con corte al **17 de noviembre de 2026**. No se actualizan solos: son una foto de ese día.
- **CRM:** todavía **no hay un CRM real conectado**. Los tratos que ves son **datos de ejemplo (ficticios)** y siempre se marcan como tales.

Mientras no haya CRM real, sirven para ver cómo se vería la integración.`,
    'como conecto el crm|que es el crm de muestra|que significa solo lectura');
  E('sitio-solo-lectura', 'El sitio', 'Solo lectura', 'solo lectura|que significa solo lectura|puedo cambiar los datos|puedo editar|modifica datos|escribe en el erp|borra datos|es seguro|seguridad|permisos',
    `**Solo lectura** significa que la página **consulta pero no cambia nada**: no escribe en el ERP, no escribe en el CRM, no borra ni edita registros. Lo que tú cargas (archivos, destinatarios) se queda en tu navegador. Es una decisión de seguridad.`,
    'privacidad de los datos|los datos son reales');
  E('sitio-privacidad', 'El sitio', 'Privacidad de los datos', 'privacidad|privacidad de los datos|datos personales|sueldos individuales|correos de las personas|telefonos|datos sensibles|que no muestra|protegido|confidencial',
    `Lo que **no** muestra el tablero ni el asistente: **sueldos individuales, correos, teléfonos, domicilios ni los documentos del expediente** (solo cuántos documentos tiene cada quien). Los costos aparecen como totales o promedios.

Los destinatarios de las alertas se guardan solo en tu navegador. Las llaves y claves van en variables de Vercel, nunca en la página.`,
    'que es el expediente|que significa solo lectura|variables de vercel');
  E('sitio-cargar', 'El sitio', 'Cargar archivos', 'cargar archivos|como cargo archivos|subir archivos|subir excel|importar archivo|cargar excel|cargar csv|cargar json|cargar pdf|importar datos|formatos|formatos aceptados',
    `En **Cargar archivos** puedes subir **Excel, CSV, JSON o PDF** y compararlos con el ERP: el sitio reconoce las columnas, te dice qué reconoció y qué no, y muestra qué cambia. Todo se procesa **en tu navegador**: el archivo no se sube a ningún servidor.

Para ventas del CRM también puedes importar un archivo en **Integración CRM → Importar**.`,
    'abrir cargar archivos|como conecto el crm|que es el crm de muestra');
  E('sitio-crm-conectar', 'El sitio', 'Cómo conectar el CRM', 'como conecto el crm|conectar el crm|conectar crm|integracion crm|integrar crm|crm por api|conectar crm por api json vercel|crm hubspot|crm salesforce|crm pipedrive|crm en vercel|api del crm|conectar crm real',
    `En **Integración CRM** hay varias formas de traer las oportunidades:

- **CRM de muestra:** un CRM de ejemplo de solo lectura que responde por API como lo haría uno real (no necesita nada).
- **API / JSON:** un CRM propio (por ejemplo, uno alojado en Vercel) o cualquiera que responda JSON, con las variables \`CRM_PROVIDER=rest\`, \`CRM_BASE_URL\`, \`CRM_PATH\`, \`CRM_TOKEN\` y \`CRM_ACCESS_KEY\`.
- **HubSpot, Pipedrive y Salesforce:** con su token.
- **Importar un archivo** (Excel, CSV o JSON) o **pegar** los datos.

Siempre es **solo lectura**. Lo que espera de cada oportunidad: cliente, nombre, etapa, monto, probabilidad y fecha de cierre (y, opcionales, inicio, personas, meses y perfil).`,
    'que variables necesito|que es el crm de muestra|para que sirve conectar el crm');
  E('sitio-crm-muestra', 'El sitio', 'CRM de muestra', 'crm de muestra|crm de ejemplo|datos de ejemplo del crm|demo crm|usar datos de ejemplo|demo=1|probar el crm|crm falso|crm ficticio',
    `El **CRM de muestra** es un CRM de **ejemplo (ficticio)** de solo lectura. Responde por API (\`/api/crm?demo=1\`) igual que lo haría uno real, así que sirve para ver **todo el flujo funcionando** sin tener un CRM: sincronizar, ver qué cambió y alimentar el tablero. Todo lo que sale de ahí se marca como **ejemplo**.`,
    'como conecto el crm|los datos son reales|que es el pipeline de IA');
  E('sitio-sincronizar', 'El sitio', 'Sincronizar el CRM', 'sincronizar|sincronizacion|sincronizar el crm|que cambio en la sincronizacion|ultima sincronizacion|actualizar el crm|actualizar datos del crm',
    `Al **sincronizar** el CRM, el tablero lee las oportunidades y te muestra **qué cambió** desde la última vez (tratos nuevos, cambios de etapa o de monto, ganados y perdidos). Después actualiza las cifras del pipeline, el cruce con la banca, los indicadores y las alertas.`,
    'que cambio en la ultima sincronizacion|como conecto el crm');
  E('sitio-variables', 'El sitio', 'Variables de Vercel', 'variables de vercel|variables de entorno|que variables necesito|que es una variable de vercel|environment variables|variables|configuracion de vercel|redeploy|volver a desplegar',
    `Las **variables de entorno** (Vercel → Settings → Environment Variables) guardan las **llaves y claves** que la página no debe mostrar ni guardar en el código. Las principales:

- **Alertas por correo:** \`RESEND_API_KEY\`, \`ALERT_EMAIL_TO\` (o \`ALERT_RECIPIENTS\`), \`CRON_SECRET\`, \`ALERT_ACCESS_KEY\`.
- **CRM:** \`CRM_PROVIDER\`, \`CRM_BASE_URL\`, \`CRM_PATH\`, \`CRM_TOKEN\`, \`CRM_ACCESS_KEY\`.
- **Modo Gemini del asistente:** \`GEMINI_API_KEY\` (y opcionales \`ASSISTANT_MODEL\`, \`ASSISTANT_EFFORT\`; para usar Claude en su lugar, \`ASSISTANT_PROVIDER=claude\` y \`ANTHROPIC_API_KEY\`).

Tras cambiar una variable hay que hacer **Redeploy**. La lista completa está en el archivo \`variables-vercel.example\`. Nunca pegues llaves en un chat ni las subas al repositorio.`,
    'como activo las alertas|que es el modo gemini|como conecto el crm');
  E('sitio-alertas', 'El sitio', 'Alertas por correo', 'alertas|alerta|alertas por correo|resumen semanal|correo semanal|como activo las alertas|como mando el correo semanal|enviar correo|email semanal|boletin|correo de los lunes|recordatorio semanal',
    `El módulo **Alertas por correo** arma el **resumen semanal**: lo urgente, lo que hay que vigilar, las ventas del CRM y las buenas noticias.

**Sin cuentas (funciona hoy):** «Abrir en mi correo», descargar el correo (.eml), copiar el texto y crear un recordatorio semanal (lunes 8:00, hora de Ciudad de México).

**Envío automático:** con **Resend** y el cron de Vercel, cada **lunes a las 8:00** sale el correo solo. Necesita \`RESEND_API_KEY\`, \`ALERT_EMAIL_TO\`, \`CRON_SECRET\` y \`ALERT_ACCESS_KEY\` en Vercel. En el módulo hay un botón para revisar la configuración y otro para mandarte una prueba.

Sin dominio propio, Resend solo entrega al correo de la cuenta de Resend.`,
    'que opciones hay en que recibe|como instalo el bot de whatsapp|que variables necesito');
  E('sitio-que-recibe', 'El sitio', 'Alertas: «Qué recibe» (9 opciones)', 'que recibe|que opciones hay en que recibe|opciones de alertas|audiencias|tipos de alerta|solo lo urgente|solo ventas|solo gente|solo proyectos|solo cifras|buenas noticias|que puedo recibir en el correo|filtros del correo',
    `En **Alertas → Qué recibe** cada persona elige **qué parte del resumen le llega** (son 9 opciones):

1. **Todo:** urgente, vigilar, ventas y buenas noticias.
2. **Solo lo urgente.**
3. **Urgente y para vigilar** (sin ventas ni buenas noticias).
4. **Solo ventas:** lo que dice el CRM y si hay gente para cubrirlo.
5. **Solo gente:** banca, asignaciones por terminar y habilidades.
6. **Solo proyectos:** sin gente, vencidos y sin responsable.
7. **Solo equipos y datos pendientes:** equipos por recuperar, expedientes y bajas.
8. **Solo buenas noticias:** lo que mejoró.
9. **Solo las cifras clave** (se lee en un minuto).

Así la Dirección puede recibir las cifras, Ventas lo suyo y Proyectos lo suyo.`,
    'como activo las alertas|como instalo el bot de whatsapp');
  E('sitio-whatsapp', 'El sitio', 'WhatsApp (botón y bot)', 'whatsapp|bot de whatsapp|como instalo el bot de whatsapp|resumen por whatsapp|manda whatsapp|avisos por whatsapp|puente de whatsapp|baileys|mensaje de whatsapp|whatsapp automatico|como apago el bot|apagar el bot|detener el bot|parar el bot|comandos del bot|que comandos tiene el bot|que pasa si se apaga la compu|que pasa si se apaga la computadora|si se suspende la computadora|reiniciar el bot',
    `Hay dos formas de usar WhatsApp:

- **Botón «Abrir en WhatsApp»** (módulo Alertas): abre WhatsApp con el resumen ya escrito para que tú lo mandes. No necesita nada.
- **Bot automático** (programa \`herramientas/whatsapp\`): corre en una computadora, se vincula **una sola vez con un código QR** como «dispositivo vinculado» y manda el resumen a **tu propio WhatsApp** cada **lunes a las 8:00**. Si le escribes **resumen** te lo manda al momento y **ayuda** te explica cómo funciona.

Detalles importantes: la computadora debe quedarse prendida y sin suspender; usa una librería **no oficial** (Baileys), así que se usa solo con unos pocos mensajes a ti mismo; la sesión vive solo en tu computadora. Al terminar la demo se cierra la sesión y se desvincula el equipo en el celular. Las instrucciones están en \`herramientas/whatsapp/LEEME.md\`.

**Si se apaga o se suspende la computadora**, WhatsApp se desconecta y no llegan los avisos; al volver a arrancar el programa se reconecta solo (la sesión queda guardada). **Para apagar el bot:** cierra su ventana o termina el proceso \`node\`; para borrar la sesión usa \`node puente.mjs --cerrar-sesion\`.`,
    'que es aviso.json|como activo las alertas|que es el modo gemini');
  E('sitio-aviso-json', 'El sitio', 'aviso.json (aviso a WhatsApp desde el sitio)', 'aviso json|que es aviso.json|aviso.json|archivo de avisos|aviso a whatsapp desde la pagina|como me avisa el sitio por whatsapp',
    `\`aviso.json\` es un archivo pequeño del sitio con un **número (id)** y un **texto**. El programa de WhatsApp de la computadora lo revisa **cada 5 minutos** y, **cuando el id cambia**, te manda ese texto por WhatsApp. Así el sitio puede avisarte algo sin que haya un servidor de WhatsApp en la nube. Cada id se manda una sola vez.`,
    'como instalo el bot de whatsapp|como activo las alertas');
  E('sitio-cron', 'El sitio', 'Cron (tarea programada)', 'cron|que es un cron|tarea programada|programacion semanal|cada lunes|0 14 1|lunes 8 am|hora del correo|como cambio la hora del correo|cambiar la hora|cambiar el dia del correo|cambiar el horario|horario del correo',
    `Un **cron** es una tarea programada. En Vercel hay uno que llama a \`/api/alertas?action=send\` **cada lunes a las 14:00 UTC (8:00 de Ciudad de México)** y manda el correo semanal. Vercel lo autentica solo con \`CRON_SECRET\`. En el plan gratuito la hora puede variar hasta una hora.

**Para cambiar el día u hora:** edita \`schedule\` en \`vercel.json\` (formato cron, siempre en UTC; \`0 14 * * 1\` = lunes 14:00 UTC) y vuelve a desplegar.`,
    'como activo las alertas|que variables necesito');
  E('sitio-historial', 'El sitio', 'Historial mensual', 'historial|historial mensual|cortes|corte mensual|tendencia|como vamos contra el mes pasado|que mejoro|que empeoro',
    `El **Historial mensual** guarda **cortes** (fotos del tablero) que tú decides guardar y compara uno contra otro: qué **mejoró** y qué **empeoró** mes a mes. Los cortes se quedan en tu navegador.`,
    'abrir historial|resumen de indicadores');
  E('sitio-conclusiones', 'El sitio', 'Conclusiones', 'conclusiones|conclusion|las 11 preguntas|preguntas del reto|plan de accion|cual es la conclusion|respuestas del reto',
    `**Conclusiones** reúne la conclusión general, las **11 preguntas del reto respondidas** con datos y un **plan de acción** de lo que conviene hacer primero.`,
    'cual es la conclusion|abrir conclusiones');
  E('sitio-pronostico', 'El sitio', 'Pronóstico de banca', 'pronostico de banca|que es el pronostico de banca|quien queda libre|cuanta gente queda libre|gente libre en 90 dias|proyeccion de banca',
    `El **Pronóstico de banca** estima **cuánta gente queda libre en 30, 60, 90 días o más**, según las fechas de fin de las asignaciones. Los proyectos sin fecha de fin (comodines) no se pueden pronosticar.`,
    'quien queda libre en 90 dias|abrir pronostico');
  E('sitio-tour', 'El sitio', 'Cómo usar la página', 'como uso esta pagina|como uso el sitio|como se usa|como navego|guia|tutorial|por donde empiezo|empezar|primeros pasos|instrucciones|como funciona esta pagina',
    `Para empezar:

1. Entra a **Resumen** para el panorama y lo urgente.
2. En **Conclusiones** lee la respuesta a las preguntas del reto.
3. Abre **Integración CRM** y usa el **CRM de muestra** para ver el cruce ventas ↔ gente.
4. En **Alertas** revisa el resumen semanal y cómo recibirlo.
5. Usa el botón **«Pregúntale al ERP»** (abajo a la derecha, o Ctrl+K) para preguntar lo que quieras.

Escribe «abrir» y el nombre de un módulo para ir directo.`,
    'para que sirve cada modulo|que hay de nuevo|como uso el asistente');
  E('sitio-atajos', 'El sitio', 'Atajos', 'atajos|atajo|ctrl k|teclado|combinacion de teclas|como abro el chat|abrir el asistente',
    `**Ctrl+K** (o **Cmd+K** en Mac) abre y cierra el asistente. Con las flechas ↑ ↓ recorres tus preguntas anteriores y con **Esc** lo cierras.`,
    'como uso el asistente|que puedes hacer');

  /* =========================================================================================
     NOVEDADES: pipeline IA y comercios, ¿hay gente?
     ========================================================================================= */
  E('nov-pipe-ia', 'Novedades', 'Sección IA del Pipeline', 'pipeline de ia|seccion ia|que es el pipeline de ia|tratos de ia|ventas de ia|linea de ia|negocio de ia|proyectos de ia',
    `En **Integración CRM → Pipeline** hay una sección **IA**: los tratos donde el cliente quiere **inteligencia artificial** (asistentes que contestan preguntas, lectura automática de facturas, predicciones). Es una línea **nueva** y casi todo está en etapas tempranas.

Un trato entra solo en IA si su nombre o su cliente hablan de IA, asistentes, predicciones o lectura automática, o si el CRM trae una columna **Línea** o **Sector**. Un trato puede ser de IA **y** de Comercios a la vez (por ejemplo, IA para una cadena de tiendas).`,
    'cuantas oportunidades de IA hay|hay gente para IA|quien sabe IA|que es el pipeline de comercios');
  E('nov-pipe-comercios', 'Novedades', 'Sección Comercios del Pipeline', 'pipeline de comercios|seccion comercios|que es el pipeline de comercios|tratos de comercios|ventas de comercios|linea de comercios|sector comercio|retail|tiendas|farmacias|supermercados',
    `En **Integración CRM → Pipeline** hay una sección **Comercios**: tratos con **tiendas, farmacias, supermercados y comercios en línea** (inventarios por sucursal, puntos de venta, conciliación diaria, tienda en línea conectada al ERP).

Entra solo si el nombre del trato o del cliente habla de tiendas, sucursales, farmacias, puntos de venta o comercio en línea, o si el CRM trae una columna **Línea** o **Sector**.`,
    'oportunidades de comercios|hay gente para comercios|que es el pipeline de IA');
  E('nov-hay-gente', 'Novedades', '¿Hay gente? (antes «¿Alcanza la banca?»)', 'hay gente|que es hay gente|alcanza la banca|la banca alcanza|cuantas personas faltan|faltan personas|falta gente|pantalla hay gente|que es la pantalla hay gente',
    `**¿Hay gente?** es la pantalla que contesta en una frase si **la gente libre alcanza para lo que se está vendiendo**. Antes se llamaba «¿Alcanza la banca?» y tenía demasiados controles; ahora solo dice:

- si alcanza o no,
- **cuántas personas faltarían y para qué perfil** (por ejemplo, datos e IA o comercio),
- y cuándo empieza a faltar.

Está en **Integración CRM**. Con los tratos de ejemplo, el mensaje se actualiza al sincronizar.`,
    'hay gente para las ventas del crm|hay gente para IA|hay gente para comercios');

  /* =========================================================================================
     EL ASISTENTE
     ========================================================================================= */
  E('asist-que-puedes', 'El asistente', 'Qué puede hacer el asistente', 'que puedes hacer|que sabes hacer|que sabes|ayuda|ayudame|para que sirves|que eres capaz de hacer|funciones|capacidades|comandos|opciones del asistente|como te uso|como uso el asistente|que te puedo preguntar',
    `Puedo ayudarte con cuatro cosas:

1. **Los datos del ERP:** personas, proyectos, clientes, banca, habilidades, indicadores, equipos, bajas, pronóstico, costos totales.
2. **El CRM y las ventas:** oportunidades, pipeline por línea (IA y Comercios), cuánto se espera vender y si hay gente para cubrirlo.
3. **Conceptos de BI y analítica:** datos vs analítica, tipos de analítica, historia del BI, ETL, data warehouse, OLAP, los 4 escenarios de Gartner, LLM y más.
4. **Cómo usar esta página:** módulos, alertas, WhatsApp, CRM, variables de Vercel.

Pregunta como hablarías: tolero faltas de ortografía, puedo seguir la conversación («¿y su equipo?») y comparar, contar y ordenar. No doy sueldos individuales ni datos personales.`,
    'que hay de nuevo|para que sirve cada modulo|que es el modo gemini');
  E('asist-quien-eres', 'El asistente', 'Quién es el asistente', 'quien eres|como te llamas|tu nombre|eres una persona|eres un robot|eres una ia|eres humano|presentate|que eres|eres claude|eres chatgpt|que modelo eres|quien te hizo|quien te creo|con que estas hecho|como funcionas',
    `Soy el **asistente del ERP** de esta página. Por defecto **no soy un modelo de IA**: funciono con **reglas y una base de conocimiento** que corre en tu navegador, sin servidor y sin llaves. Por eso no invento: si no sé, te lo digo.

Si en Vercel se activa **\`GEMINI_API_KEY\`**, aparece el **modo Gemini**: entonces tus preguntas se contestan con **Gemini** (un modelo de IA de Google) al que le doy los datos del tablero para que responda con ellos. Ese modo es más libre, pero, como todo LLM, conviene revisar lo importante.`,
    'que es el modo gemini|que puedes hacer|que es un LLM');
  E('asist-modo-claude', 'El asistente', 'Modo Gemini (IA opcional)', 'modo gemini|que es el modo gemini|que es el modo claude|activar gemini|gemini en el asistente|usar gemini|activar el modo gemini|boton de gemini|boton gemini|api de google|google ai studio|clave de gemini|llave de gemini|gemini api key|modo claude|activar claude|claude en el asistente|usar claude|api de anthropic|anthropic|chat con gemini|asistente con ia|asistente con llm|ia en el asistente|modo ia|necesito una llave|llave para el asistente|clave para el asistente|api key|cuanto cuesta el modo gemini|es seguro el modo gemini|costo del modo gemini|cuanto cuesta gemini|cuanto cuesta usar gemini|es gratis gemini|gemini es gratis',
    `El **modo Gemini** hace que el asistente conteste con **Gemini** (un LLM de Google) en vez de con reglas. Le damos el conocimiento de esta página y un resumen de los datos del tablero (sin sueldos ni contactos), así que responde en **lenguaje libre**, razona antes de contestar y sabe mucho más que las reglas.

**Cómo se activa:**
1. Crea una llave en **Google AI Studio** (aistudio.google.com/apikey).
2. En Vercel agrega la variable **\`GEMINI_API_KEY\`** (la llave la pegas tú en el panel de Vercel, nunca en el chat ni en el código).
3. Haz **Redeploy**.
4. En el asistente, el botón **Gemini** pide la primera vez la **clave de acceso** del tablero (la misma \`ALERT_ACCESS_KEY\`), para que nadie más gaste tu cuota.

**Cuánto cuesta:** Google ofrece un nivel **gratuito con límites** para algunos modelos (los Flash); el modelo Pro es de pago. Revisa los precios y límites vigentes en Google AI Studio. Ojo con la privacidad: en el nivel gratuito Google puede usar lo que se envía para mejorar sus productos, así que conviene pasar a una cuenta con facturación si los datos importan. Con \`ASSISTANT_MODEL\` se cambia el modelo (por ejemplo \`gemini-3.1-pro-preview\` para lo más fuerte) y con \`ASSISTANT_EFFORT\`, cuánto razona.

**Alternativa:** con \`ASSISTANT_PROVIDER=claude\` y \`ANTHROPIC_API_KEY\` el mismo botón usa **Claude** (Anthropic), que se cobra por tokens.

**Ojo:** las respuestas pueden tener errores (alucinaciones), por eso se le pide citar de dónde sale cada cifra; y el asistente local sigue disponible si apagas el botón o si falla la conexión.`,
    'que son las alucinaciones|que variables necesito|que es un LLM');
  E('asist-limites', 'El asistente', 'Qué no hace el asistente', 'que no puedes hacer|limitaciones|limites|que no sabes|no puedes|por que no me contestas|no entiendes|tus limites|que no hace el asistente',
    `Lo que **no** hago: dar **sueldos individuales**, correos, teléfonos o documentos de las personas; **cambiar** datos del ERP o del CRM (solo leo); mandar mensajes por mi cuenta; ni opinar de temas ajenos al tablero (política, tareas, etc.). Si algo no lo sé, prefiero decírtelo antes que inventarlo.

Si necesitas respuestas más libres, activa el **modo Gemini**.`,
    'que puedes hacer|que es el modo gemini');

  /* =========================================================================================
     PLÁTICA (saludos, agradecimientos, humor, fuera de tema)
     ========================================================================================= */
  E('chat-chiste', 'Plática', 'Un chiste de datos', 'chiste|cuentame un chiste|dime un chiste|hazme reir|algo gracioso|broma',
    `¿Por qué el dashboard fue al psicólogo? Porque tenía **demasiados indicadores en rojo** y nadie lo escuchaba. 😄

Si quieres, vemos los que están en rojo de verdad: **indicadores fuera de meta**.`,
    'indicadores fuera de meta|resumen de indicadores');
  E('chat-hora', 'Plática', 'Fecha y hora', 'que hora es|que dia es hoy|fecha de hoy|dia de hoy|hora actual|que fecha es',
    `No tengo reloj propio: los datos de esta página son un **corte al 17 de noviembre de 2026**, y esa es la fecha desde la que calculo antigüedades y fechas de fin. Para la hora real, mira la de tu equipo.`,
    'de donde salen los datos|que hay de nuevo');
  E('chat-clima', 'Plática', 'Temas ajenos (clima, deportes, noticias)', 'clima|el clima|temperatura|futbol|deportes|noticias|politica|receta|recetas|pelicula|peliculas|musica|horoscopo|loteria',
    `De eso no sé nada: solo conozco los datos de OT Consulting, el CRM, los conceptos de BI y cómo usar esta página. Si activas el **modo Gemini**, puede conversar de más temas, aunque para otra cosa le conviene un chat general. ¿Vemos algo del tablero?`,
    'que puedes hacer|resumen de indicadores');
  E('chat-tarea', 'Plática', 'Ayuda con tareas o trabajos', 'ayudame con mi tarea|hazme la tarea|resuelve mi tarea|haz mi trabajo|escribe mi ensayo|hazme una presentacion|ayuda con mi proyecto de la escuela|resumen para la clase|escribe un poema|poema|cuento|cancion|ensayo|codigo|programa en python|traduce|traduccion|resuelve esta ecuacion',
    `Mi trabajo es contestar sobre los datos de OT Consulting, el CRM y los conceptos de BI de la clase (datos vs analítica, ETL, data warehouse, OLAP, Gartner…). Puedo explicarte cada uno, compararlos y decirte cómo se ve en esta página, pero un ensayo completo conviene escribirlo con calma. Prueba: «tipos de analítica» o «escenarios de Gartner».`,
    'tipos de analitica|escenarios de gartner|historia del BI');
  E('chat-opinion', 'Plática', 'Opiniones y consejos', 'que opinas|que piensas|tu opinion|que me recomiendas|que hago|consejo|que harias|cual es tu recomendacion|dame un consejo|que me aconsejas',
    `Mi recomendación se basa en los datos: la sección **Conclusiones** tiene el plan de acción con lo que conviene hacer primero, y las **Alertas** te dicen qué es urgente esta semana. ¿Quieres que te diga cuál es la conclusión?`,
    'cual es la conclusion|que es urgente|resumen de indicadores');
  E('chat-elogio', 'Plática', 'Elogios y quejas', 'eres genial|muy bien|buen trabajo|que bueno|me gusta|excelente trabajo|eres util|eres malo|no sirves|mal|no me gusta|que mal|estas mal|te equivocaste|eso esta mal|no es cierto|error',
    `Gracias por decírmelo. Si algo salió mal, cuéntame qué pregunta hiciste y qué esperabas; puedo intentar otra forma de decirlo. Recuerda que los datos son una foto del **17-nov-2026** y que solo respondo con lo que tengo. Si quieres respuestas más libres, existe el **modo Gemini**.`,
    'que puedes hacer|que es el modo gemini');

  return KB;
});
