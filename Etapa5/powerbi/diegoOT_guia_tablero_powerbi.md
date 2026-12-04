# Guía del tablero Power BI · Reto OT Consulting

**Alumno:** Diego Pérez · Tecnológico de Monterrey
**Actividad:** Visualización y storytelling con Power BI
**Modelo:** constelación Kimball `otc_dw` (3 tablas de hechos + 9 dimensiones)
**Fecha de corte de los datos:** 17 de noviembre de 2026

---

## Resumen ejecutivo

| Indicador | Valor | Meta | Lectura |
|---|---|---|---|
| Tasa de utilización | **40.0 %** (30 de 75 activos) | ≥ 85 % | Faltan **34 personas** asignadas para la meta |
| Peso de la banca en la nómina | **50.9 %** | ≤ 10 % | La mitad de la nómina activa no está en proyecto |
| Costo anual de la banca | **≈ $24 M** | n/a | ≈ $2 M al mes |
| Proyectos en curso sin personal | **4 de 7 (57 %)** | 0 % | Hay demanda sin cubrir y banca disponible al mismo tiempo |
| Costo asignado en proyecto comodín | **65.9 %** | n/a | "ASIGNACIÓN INDEFINIDA" oculta a qué cliente va el costo |
| Habilidades con < 2 expertos | **11** (6 sin nadie de nivel 3+) | 0 | Riesgo de conocimiento concentrado |
| Equipos por recuperar | **9** por **$40,693** | 0 | Activos a nombre de bajas |

Pasos de la actividad que cubre esta guía: 1 tablas en el servidor, 2 conexión, modelo y relaciones, 8 Power Query, 3 medidas DAX, 4 tableros, 5 historia, 6 publicación y 7 conclusiones.

---

## 1. Paso 1 · Tablas en el servidor

### 1.1 Diseño dimensional

El esquema `otc_dw` es una **constelación de Kimball**: tres procesos de negocio (hechos) que comparten dimensiones conformadas (sobre todo `DIM_COLABORADOR`).

| Tipo | Tabla | Filas | Grano / contenido |
|---|---|---:|---|
| Hecho | `HECHOS_ASIGNACION` | 31 | Una fila por asignación de un colaborador a un proyecto |
| Hecho | `HECHOS_EQUIPO` | 123 | Una fila por equipo de cómputo y su responsable |
| Hecho | `HECHOS_HABILIDAD` | 1,529 | Una fila por colaborador y habilidad (nivel 1 a 4) |
| Dimensión | `DIM_COLABORADOR` | 108 | Persona: estatus, puesto, costo, banca, expediente de RH |
| Dimensión | `DIM_PROYECTO` | 12 | Proyecto y cliente, estatus, PM, banderas de riesgo |
| Dimensión | `DIM_ROL` | 55 | Rol, nivel, familia de puesto y departamento |
| Dimensión | `DIM_FECHA` | 9,498 | Calendario diario 2003 a 2028 más la fecha desconocida |
| Dimensión | `DIM_ESTADO_ASIGNACION` | 5 | Tipo, estatus, estado de vigencia y si la persona queda libre |
| Dimensión | `DIM_CALIDAD_FECHA` | 5 | Fuente de la fecha y su confiabilidad (ALTA, MEDIA, BAJA) |
| Dimensión | `DIM_EQUIPO` | 123 | Descripción, tipo, marca, modelo, serie y situación del equipo |
| Dimensión | `DIM_HABILIDAD` | 71 | Habilidad, tecnología, tipo (hard o soft) |
| Dimensión | `DIM_DEPARTAMENTO` | 7 | Departamento, objetivo y estatus |

### 1.2 Miembros desconocidos

Para que ninguna llave foránea quede vacía, cada dimensión tiene un miembro "desconocido" y los nulos de los hechos apuntan a él:

| Dimensión | Llave del miembro desconocido | Etiqueta |
|---|---|---|
| `DIM_COLABORADOR` | `OTC000` | SIN RESPONSABLE |
| `DIM_DEPARTAMENTO` | `D0000` | SIN DEPARTAMENTO |
| `DIM_ROL` | `R0000` | SIN ROL |
| `DIM_FECHA` | `19000101` | Desconocida |

Las fechas anteriores al año 2000 o no capturadas se convierten en `19000101`. Las llaves de fecha usan el formato entero `AAAAMMDD`.

### 1.3 Consulta de verificación de conteos (MySQL)

```sql
USE otc_dw;

SELECT 'HECHOS_ASIGNACION'     AS tabla, COUNT(*) AS filas FROM HECHOS_ASIGNACION     UNION ALL
SELECT 'HECHOS_EQUIPO',                  COUNT(*)          FROM HECHOS_EQUIPO         UNION ALL
SELECT 'HECHOS_HABILIDAD',               COUNT(*)          FROM HECHOS_HABILIDAD      UNION ALL
SELECT 'DIM_COLABORADOR',                COUNT(*)          FROM DIM_COLABORADOR       UNION ALL
SELECT 'DIM_PROYECTO',                   COUNT(*)          FROM DIM_PROYECTO          UNION ALL
SELECT 'DIM_ROL',                        COUNT(*)          FROM DIM_ROL               UNION ALL
SELECT 'DIM_FECHA',                      COUNT(*)          FROM DIM_FECHA             UNION ALL
SELECT 'DIM_ESTADO_ASIGNACION',          COUNT(*)          FROM DIM_ESTADO_ASIGNACION UNION ALL
SELECT 'DIM_CALIDAD_FECHA',              COUNT(*)          FROM DIM_CALIDAD_FECHA     UNION ALL
SELECT 'DIM_EQUIPO',                     COUNT(*)          FROM DIM_EQUIPO            UNION ALL
SELECT 'DIM_HABILIDAD',                  COUNT(*)          FROM DIM_HABILIDAD         UNION ALL
SELECT 'DIM_DEPARTAMENTO',               COUNT(*)          FROM DIM_DEPARTAMENTO;
```

