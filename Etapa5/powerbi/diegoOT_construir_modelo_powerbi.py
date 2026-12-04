"""
Construye el modelo dimensional del Reto OTC (otc_dw, constelación de 12 tablas)
para Power BI a partir de las tablas acondicionadas de la Etapa 3.

Entrada : ../otc-reto-etapa3/csv_entrega/*.csv  (corte 17-nov-2026)
Salida  : ../datos/*.csv  y  ../diegoOT_modelo_OTC_PowerBI.xlsx (una hoja por tabla)

Uso: python diegoOT_construir_modelo_powerbi.py
"""
from pathlib import Path
import pandas as pd

BASE = Path(__file__).resolve().parents[1]
SRC = BASE.parent / "otc-reto-etapa3" / "csv_entrega"
OUT = BASE / "datos"
OUT.mkdir(exist_ok=True)
CORTE = pd.Timestamp("2026-11-17")
FECHA_DESC = 19000101  # miembro "fecha desconocida"

rd = lambda f: pd.read_csv(SRC / f"{f}.csv", encoding="utf-8-sig")
col, asg, pro = rd("colaboradores"), rd("asignaciones"), rd("proyectos")
act, hab, mh = rd("activos"), rd("habilidades"), rd("matriz_habilidades")
rol, dep, cli = rd("roles"), rd("departamentos"), rd("clientes")


def id_fecha(s):
    d = pd.to_datetime(s, errors="coerce")
    d = d.where(d.dt.year >= 2000)
    return d.dt.strftime("%Y%m%d").fillna(str(FECHA_DESC)).astype(int)


def b(s):
    """Booleano a 1/0 (para poder sumar en DAX)."""
    return s.map({True: 1, False: 0, "True": 1, "False": 0}).fillna(0).astype(int)


# ---------------------------------------------------------------- DIM_FECHA
MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
f = pd.DataFrame({"fecha": pd.date_range("2003-01-01", "2028-12-31")})
f.insert(0, "id_fecha", f.fecha.dt.strftime("%Y%m%d").astype(int))
f["anio"] = f.fecha.dt.year.astype(str)
f["trimestre"] = "T" + f.fecha.dt.quarter.astype(str)
f["mes_num"] = f.fecha.dt.month
f["mes"] = f.mes_num.map(lambda m: MESES[m - 1])
f["anio_mes"] = f.fecha.dt.strftime("%Y-%m")
f["dia"] = f.fecha.dt.day
f["es_antes_del_corte"] = (f.fecha <= CORTE).astype(int)
desc = pd.DataFrame([{"id_fecha": FECHA_DESC, "fecha": pd.NaT, "anio": "Desconocida",
                      "trimestre": "Desconocida", "mes_num": 0, "mes": "Desconocida",
                      "anio_mes": "Desconocida", "dia": 0, "es_antes_del_corte": 0}])
dim_fecha = pd.concat([desc, f], ignore_index=True)
dim_fecha["fecha"] = dim_fecha.fecha.dt.strftime("%Y-%m-%d")

# --------------------------------------------------------- DIM_DEPARTAMENTO
dim_dep = pd.concat([dep[["codigo_departamento", "departamento", "objetivo", "estatus"]],
                     pd.DataFrame([{"codigo_departamento": "D0000", "departamento": "SIN DEPARTAMENTO",
                                    "objetivo": "Colaborador sin departamento capturado", "estatus": "N/A"}])],
                    ignore_index=True)

# --------------------------------------------------------------- DIM_ROL
dim_rol = rol[["codigo_rol", "rol", "nivel", "familia_puesto", "codigo_departamento"]].copy()
dim_rol["codigo_departamento"] = dim_rol.codigo_departamento.fillna("D0000")
dim_rol = dim_rol.merge(dim_dep[["codigo_departamento", "departamento"]], how="left")
dim_rol = pd.concat([dim_rol, pd.DataFrame([{"codigo_rol": "R0000", "rol": "SIN ROL", "nivel": "Sin dato",
                                             "familia_puesto": "SIN CLASIFICAR", "codigo_departamento": "D0000",
                                             "departamento": "SIN DEPARTAMENTO"}])], ignore_index=True)

