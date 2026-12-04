# Reto OT Consulting · Solución analítica para la toma de decisiones

Grupo 301 · Tecnológico de Monterrey · Socio formador: OT Consulting · Datos con corte al 17 de noviembre de 2026

**Equipo:** Ana Sofía López Martínez (A01646849) · Alexis Arrazola Jimenez (A01664015) · Diego Pérez Sánchez (A01236912) · David Everardo Dix Cedeño (A00841458) · Daniela Martinez Sauceda (A00838718)

## Documento para el socio formador
**[Propuesta de solución del equipo (PDF)](Propuesta_de_Solucion_Equipo_OT_Consulting.pdf)** ([Word editable](Propuesta_de_Solucion_Equipo_OT_Consulting.docx)): explica la propuesta en general y enlaza a cada apartado de este repositorio.

## Propuesta en tres líneas
OT Consulting paga más a gente sin proyecto ($1.99 M al mes, 50.9% de la nómina activa) que a gente asignada, y 4 de 7 proyectos en curso no tienen personal. Proponemos **gestionar la banca como un inventario que cuesta**: un almacén dimensional (Kimball) y un tablero para **ver**, herramientas de staffing y pronóstico para **decidir**, y reglas de captura y alertas para **sostener**. La solución incluye un tablero en Power BI, una solución en Python y la aplicación web OTC Indicadores.

## Contenido por etapa (CRISP-DM)
| Etapa | Contenido |
| --- | --- |
| [Etapa1](Etapa1/) · Justificación y planeación | Objetivo, contexto de OT Consulting, hipótesis de necesidades y plan del reto. |
| [Etapa2](Etapa2/) · Análisis y exploración de los datos | Documento del equipo. Los notebooks de exploración y el respaldo JSON sin credenciales están en la raíz: [notebook individual](diegoOT_EDA_individual.ipynb), [notebook de equipo](diegoOT_EDA_equipo.ipynb), [respaldo JSON](diegoOT_backup_2026-11-17_sin_credenciales.json). |
| [Etapa3](Etapa3/) · Tratamiento y acondicionamiento | Código en Python y SQL, tablas acondicionadas, bitácora de 37 correcciones, 25 validaciones y metadata. Versión del equipo en [Etapa3/equipo](Etapa3/equipo/). |
| [Etapa4](Etapa4/) · Modelo dimensional lógico | Modelo en estrella con HECHOS_ASIGNACION y seis dimensiones (Kimball). |
| [Etapa5](Etapa5/) · Modelo físico y mecanismos de análisis | [Scripts SQL del almacén otc_dw](Etapa5/sql/), [tablero y documentación de Power BI](Etapa5/powerbi/), [aplicación web OTC Indicadores](Etapa5/pagina-otc-indicadores/) y documentos de equipo. |
| [Reporte_Final](Reporte_Final/) | Reporte ejecutivo individual de Diego Pérez Sánchez (PDF y Word). |

**Aplicación publicada:** [otc-indicadores.vercel.app](https://otc-indicadores.vercel.app)

No se publican contraseñas ni datos personales sensibles; los datos de ejemplo del CRM están marcados como ficticios.