Resultado esperado: 31, 123, 1529, 108, 12, 55, 9498, 5, 5, 123, 71, 7.

### 1.4 Consulta de integridad referencial

Cada renglón cuenta las llaves foráneas "huérfanas" (sin pareja en su dimensión). **Todas deben dar 0.**

```sql
SELECT 'asig -> colaborador' AS relacion, COUNT(*) AS huerfanos
FROM HECHOS_ASIGNACION h LEFT JOIN DIM_COLABORADOR d ON h.id_colaborador = d.id_colaborador
WHERE d.id_colaborador IS NULL
UNION ALL
SELECT 'asig -> proyecto', COUNT(*)
FROM HECHOS_ASIGNACION h LEFT JOIN DIM_PROYECTO d ON h.id_proyecto = d.id_proyecto
WHERE d.id_proyecto IS NULL
UNION ALL
SELECT 'asig -> rol', COUNT(*)
FROM HECHOS_ASIGNACION h LEFT JOIN DIM_ROL d ON h.codigo_rol = d.codigo_rol
WHERE d.codigo_rol IS NULL
UNION ALL
SELECT 'asig -> estado', COUNT(*)
FROM HECHOS_ASIGNACION h LEFT JOIN DIM_ESTADO_ASIGNACION d ON h.id_estado = d.id_estado
WHERE d.id_estado IS NULL
UNION ALL
SELECT 'asig -> calidad fecha', COUNT(*)
FROM HECHOS_ASIGNACION h LEFT JOIN DIM_CALIDAD_FECHA d ON h.id_calidad_fecha = d.id_calidad_fecha
WHERE d.id_calidad_fecha IS NULL
UNION ALL
SELECT 'asig -> fecha inicio', COUNT(*)
FROM HECHOS_ASIGNACION h LEFT JOIN DIM_FECHA d ON h.id_fecha_inicio = d.id_fecha
WHERE d.id_fecha IS NULL
UNION ALL
SELECT 'asig -> fecha fin', COUNT(*)
FROM HECHOS_ASIGNACION h LEFT JOIN DIM_FECHA d ON h.id_fecha_fin = d.id_fecha
WHERE d.id_fecha IS NULL
UNION ALL
SELECT 'equipo -> DIM_EQUIPO', COUNT(*)
FROM HECHOS_EQUIPO h LEFT JOIN DIM_EQUIPO d ON h.codigo_activo = d.codigo_activo
WHERE d.codigo_activo IS NULL
UNION ALL
SELECT 'equipo -> colaborador', COUNT(*)
FROM HECHOS_EQUIPO h LEFT JOIN DIM_COLABORADOR d ON h.id_colaborador = d.id_colaborador
WHERE d.id_colaborador IS NULL
UNION ALL
SELECT 'habilidad -> DIM_HABILIDAD', COUNT(*)
FROM HECHOS_HABILIDAD h LEFT JOIN DIM_HABILIDAD d ON h.codigo_habilidad = d.codigo_habilidad
WHERE d.codigo_habilidad IS NULL
UNION ALL
SELECT 'habilidad -> colaborador', COUNT(*)
FROM HECHOS_HABILIDAD h LEFT JOIN DIM_COLABORADOR d ON h.id_colaborador = d.id_colaborador
WHERE d.id_colaborador IS NULL
UNION ALL
SELECT 'colaborador -> departamento', COUNT(*)
FROM DIM_COLABORADOR c LEFT JOIN DIM_DEPARTAMENTO d ON c.codigo_departamento = d.codigo_departamento
WHERE d.codigo_departamento IS NULL;
```

Complemento: unicidad de llaves primarias (debe regresar 0 filas).

```sql
SELECT id_colaborador, COUNT(*) FROM DIM_COLABORADOR GROUP BY id_colaborador HAVING COUNT(*) > 1;
-- Repetir con id_proyecto, codigo_rol, id_fecha, id_estado, id_calidad_fecha,
-- codigo_activo, codigo_habilidad y codigo_departamento en su dimensión.
```

> El script `scripts/diegoOT_construir_modelo_powerbi.py` ejecuta estas mismas validaciones con `assert` antes de exportar. Si una llave no es única o una FK queda huérfana, el script se detiene.

---

## 2. Paso 2 · Conexión de Power BI a los datos

### 2.1 Ruta usada: Excel en OneDrive con Power BI Service