# -------------------------------------------------------- DIM_COLABORADOR
c = col.copy()
dim_col = pd.DataFrame({
    "id_colaborador": c.id_colaborador,
    "nombre": c.nombre_completo,
    "estatus_corte": c.estatus_corte,
    "es_activo": b(c.es_activo),
    "puesto": c.puesto.fillna("SIN PUESTO"),
    "nivel_puesto": c.nivel_puesto.fillna("Sin dato"),
    "familia_puesto": c.familia_puesto,
    "codigo_departamento": c.codigo_departamento.fillna("D0000"),
    "esquema_nomina": c.esquema_nomina,
    "ubicacion": c.ubicacion,
    "estado": c.estado,
    "id_fecha_incorporacion": id_fecha(c.fecha_incorporacion),
    "id_fecha_baja": id_fecha(c.fecha_baja),
    "anio_mes_baja": c.anio_mes_baja.fillna(""),
    "baja_sin_fecha": b(c.baja_sin_fecha),
    "antiguedad_anios": c.antiguedad_anios,
    "rango_antiguedad": pd.cut(c.antiguedad_anios, [-1, 1, 3, 5, 10, 100],
                               labels=["< 1 año", "1-3 años", "3-5 años", "5-10 años", "10+ años"]).astype(str),
    "costo_mensual": c.costo_mensual,
    "costo_hora": c.costo_hora,
    "sueldo_faltante": b(c.sueldo_faltante),
    "en_banca": b(c.en_banca),
    "en_banca_ajustada": b(c.en_banca_ajustada),
    "tipo_banca": c.tipo_banca,
    "costo_mensual_banca": c.costo_mensual_banca,
    "tiene_asignacion": b(c.tiene_asignacion),
    "contrato_estatus": c.contrato_estatus,
    "sgmm_estatus": c.sgmm_estatus,
    "docs_basicos_ok": c.docs_basicos_ok,
    "expediente_completo": b(c.expediente_completo),
    "n_equipos": c.n_equipos,
    "matriz_confiable": b(c.matriz_confiable),
    "n_habs_nivel3plus": c.n_habs_nivel3plus,
    "top_habilidades": c.top_habilidades.fillna(""),
})
dim_col["rango_antiguedad"] = dim_col.rango_antiguedad.replace("nan", "Sin dato")
dim_col = pd.concat([dim_col, pd.DataFrame([{"id_colaborador": "OTC000", "nombre": "SIN RESPONSABLE",
                                             "estatus_corte": "N/A", "es_activo": 0, "puesto": "N/A",
                                             "codigo_departamento": "D0000", "id_fecha_incorporacion": FECHA_DESC,
                                             "id_fecha_baja": FECHA_DESC, "tipo_banca": "N/A"}])],
                    ignore_index=True)

# ----------------------------------------------------------- DIM_PROYECTO
dim_pro = pro[["id_proyecto", "codigo_cliente", "cliente", "industria", "proyecto", "estatus_proyecto",
               "fecha_inicio", "fecha_fin", "pm_otc", "proyecto_comodin", "estatus_inconsistente",
               "sin_personal", "vencido", "dias_para_fin"]].copy()
dim_pro = dim_pro.merge(cli[["codigo_cliente", "ciudad", "estado"]].rename(columns={"estado": "estado_cliente"}),
                        how="left")
dim_pro["pm_otc"] = dim_pro.pm_otc.fillna("SIN PM")
for k in ["proyecto_comodin", "estatus_inconsistente", "sin_personal", "vencido"]:
    dim_pro[k] = b(dim_pro[k])
dim_pro["es_en_curso"] = (dim_pro.estatus_proyecto == "EN CURSO").astype(int)
dim_pro["situacion_proyecto"] = "OK"
dim_pro.loc[dim_pro.sin_personal.eq(1) & dim_pro.es_en_curso.eq(1), "situacion_proyecto"] = "EN CURSO SIN PERSONAL"
dim_pro.loc[dim_pro.vencido.eq(1), "situacion_proyecto"] = "VENCIDO"
dim_pro.loc[dim_pro.estatus_proyecto.eq("POR INICIAR") & dim_pro.situacion_proyecto.eq("OK"), "situacion_proyecto"] = "POR INICIAR"