1. Se exportaron las 12 tablas a **`diegoOT_modelo_OTC_PowerBI.xlsx`**, una hoja por tabla con el mismo nombre que en `otc_dw`.
2. Se subió el archivo al **OneDrive del Tec** (cuenta institucional).
3. En **Power BI Service** (app.powerbi.com):
   1. **My workspace → New item → Semantic model**.
   2. Elegir **Excel** como origen.
   3. **Browse OneDrive** y seleccionar `diegoOT_modelo_OTC_PowerBI.xlsx`.
   4. En el navegador, marcar las **12 hojas**.
   5. Clic en **Transform data** para revisar tipos en Power Query (ver sección 4).
   6. Elegir **Create a semantic model only**.
   7. Nombrar el modelo **`otc_dw OT Consulting`**.
4. Como el archivo vive en OneDrive, el modelo puede refrescarse sin gateway.

### 2.2 Alternativa: conexión directa a MySQL con Power BI Desktop

1. **Get data → MySQL database**.
2. **Server:** el host del servidor MySQL. **Database:** `otc_dw`.
3. Autenticación con el usuario de base de datos y seleccionar las 12 tablas.
4. Modo **Import** (recomendado por el tamaño del modelo).
5. Si se publica en Service y se quiere refresco programado, se necesita un **on-premises data gateway**, porque el servidor MySQL no es un origen en la nube.

| Criterio | Excel en OneDrive | MySQL directo |
|---|---|---|
| Requiere gateway | No | Sí, para refrescar en Service |
| Query folding | No (archivo) | Sí (se traduce a SQL) |
| Fuente de verdad | Copia exportada | Base `otc_dw` en vivo |
| Uso en esta entrega | Principal | Alternativa documentada |

---

## 3. Modelo y relaciones

### 3.1 Relaciones del modelo

Todas las relaciones son **muchos a uno (\*:1)**: muchas filas del hecho (o de la dimensión hija) apuntan a una fila de la dimensión. La **dirección de filtro es simple**: la dimensión filtra al hecho, nunca al revés. Así se evitan ambigüedades entre los tres hechos.

**Relaciones definidas explícitamente en el TMDL** (`diegoOT_modelo_relaciones_medidas.tmdl`):

| # | Desde (muchos) | Hacia (uno) | Estado | Nota |
|---|---|---|---|---|
| 1 | `HECHOS_ASIGNACION[codigo_rol]` | `DIM_ROL[codigo_rol]` | Activa | Rol efectivo de la asignación |
| 2 | `HECHOS_ASIGNACION[id_fecha_inicio]` | `DIM_FECHA[id_fecha]` | **Activa** | Fecha por defecto del hecho |
| 3 | `HECHOS_ASIGNACION[id_fecha_fin]` | `DIM_FECHA[id_fecha]` | **Inactiva** | Se usa con `USERELATIONSHIP` |
| 4 | `HECHOS_EQUIPO[codigo_activo]` | `DIM_EQUIPO[codigo_activo]` | Activa | Atributos del equipo |
| 5 | `HECHOS_HABILIDAD[codigo_habilidad]` | `DIM_HABILIDAD[codigo_habilidad]` | Activa | Catálogo de habilidades |
| 6 | `DIM_COLABORADOR[codigo_departamento]` | `DIM_DEPARTAMENTO[codigo_departamento]` | Activa | Copo de nieve ligero |

**Relaciones autodetectadas por nombre de llave** (Power BI las crea al cargar; verificar en la vista de modelo):

| # | Desde (muchos) | Hacia (uno) |
|---|---|---|
| 7 | `HECHOS_ASIGNACION[id_colaborador]` | `DIM_COLABORADOR[id_colaborador]` |
| 8 | `HECHOS_ASIGNACION[id_proyecto]` | `DIM_PROYECTO[id_proyecto]` |
| 9 | `HECHOS_ASIGNACION[id_estado]` | `DIM_ESTADO_ASIGNACION[id_estado]` |
| 10 | `HECHOS_ASIGNACION[id_calidad_fecha]` | `DIM_CALIDAD_FECHA[id_calidad_fecha]` |
| 11 | `HECHOS_EQUIPO[id_colaborador]` | `DIM_COLABORADOR[id_colaborador]` |
| 12 | `HECHOS_HABILIDAD[id_colaborador]` | `DIM_COLABORADOR[id_colaborador]` |

### 3.2 Por qué una relación de fecha inactiva

Power BI solo permite **una ruta activa** entre dos tablas. `HECHOS_ASIGNACION` tiene dos fechas (inicio y fin), así que el inicio queda activo y el fin inactivo. Para analizar por fecha de fin se activa en la medida:

```dax
Asignaciones por fecha fin =
CALCULATE (
    [Asignaciones],
    USERELATIONSHIP ( HECHOS_ASIGNACION[id_fecha_fin], DIM_FECHA[id_fecha] )
)
```

### 3.3 Diagrama lógico

```
                 DIM_ROL   DIM_FECHA (inicio activa / fin inactiva)
                     \       /
DIM_ESTADO_ASIG ── HECHOS_ASIGNACION ── DIM_PROYECTO
DIM_CALIDAD_FECHA ─/        |
                            |
DIM_DEPARTAMENTO ── DIM_COLABORADOR ── HECHOS_EQUIPO ── DIM_EQUIPO
                            |
                     HECHOS_HABILIDAD ── DIM_HABILIDAD
```

---

## 4. Paso 8 · Power Query (transformaciones M)

### 4.1 Pasos aplicados a cada tabla

| Paso en Power Query | Función M | Qué hace |
|---|---|---|
| Origen | `Excel.Workbook(Web.Contents(url), null, true)` | Abre el libro de OneDrive |
| Navegación | `Source{[Item = "DIM_ROL", Kind = "Sheet"]}[Data]` | Selecciona la hoja de la tabla |
| Encabezados promovidos | `Table.PromoteHeaders(..., [PromoteAllScalars = true])` | Usa la primera fila como nombres de columna |
| Tipos cambiados | `Table.TransformColumnTypes(...)` | Asigna texto, entero, decimal o fecha a cada columna |

Las transformaciones de negocio (miembros desconocidos, banderas 1/0, rango de antigüedad, situación del proyecto, confiabilidad de fechas) se hicieron **antes**, en el script de Python, para que Power Query solo cargue y tipifique.

### 4.2 Código M de ejemplo: `DIM_ROL`

```m
let
    Source = Excel.Workbook(
        Web.Contents("https://<onedrive-tec>/Documents/diegoOT_modelo_OTC_PowerBI.xlsx"),
        null, true),
    Hoja = Source{[Item = "DIM_ROL", Kind = "Sheet"]}[Data],
    #"Encabezados promovidos" = Table.PromoteHeaders(Hoja, [PromoteAllScalars = true]),
    #"Tipos cambiados" = Table.TransformColumnTypes(#"Encabezados promovidos", {
        {"codigo_rol", type text},
        {"rol", type text},
        {"nivel", type text},
        {"familia_puesto", type text},
        {"codigo_departamento", type text},
        {"departamento", type text}
    })
in
    #"Tipos cambiados"
```

### 4.3 Equivalente en SQL

```sql
SELECT
    CAST(codigo_rol          AS CHAR(10))  AS codigo_rol,
    CAST(rol                 AS CHAR(120)) AS rol,
    CAST(nivel               AS CHAR(40))  AS nivel,
    CAST(familia_puesto      AS CHAR(60))  AS familia_puesto,
    CAST(codigo_departamento AS CHAR(10))  AS codigo_departamento,
    CAST(departamento        AS CHAR(80))  AS departamento
FROM otc_dw.DIM_ROL;
```

### 4.4 Equivalencias Power Query a SQL

| Paso de Power Query | Equivalente SQL |
|---|---|
| Filtrar filas | `WHERE` |
| Quitar columnas / elegir columnas | `SELECT col1, col2, ...` (lista explícita) |
| Cambiar tipo | `CAST(col AS tipo)` |
| Combinar consultas (Merge) | `JOIN` (`LEFT JOIN`, `INNER JOIN`) |
| Agrupar por | `GROUP BY` con `SUM`, `COUNT`, `AVG` |
| Anexar consultas (Append) | `UNION ALL` |
| Columna condicional | `CASE WHEN ... THEN ... ELSE ... END` |
| Quitar duplicados | `SELECT DISTINCT` |
| Ordenar | `ORDER BY` |
| Reemplazar valores nulos | `COALESCE(col, 'valor')` |

### 4.5 Query folding

Cuando la fuente es una **base de datos** (por ejemplo MySQL `otc_dw`), Power Query hace **query folding**: traduce los pasos M a una sola consulta SQL y la ejecuta en el servidor. Así, filtrar, quitar columnas o agrupar no trae datos de más a Power BI. Para comprobarlo, clic derecho sobre un paso y **View Native Query**: si está disponible, el paso se plegó a SQL. Con un origen Excel, como en esta entrega, no hay plegado y Power Query procesa todo en memoria. Con 12 tablas pequeñas el impacto es mínimo.

---

## 5. Paso 3 · Medidas DAX por pregunta de análisis

Todas las medidas viven en la tabla `HECHOS_ASIGNACION`, organizadas en carpetas de visualización (`displayFolder`) P1 a P11. El código completo está en `diegoOT_medidas_DAX.txt` y listo para pegar en `diegoOT_modelo_relaciones_medidas.tmdl` y `diegoOT_medidas_listas.tmdl` (vista TMDL de Power BI Desktop).

### 5.1 Mapa de preguntas y medidas

| Pregunta | Tema | Medidas principales | Resultado |
|---|---|---|---|
| P1 | Utilización y banca | Colaboradores activos, Activos asignados, Tasa de utilización, Activos en banca, Brecha a meta | 75 · 30 · 40.0 % · 45 · 34 |
| P2 | Vencimientos | Asignaciones, Asignaciones vencidas, Por vencer 90 días, Personas libres al vencer, % fechas confiables | 31 asignaciones · 3 vencidas · 7 personas libres al vencer |
| P3 | Proyectos | Proyectos en curso, En curso sin personal, % sin cobertura, Proyectos vencidos, Proyectos sin PM | 7 en curso · 4 sin personal · 57 % · 2 vencidos |
| P4 | Costo por hora | Costo hora promedio, Costo hora mediana | $349.9 · $329.1 |
| P5 | Costo por proyecto y cliente | Costo mensual asignado, Personas asignadas, % costo en proyecto comodín | $1,924,710.62 · 65.9 % |
| P6 | Costo de la banca | Costo mensual banca, Nómina activa, Peso de la banca, Costo anual banca | ≈ $2 M · ≈ $4 M · 50.9 % · ≈ $24 M |
| P7 | Habilidades | Personas nivel 3+, Expertos activos, Habilidades con < 2 expertos, sin nadie nivel 3+ | 11 · 6 |
| P8 | Banca con perfil | Banca con matriz confiable, Costo persona en banca | Tabla de 45 personas |
| P9 | Bajas | Bajas, Bajas sin fecha | 32 |
| P10 | Expediente de RH | Expedientes completos, % expedientes completos, Contratos pendientes | 55 % · 61 |
| P11 | Equipos | Equipos, a nombre de bajas, por recuperar, Valor por recuperar | 9 · $40,693 |