# ------------------------------------------- DIM_ESTADO_ASIGNACION / CALIDAD_FECHA
a = asg.copy()
a["persona_libre_al_vencer"] = a.persona_libre_al_vencer.map({True: "SÍ", False: "NO", "True": "SÍ", "False": "NO"}).fillna("N/A")
est_cols = ["tipo_asignacion", "estatus_asignacion", "estado_vigencia", "persona_libre_al_vencer"]
dim_est = a[est_cols].drop_duplicates().sort_values(est_cols).reset_index(drop=True)
dim_est.insert(0, "id_estado", range(1, len(dim_est) + 1))
orden = {"VENCIDA": 1, "≤ 30 DÍAS": 2, "31-60 DÍAS": 3, "61-90 DÍAS": 4, "MÁS DE 90 DÍAS": 5, "INDEFINIDA / SIN FECHA FIN": 6}
dim_est["orden_vigencia"] = dim_est.estado_vigencia.map(orden).fillna(9).astype(int)

cal_cols = ["fuente_fecha_inicio", "fuente_fecha_fin", "fecha_inicio_desconocida", "fin_indefinido", "ajustada_r08"]
for k in cal_cols[2:]:
    a[k] = a[k].astype(str).map({"True": "SÍ", "False": "NO"})
dim_cal = a[cal_cols].drop_duplicates().sort_values(cal_cols).reset_index(drop=True)
dim_cal.insert(0, "id_calidad_fecha", range(1, len(dim_cal) + 1))
dim_cal["confiabilidad"] = "ALTA"
dim_cal.loc[(dim_cal.fecha_inicio_desconocida == "SÍ") | (dim_cal.fin_indefinido == "SÍ"), "confiabilidad"] = "BAJA"
dim_cal.loc[dim_cal.ajustada_r08.eq("SÍ") & dim_cal.confiabilidad.eq("ALTA"), "confiabilidad"] = "MEDIA (AJUSTADA R08)"

# ------------------------------------------------------- HECHOS_ASIGNACION
h = a.merge(dim_est, on=est_cols).merge(dim_cal, on=cal_cols)
hechos_asg = pd.DataFrame({
    "id_asignacion": h.id_asignacion,
    "id_colaborador": h.id_colaborador,
    "id_proyecto": h.id_proyecto,
    "codigo_rol": h.codigo_rol.fillna("R0000"),
    "id_estado": h.id_estado,
    "id_calidad_fecha": h.id_calidad_fecha,
    "id_fecha_inicio": id_fecha(h.fecha_inicio_efectiva),
    "id_fecha_fin": id_fecha(h.fecha_fin_efectiva),
    "id_fecha_inicio_registrada": id_fecha(h.fecha_inicio_registrada),
    "id_fecha_fin_registrada": id_fecha(h.fecha_fin_registrada),
    "rol_efectivo": h.rol_efectivo.fillna("SIN ROL"),
    "costo_mensual_asignado": h.costo_mensual_asignado,
    "pct_dedicacion": h.pct_dedicacion,
    "duracion_dias": h.duracion_dias,
    "dias_para_fin": h.dias_para_fin,
    "costo_mensual_persona": h.costo_mensual_persona,
    "costo_hora_persona": h.costo_hora_persona,
}).sort_values("id_asignacion")

# -------------------------------------------------- DIM_EQUIPO / HECHOS_EQUIPO
dim_eq = act[["codigo_activo", "descripcion", "tipo", "marca", "modelo", "serie", "situacion_equipo"]].copy()
dim_eq[["modelo", "serie"]] = dim_eq[["modelo", "serie"]].fillna("SIN DATO")
hechos_eq = pd.DataFrame({
    "codigo_activo": act.codigo_activo,
    "id_colaborador": act.id_colaborador.fillna("OTC000"),
    "id_fecha_inicio_asignacion": id_fecha(act.fecha_inicio_asignacion),
    "id_fecha_fin_asignacion": id_fecha(act.fecha_fin_asignacion),
    "costo_equipo": act.costo_equipo,
    "valor_por_recuperar": act.valor_por_recuperar.fillna(0),
    "equipos": 1,
    "es_vigente": b(act.equipo_vigente),
    "a_nombre_de_baja": b(act.equipo_a_nombre_de_baja),
    "por_recuperar": b(act.equipo_por_recuperar),
    "costo_desconocido": b(act.costo_desconocido),
    "sin_responsable": b(act.sin_responsable),
})