### 5.2 Código de las medidas principales

**P1 · Utilización y brecha a meta**

```dax
Colaboradores activos =
CALCULATE ( COUNTROWS ( DIM_COLABORADOR ), DIM_COLABORADOR[es_activo] = 1 )

Activos asignados =
CALCULATE ( COUNTROWS ( DIM_COLABORADOR ),
    DIM_COLABORADOR[es_activo] = 1, DIM_COLABORADOR[tiene_asignacion] = 1 )

Tasa de utilizacion =
DIVIDE ( [Activos asignados], [Colaboradores activos] )          -- 0.0 %, meta >= 85 %

Activos en banca =
CALCULATE ( COUNTROWS ( DIM_COLABORADOR ),
    DIM_COLABORADOR[es_activo] = 1, DIM_COLABORADOR[en_banca] = 1 ) + 0

Brecha a meta (personas) =
ROUNDUP ( 0.85 * [Colaboradores activos], 0 ) - [Activos asignados]
```

**P2 · Vencimientos**

```dax
Asignaciones vencidas =
CALCULATE ( COUNTROWS ( HECHOS_ASIGNACION ),
    DIM_ESTADO_ASIGNACION[estado_vigencia] = "VENCIDA" ) + 0

Personas libres al vencer =
CALCULATE ( DISTINCTCOUNT ( HECHOS_ASIGNACION[id_colaborador] ),
    DIM_ESTADO_ASIGNACION[persona_libre_al_vencer] = "SÍ" ) + 0
```

**P3 · Cobertura de proyectos**

```dax
En curso sin personal =
CALCULATE ( COUNTROWS ( DIM_PROYECTO ),
    DIM_PROYECTO[es_en_curso] = 1, DIM_PROYECTO[sin_personal] = 1 ) + 0

% proyectos sin cobertura =
DIVIDE ( [En curso sin personal], [Proyectos en curso] )          -- meta 0 %
```

**P4 y P5 · Costos**

```dax
Costo hora promedio =
CALCULATE ( AVERAGE ( DIM_COLABORADOR[costo_hora] ), DIM_COLABORADOR[es_activo] = 1 )

Costo mensual asignado =
SUM ( HECHOS_ASIGNACION[costo_mensual_asignado] ) + 0

% costo en proyecto comodin =
DIVIDE (
    CALCULATE ( [Costo mensual asignado], DIM_PROYECTO[proyecto_comodin] = 1 ),
    CALCULATE ( [Costo mensual asignado], ALL ( DIM_PROYECTO ) )
)
```

**P6 · Costo de la banca**

```dax
Costo mensual banca = SUM ( DIM_COLABORADOR[costo_mensual_banca] ) + 0

Nomina activa =
CALCULATE ( SUM ( DIM_COLABORADOR[costo_mensual] ), DIM_COLABORADOR[es_activo] = 1 )

Peso de la banca = DIVIDE ( [Costo mensual banca], [Nomina activa] )   -- meta <= 10 %

Costo anual banca = [Costo mensual banca] * 12
```

**P7 · Habilidades en riesgo** (la medida itera habilidad por habilidad)

```dax
Personas nivel 3+ =
CALCULATE ( SUM ( HECHOS_HABILIDAD[es_nivel3plus] ), HECHOS_HABILIDAD[es_activo] = 1 ) + 0

Habilidades con menos de 2 expertos =
COUNTROWS ( FILTER ( VALUES ( DIM_HABILIDAD[codigo_habilidad] ), [Personas nivel 3+] < 2 ) ) + 0

Habilidades sin nadie nivel 3+ =
COUNTROWS ( FILTER ( VALUES ( DIM_HABILIDAD[codigo_habilidad] ), [Personas nivel 3+] = 0 ) ) + 0
```

**P9, P10 y P11 · RH y activos**

```dax
Bajas =
CALCULATE ( COUNTROWS ( DIM_COLABORADOR ), DIM_COLABORADOR[estatus_corte] = "BAJA" ) + 0

% expedientes completos =
DIVIDE ( [Expedientes completos], [Colaboradores activos] )       -- meta 100 %

Contratos pendientes =
CALCULATE ( COUNTROWS ( DIM_COLABORADOR ),
    DIM_COLABORADOR[es_activo] = 1, DIM_COLABORADOR[contrato_estatus] = "PENDIENTE" ) + 0

Equipos por recuperar = SUM ( HECHOS_EQUIPO[por_recuperar] ) + 0

Valor por recuperar  = SUM ( HECHOS_EQUIPO[valor_por_recuperar] ) + 0
```