# ----------------------------------------------- DIM_HABILIDAD / HECHOS_HABILIDAD
dim_hab = hab[["codigo_habilidad", "habilidad", "tecnologia", "tipo_habilidad"]].copy()
dim_hab["habilidad_corta"] = dim_hab.habilidad.str.split(" - ", n=1).str[-1]
hechos_hab = pd.DataFrame({
    "id_colaborador": mh.id_colaborador,
    "codigo_habilidad": mh.codigo_habilidad,
    "nivel": mh.nivel,
    "nivel_num": mh.nivel_num,
    "es_nivel3plus": b(mh.nivel_3_mas),
    "es_experto": (mh.nivel_num == 4).astype(int),
    "es_activo": b(mh.es_activo),
})

TABLAS = {
    "HECHOS_ASIGNACION": hechos_asg, "HECHOS_EQUIPO": hechos_eq, "HECHOS_HABILIDAD": hechos_hab,
    "DIM_COLABORADOR": dim_col, "DIM_PROYECTO": dim_pro, "DIM_ROL": dim_rol, "DIM_FECHA": dim_fecha,
    "DIM_ESTADO_ASIGNACION": dim_est, "DIM_CALIDAD_FECHA": dim_cal, "DIM_EQUIPO": dim_eq,
    "DIM_HABILIDAD": dim_hab, "DIM_DEPARTAMENTO": dim_dep,
}

# Integridad referencial: toda FK debe existir en su dimensión
FK = [("HECHOS_ASIGNACION", "id_colaborador", "DIM_COLABORADOR"), ("HECHOS_ASIGNACION", "id_proyecto", "DIM_PROYECTO"),
      ("HECHOS_ASIGNACION", "codigo_rol", "DIM_ROL"), ("HECHOS_ASIGNACION", "id_estado", "DIM_ESTADO_ASIGNACION"),
      ("HECHOS_ASIGNACION", "id_calidad_fecha", "DIM_CALIDAD_FECHA"), ("HECHOS_EQUIPO", "codigo_activo", "DIM_EQUIPO"),
      ("HECHOS_EQUIPO", "id_colaborador", "DIM_COLABORADOR"), ("HECHOS_HABILIDAD", "id_colaborador", "DIM_COLABORADOR"),
      ("HECHOS_HABILIDAD", "codigo_habilidad", "DIM_HABILIDAD"), ("DIM_COLABORADOR", "codigo_departamento", "DIM_DEPARTAMENTO")]
PK = {"DIM_COLABORADOR": "id_colaborador", "DIM_PROYECTO": "id_proyecto", "DIM_ROL": "codigo_rol",
      "DIM_ESTADO_ASIGNACION": "id_estado", "DIM_CALIDAD_FECHA": "id_calidad_fecha", "DIM_EQUIPO": "codigo_activo",
      "DIM_HABILIDAD": "codigo_habilidad", "DIM_DEPARTAMENTO": "codigo_departamento", "DIM_FECHA": "id_fecha"}
for t, k in PK.items():
    assert TABLAS[t][k].is_unique, (t, k)
for t, k, d in FK:
    faltan = set(TABLAS[t][k]) - set(TABLAS[d][PK[d]])
    assert not faltan, (t, k, faltan)
for t in ["HECHOS_ASIGNACION", "HECHOS_EQUIPO"]:
    for k in [c for c in TABLAS[t] if c.startswith("id_fecha")]:
        assert not set(TABLAS[t][k]) - set(dim_fecha.id_fecha), (t, k)
for k in ["id_fecha_incorporacion", "id_fecha_baja"]:
    assert not set(dim_col[k]) - set(dim_fecha.id_fecha)

for n, df in TABLAS.items():
    df.to_csv(OUT / f"{n}.csv", index=False, encoding="utf-8-sig")
with pd.ExcelWriter(BASE / "diegoOT_modelo_OTC_PowerBI.xlsx", engine="openpyxl") as xw:
    for n, df in TABLAS.items():
        df.to_excel(xw, sheet_name=n, index=False)
for n, df in TABLAS.items():
    print(f"{n:24s} {len(df):5d} filas  {df.shape[1]:3d} columnas")