**Semáforos y títulos dinámicos** (formato condicional por valor de campo)

```dax
Color utilizacion =
IF ( [Tasa de utilizacion] >= 0.85, "#2E7D32",
    IF ( [Tasa de utilizacion] >= 0.70, "#F9A825", "#C62828" ) )

Titulo utilizacion =
"Utilización " & FORMAT ( [Tasa de utilizacion], "0%" ) & " vs meta 85%: faltan "
    & [Brecha a meta (personas)] & " personas por asignar"
```

**Medidas auxiliares para listas** (`diegoOT_medidas_listas.tmdl`): `Costo persona en banca`, `Dias para fin`, `Costo asignacion vencida`, `Proyecto en riesgo`, `Expertos (habilidad en riesgo)` y `Docs pendientes`. Sirven como filtro de nivel visual (por ejemplo "Proyecto en riesgo no está en blanco") para que las tablas muestren solo los casos relevantes.

> Buena práctica aplicada: el `+ 0` hace que una medida muestre 0 en lugar de vacío cuando no hay filas, y `DIVIDE` evita errores de división entre cero.

---

## 6. Paso 4 · Tableros (4 páginas, lienzo 1920 × 1080)

**Configuración general:** Formato de página → Tamaño de lienzo personalizado 1920 × 1080. Banda superior con título y fecha de corte, fila de tarjetas de KPI, cuerpo con gráficos y una tabla de detalle. Paleta: verde `#2E7D32` en meta, ámbar `#F9A825` en alerta, rojo `#C62828` fuera de meta.

### Página 1 · Utilización y banca

| Visual | Campos / medidas | Valor o lectura |
|---|---|---|
| Tarjeta múltiple | Colaboradores activos · Activos asignados · Tasa de utilización · Activos en banca · Costo mensual banca · Peso de la banca | 75 · 30 · **40.0 %** · 45 · ≈ $2 M · **50.9 %** |
| Medidor (gauge) | Valor: Tasa de utilización · Destino: Meta utilización (85 %) · Máximo: 1 | Aguja en 40 %, lejos de la meta |
| Barras horizontales P6 | Eje: `DIM_COLABORADOR[tipo_banca]` · Valor: Costo mensual banca | Costo de la banca por tipo |
| Barras horizontales P1 | Eje: `DIM_COLABORADOR[familia_puesto]` · Valor: Activos en banca | Personas en banca por familia de puesto |
| Tabla P8 | nombre, puesto, familia_puesto, ubicacion, top_habilidades, Costo persona en banca | Perfil de las personas en banca, listo para asignarlas |
| Segmentador | `DIM_COLABORADOR[ubicacion]` | Filtra toda la página |

Opcional (la medida ya existe en el modelo; puedes usarla como título dinámico del medidor): medida `Titulo utilizacion` ("Utilización 40% vs meta 85%: faltan 34 personas por asignar").

### Página 2 · Proyectos y vencimientos

| Visual | Campos / medidas | Valor o lectura |
|---|---|---|
| Tarjetas | Proyectos en curso · En curso sin personal · % proyectos sin cobertura · Proyectos vencidos · Asignaciones vencidas · Personas libres al vencer | 7 · **4** · **57 %** · 2 · **3** · 7 |
| Barras P5 | Eje: `DIM_PROYECTO[cliente]` · Valor: Costo mensual asignado | **METALSA** concentra la mayor parte del costo asignado |
| Dona P2 | Leyenda: `DIM_ESTADO_ASIGNACION[estado_vigencia]` (orden por `orden_vigencia`) · Valor: Asignaciones | 31 asignaciones por estado de vigencia |
| Tabla P3 | cliente, proyecto, pm_otc, situacion_proyecto · Filtro: Proyecto en riesgo no vacío | **5 proyectos en riesgo** (en curso sin personal o vencidos) |

### Página 3 · Costos

| Visual | Campos / medidas | Valor o lectura |
|---|---|---|
| Tarjetas | Costo hora promedio · Costo hora mediana · Nómina activa · Costo mensual asignado · Costo anual banca · % costo en proyecto comodín | **$349.9** · $329.1 · ≈ $4 M/mes · ≈ $2 M ($1,924,710.62) · **≈ $24 M** · **65.9 %** |
| Barras | Eje: `DIM_PROYECTO[proyecto]` · Valor: Costo mensual asignado | **ASIGNACIÓN INDEFINIDA** es el proyecto con más costo |
| Columnas | Eje: `DIM_ROL[familia_puesto]` · Valor: Costo hora promedio | **Gestión de proyectos** es la familia más cara por hora |
| Columnas | Eje: `DIM_COLABORADOR[rango_antiguedad]` · Valor: Nómina activa | Nómina por rango de antigüedad (< 1 año a 10+ años) |
| Barras | Eje: `DIM_COLABORADOR[familia_puesto]` · Valor: Costo mensual banca | **Consultoría** es la familia con mayor costo de banca |

### Página 4 · Talento, RH y equipos

| Visual | Campos / medidas | Valor o lectura |
|---|---|---|
| Tarjetas | Habilidades con < 2 expertos · Sin nadie nivel 3+ · % expedientes completos · Contratos pendientes · Bajas · Equipos por recuperar · Valor por recuperar | **11** · **6** · **55 %** · **61** · 32 · **9** · **$41 K ($40,693)** |
| Tabla P7 | `DIM_HABILIDAD[tecnologia]`, `habilidad_corta`, Expertos (habilidad en riesgo) | Habilidades con menos de 2 personas de nivel 3+ |
| Columnas P9 | Eje: `DIM_COLABORADOR[anio_mes_baja]` · Valor: Bajas | Bajas por mes; las bajas sin fecha aparecen como **"(Blank)"** |
| Tabla P11 | `DIM_EQUIPO[descripcion]`, `marca`, `serie`, `DIM_COLABORADOR[nombre]`, Valor por recuperar · Filtro: por_recuperar = 1 | 9 equipos a nombre de bajas |
| Barras P10 | Eje: `DIM_COLABORADOR[familia_puesto]` · Valor: % expedientes completos | Familias con expedientes de RH incompletos |

---

## 7. Paso 5 · Historia (storytelling en 4 actos)

Cada acto corresponde a una página. Para recorrerlas se agrega un **navegador de páginas** (Insertar → Botones → Navegador → Navegador de páginas) en la banda superior de las cuatro páginas. En modo lectura, la historia se cuenta clic a clic.

| Acto | Página | Mensaje | Dato ancla |
|---|---|---|---|
| 1 · El problema | Utilización y banca | OT Consulting paga a mucha gente que no está facturando | **40 %** de utilización contra meta de **85 %**. La banca pesa **51 %** de la nómina activa |
| 2 · La causa | Proyectos y vencimientos | No es falta de trabajo: hay proyectos abiertos sin gente y asignaciones mal cerradas | **4 de 7** proyectos en curso sin personal (57 %). **3** asignaciones vencidas y **7** personas que quedan libres al vencer |
| 3 · El impacto | Costos | La banca es el gasto más grande que no genera ingreso y el costo asignado no se puede rastrear al cliente | **≈ $24 M** anuales de banca. **66 %** del costo asignado está en el proyecto comodín "ASIGNACIÓN INDEFINIDA" |
| 4 · Riesgos y qué hacer | Talento, RH y equipos | Además del costo hay riesgos de conocimiento, cumplimiento y activos | **11** habilidades con < 2 expertos, **45 %** de expedientes incompletos, **61** contratos pendientes, **9** equipos por recuperar ($40,693) |

**Guion breve para la presentación:**

> "Hoy solo 30 de nuestros 75 colaboradores activos están asignados: 40 % de utilización frente a una meta de 85 %. Los 45 en banca representan la mitad de la nómina activa. Esto no se debe a falta de demanda: 4 de los 7 proyectos en curso no tienen personal asignado y 3 asignaciones siguen abiertas aunque ya vencieron. El resultado son cerca de 24 millones de pesos al año en banca, y dos terceras partes del costo asignado están en un proyecto comodín que no podemos facturar a un cliente específico. Detrás de esto hay riesgos de talento (11 habilidades dependen de una sola persona o de nadie), de RH (casi la mitad de los expedientes incompletos) y de activos (9 equipos con exempleados). Proponemos seis acciones concretas para cerrar la brecha."

---

## 8. Paso 6 · Publicación y entrega del enlace (lo hace Diego)

> **"Publish to web" (Archivo → Insertar informe → Publicar en la web) no se recomienda.** Genera un enlace público sin autenticación, y en las cuentas del Tec suele estar **bloqueado por el administrador del tenant**. Además expondría datos de nómina y personas.

### Pasos recomendados (compartir dentro de la organización)

1. En Power BI Desktop: **Archivo → Publicar → Publicar en Power BI** y elegir **My workspace**. Si el informe se construyó en Service, guardarlo en My workspace.
2. Abrir el informe en **app.powerbi.com**.
3. Clic en **Share** (Compartir) en la barra superior.
4. En la configuración del vínculo elegir:
   - **People in your organization (Tecnológico de Monterrey)** para que cualquier cuenta del Tec lo abra, o
   - **Specific people** y escribir el correo institucional de la profesora.
5. Dejar marcado **Allow recipients to share** solo si hace falta. No dar permiso de compilación (build) si no es necesario.
6. Clic en **Copy link**.
7. Comprobar el vínculo en una ventana de incógnito con otra cuenta del Tec, si es posible.

### Qué entregar

| Elemento | Contenido |
|---|---|
| Enlace | El link de **Share → Copy link** del informe (formato `https://app.powerbi.com/links/...`) |
| Respaldo | Archivo `.pbix` (si se usó Desktop) o capturas de las 4 páginas |
| Documentación | Esta guía y `diegoOT_medidas_DAX.txt` |

> Nota: compartir desde My workspace puede requerir licencia **Power BI Pro** (incluida en muchas cuentas educativas) tanto para quien comparte como para quien recibe. Si la profesora no puede abrirlo, la alternativa es exportar a PDF (**Export → PDF**) y adjuntarlo junto con el enlace.

---

## 9. Paso 7 · Conclusiones preliminares y recomendaciones

### 9.1 Conclusiones

1. **Utilización crítica.** 40.0 % (30 de 75 activos) frente a una meta de 85 %. La brecha es de **ROUNDUP(0.85 × 75) = 64 personas asignadas; hoy hay 30, faltan 34**.
2. **La banca es el principal costo improductivo.** 45 personas en banca cuestan ≈ $2 M al mes (≈ $24 M al año), el **50.9 %** de la nómina activa (≈ $4 M), contra una meta de 10 %. Consultoría es la familia con mayor costo de banca.
3. **Demanda no cubierta.** 4 de 7 proyectos en curso (57 %) no tienen personal, mientras hay consultores disponibles. Hay además 2 proyectos vencidos, 5 proyectos en riesgo en total, 3 asignaciones vencidas y 7 personas que quedan libres al vencer.
4. **Costo no trazable.** El 65.9 % del costo mensual asignado ($1,924,710.62) está en el proyecto comodín "ASIGNACIÓN INDEFINIDA". METALSA concentra el costo entre los clientes identificados.
5. **Estructura de costos.** Costo hora promedio $349.9 (mediana $329.1). Gestión de proyectos es la familia más cara por hora.
6. **Riesgos de talento, RH y activos.** 11 habilidades con menos de 2 personas de nivel 3+ (6 sin nadie), solo 55 % de expedientes completos, 61 contratos pendientes, 32 bajas (algunas sin fecha registrada) y 9 equipos por recuperar con valor de $40,693.

### 9.2 Recomendaciones accionables

| # | Acción | Responsable sugerido | Indicador de seguimiento |
|---|---|---|---|
| 1 | **Asignar banca de Consultoría a los 4 proyectos en curso sin personal**, usando la tabla P8 (perfil, ubicación, top habilidades) para emparejar personas con proyectos | Dirección de operaciones / PMs | En curso sin personal → 0; Tasa de utilización ↑ hacia 85 % |
| 2 | **Cerrar o renovar las 3 asignaciones vencidas** y planear con anticipación la reubicación de las 7 personas que quedan libres al vencer | PMs | Asignaciones vencidas → 0 |
| 3 | **Depurar el proyecto comodín "ASIGNACIÓN INDEFINIDA"**: reclasificar cada asignación a su cliente y proyecto real | Finanzas + PMs | % costo en proyecto comodín: 65.9 % → < 10 % |
| 4 | **Plan de mentoría y certificación para las 11 habilidades con < 2 expertos**, empezando por las 6 sin nadie de nivel 3+, con personas de la banca como aprendices | Talento / Capacitación | Habilidades con < 2 expertos → 0 |
| 5 | **Recuperar los 9 equipos a nombre de bajas ($40,693)** e integrar la entrega del equipo al proceso de baja | TI / Administración | Equipos por recuperar → 0 |
| 6 | **Completar el 45 % de expedientes faltantes, regularizar los 61 contratos pendientes y capturar las fechas de baja faltantes** | Recursos Humanos | % expedientes completos → 100 %; Contratos pendientes → 0; Bajas sin fecha → 0 |

**Meta de corto plazo:** asignar 34 personas adicionales lleva la utilización de 40 % a 85 % y reduce de forma proporcional los ≈ $24 M anuales de banca.

---

## 10. Anexo · Archivos entregados

Carpeta: `/mnt/project-files/otc-reto-powerbi/`

| Archivo | Descripción |
|---|---|
| `datos/HECHOS_ASIGNACION.csv` | Hecho de asignaciones (31 filas) |
| `datos/HECHOS_EQUIPO.csv` | Hecho de equipos (123 filas) |
| `datos/HECHOS_HABILIDAD.csv` | Hecho de matriz de habilidades (1,529 filas) |
| `datos/DIM_COLABORADOR.csv` | Dimensión colaborador (108 filas) |
| `datos/DIM_PROYECTO.csv` | Dimensión proyecto (12 filas) |
| `datos/DIM_ROL.csv` | Dimensión rol (55 filas) |
| `datos/DIM_FECHA.csv` | Dimensión fecha (9,498 filas) |
| `datos/DIM_ESTADO_ASIGNACION.csv` | Dimensión estado de asignación (5 filas) |
| `datos/DIM_CALIDAD_FECHA.csv` | Dimensión calidad de fecha (5 filas) |
| `datos/DIM_EQUIPO.csv` | Dimensión equipo (123 filas) |
| `datos/DIM_HABILIDAD.csv` | Dimensión habilidad (71 filas) |
| `datos/DIM_DEPARTAMENTO.csv` | Dimensión departamento (7 filas) |
| `diegoOT_modelo_OTC_PowerBI.xlsx` | Las 12 tablas, una hoja por tabla (origen del modelo en OneDrive) |
| `diegoOT_medidas_DAX.txt` | Todas las medidas DAX comentadas por pregunta P1 a P11 |
| `diegoOT_modelo_relaciones_medidas.tmdl` | Script TMDL: 6 relaciones y medidas con formato y carpetas |
| `diegoOT_tablas_texto.tmdl` | Script TMDL: definición de tablas y particiones M (Power Query) |
| `diegoOT_medidas_listas.tmdl` | Script TMDL: medidas auxiliares para tablas de detalle |
| `scripts/diegoOT_construir_modelo_powerbi.py` | Script Python que construye el modelo, valida la integridad y exporta CSV y XLSX |
| `diegoOT_guia_tablero_powerbi.md` | Esta guía |
