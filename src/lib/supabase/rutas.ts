"use client";

// Reemplaza al backend Spring: cada ruta REST que usaba el frontend se resuelve contra Supabase
// (tablas con RLS, RPC de Postgres, Storage y funciones Edge). Así las pantallas siguen igual.
import { useTienda } from "@/lib/tienda";
import type { Me } from "@/lib/tipos";
import { camel, snake, type Fila } from "./casos";
import { createClient } from "./client";

const sb = createClient();
const CTX = "mipaciente-contexto";

type Peticion = { m: string[]; q: URLSearchParams; json: Fila; archivo?: File; extra: Record<string, string> };
type Manejador = (p: Peticion) => Promise<unknown>;

export class ErrorApi extends Error {
  constructor(mensaje: string, readonly codigo?: string) {
    super(mensaje);
  }
}

const SIN_SESION = ["P0401", "PGRST301"];

function traducir(e: { message: string; code?: string; details?: string }): ErrorApi {
  const t = `${e.message} ${e.details ?? ""}`;
  const mensaje = t.includes("cita_traslape") ? "El médico ya tiene una cita en ese horario"
    : t.includes("paciente_franquicia_id_documento_key") ? "Ya existe un paciente con ese documento"
    : t.includes("catalogo_unico") ? "Ya existe una entrada con ese nombre"
    : e.code === "23503" ? "No se puede eliminar porque tiene registros asociados. Desactívalo en su lugar."
    : e.code === "23505" || e.code === "23P01" ? "El registro entra en conflicto con datos existentes"
    : e.code === "42501" ? vencida() ? "Suscripción vencida: solo lectura. Contacta para renovar tu plan." : "No tienes permiso para esta acción"
    : e.message;
  return new ErrorApi(mensaje, e.code);
}

const vencida = () => (useTienda.getState().me?.plan?.dias ?? 0) < 0;

function ok<T>(r: { data: T | null; error: { message: string; code?: string; details?: string } | null }): T {
  if (r.error) throw traducir(r.error);
  return r.data as T;
}

const sesion = () => {
  const me = useTienda.getState().me;
  if (!me?.franquiciaId) throw new ErrorApi("Sin franquicia activa");
  return { me, f: me.franquiciaId, k: me.consultorioId };
};
const consultorio = () => {
  const s = sesion();
  if (!s.k) throw new ErrorApi("Selecciona un consultorio");
  return { ...s, k: s.k };
};
const uid = async () => ok(await sb.auth.getUser().then((r) => ({ data: r.data.user?.id ?? null, error: r.error }))) as string;

// ---- sesión y contexto ----
const leerCtx = (): { franquiciaId: number | null; consultorioId: number | null } => {
  try {
    return JSON.parse(localStorage.getItem(CTX) ?? "") ?? { franquiciaId: null, consultorioId: null };
  } catch {
    return { franquiciaId: null, consultorioId: null };
  }
};

async function me(franquiciaId?: number | null, consultorioId?: number | null): Promise<Me> {
  const pedido = franquiciaId === undefined ? leerCtx() : { franquiciaId, consultorioId: consultorioId ?? null };
  let r = await sb.rpc("me", { p_franquicia: pedido.franquiciaId, p_consultorio: pedido.consultorioId });
  // un contexto guardado que ya no es válido no debe dejar al usuario fuera
  if (r.error && franquiciaId === undefined && r.error.code === "P0403") {
    localStorage.removeItem(CTX);
    r = await sb.rpc("me", { p_franquicia: null, p_consultorio: null });
  }
  const datos = camel<Me>(ok(r));
  localStorage.setItem(CTX, JSON.stringify({ franquiciaId: datos.franquiciaId, consultorioId: datos.consultorioId }));
  return datos;
}

async function funcion<T>(nombre: string, cuerpo: Fila): Promise<T> {
  const { data, error } = await sb.functions.invoke(nombre, { body: cuerpo });
  if (error) {
    // FunctionsHttpError trae la respuesta; el mensaje útil está en su JSON
    const detalle = await (error as { context?: Response }).context?.json().catch(() => null);
    throw new ErrorApi(detalle?.detail ?? error.message);
  }
  return camel<T>(data);
}

// ---- campos permitidos por recurso ----
const PACIENTE = ["nombres", "apellidos", "fechaNacimiento", "sexo", "documento", "telefono", "email", "direccion", "tipoSangre", "alergias", "antecedentes"];
const COLORES = ["color", "colorSecundario", "colorOscuro", "colorSecundarioOscuro"];
const CONSULTORIO = ["nombre", "direccion", "telefono", ...COLORES, "mapsUrl", "wazeUrl", "whatsapp", "activo"];
const CONSULTA = ["motivo", "pesoKg", "tallaCm", "temperaturaC", "presion", "frecuenciaCardiaca", "diagnostico", "notas"];
const PLAN = ["nombre", "precioUsd", "maxPacientes", "maxUsuarios", "maxConsultorios", "maxMb", "exclusivo"];

const id = (p: Peticion) => Number(p.m[1]);
const pacienteId = (p: Peticion) => Number(p.q.get("pacienteId"));
const vivos = <T extends { is: (c: string, v: null) => T }>(q: T) => q.is("eliminado", null);
const borrar = (tabla: string): Manejador => async (p) => {
  ok(await sb.from(tabla).update({ eliminado: new Date().toISOString() }).eq("id", id(p)));
};
const bitacora = (accion: string, entidad: string, entidadId: number) =>
  sb.rpc("registrar_bitacora", { p_franquicia: sesion().f, p_accion: accion, p_entidad: entidad, p_id: entidadId }).then(() => undefined);

// ---- imágenes y archivos ----
async function guardarArchivo(ruta: string, archivo: File): Promise<string> {
  ok(await sb.storage.from("archivos").upload(ruta, archivo, { upsert: true, contentType: archivo.type }).then((r) => ({ data: r.data, error: r.error as never })));
  return ruta;
}
const unico = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// ---- tabla de rutas ----
const GET: [RegExp, Manejador][] = [
  [/^\/auth\/me$/, () => me()],
  [/^\/public\/config$/, async () => ({ google: true })],
  [/^\/public\/recetas\/([^/]+)$/, async (p) => {
    const v = ok(await sb.rpc("receta_publica", { p_token: p.m[1] }));
    if (!v) throw new ErrorApi("Error 404");
    return camel(v);
  }],
  [/^\/medicos$/, async () => {
    const { f, k } = consultorio();
    return camel(ok(await sb.rpc("medicos_de_consultorio", { p_franquicia: f, p_consultorio: k })));
  }],
  [/^\/pacientes$/, async (p) => {
    let q = vivos(sb.from("paciente").select("*"));
    for (const t of (p.q.get("q") ?? "").trim().split(/\s+/).filter(Boolean)) {
      const x = t.replace(/[,()%*]/g, "");
      if (x) q = q.or(`nombres.ilike.%${x}%,apellidos.ilike.%${x}%,documento.ilike.%${x}%`);
    }
    if (p.q.get("sexo")) q = q.eq("sexo", p.q.get("sexo")!);
    if (p.q.get("conAlergias") === "true") q = q.not("alergias", "is", null).neq("alergias", "");
    const pagina = Math.max(Number(p.q.get("pagina") ?? 0), 0);
    return camel(ok(await q.order("apellidos").order("nombres").range(pagina * 50, pagina * 50 + 49)));
  }],
  [/^\/pacientes\/(\d+)$/, async (p) => {
    const fila = ok(await vivos(sb.from("paciente").select("*").eq("id", id(p))).maybeSingle());
    if (!fila) throw new ErrorApi("Error 404");
    void bitacora("Abrió expediente", "paciente", id(p));
    return camel(fila);
  }],
  [/^\/citas$/, async (p) => {
    const base = sb.from("cita").select("*, paciente:paciente_id(nombres, apellidos), medico:medico_id(nombre), consultorio:consultorio_id(nombre)");
    const filas = p.q.get("pacienteId")
      ? ok(await base.eq("paciente_id", pacienteId(p)).order("inicio", { ascending: false }))
      : ok(await base.eq("consultorio_id", consultorio().k).gte("inicio", p.q.get("desde")!).lt("inicio", p.q.get("hasta")!).order("inicio"));
    return (filas as Fila[]).map(({ paciente, medico, consultorio: c, ...cita }) => ({
      cita: camel(cita),
      paciente: `${(paciente as Fila).nombres} ${(paciente as Fila).apellidos}`,
      medico: (medico as Fila).nombre,
      consultorio: (c as Fila | null)?.nombre ?? null,
    }));
  }],
  [/^\/consultas$/, async (p) => {
    void bitacora("Consultó historial clínico", "paciente", pacienteId(p));
    const filas = ok(await sb.from("consulta").select("*, medico:medico_id(nombre), consultorio:consultorio_id(nombre)")
      .eq("paciente_id", pacienteId(p)).order("fecha", { ascending: false }));
    return (filas as Fila[]).map(({ medico, consultorio: c, ...consulta }) => ({
      consulta: camel(consulta), medico: (medico as Fila).nombre, consultorio: (c as Fila | null)?.nombre ?? null,
    }));
  }],
  [/^\/recetas$/, async (p) => camel(ok(await sb.rpc("recetas_de_paciente", { p_paciente: pacienteId(p) })))],
  [/^\/vacunas$/, async (p) => camel(ok(await vivos(sb.from("vacuna_aplicada").select("*").eq("paciente_id", pacienteId(p))).order("fecha", { ascending: false })))],
  [/^\/medicacion$/, async (p) => camel(ok(await vivos(sb.from("medicacion").select("*").eq("paciente_id", pacienteId(p))).order("id", { ascending: false })))],
  [/^\/contactos$/, async (p) => camel(ok(await vivos(sb.from("contacto_emergencia").select("*").eq("paciente_id", pacienteId(p))).order("id")))],
  [/^\/adjuntos$/, async (p) => camel(ok(await vivos(sb.from("adjunto").select("*").eq("paciente_id", pacienteId(p))).order("id", { ascending: false })))],
  [/^\/catalogo$/, async (p) => {
    let q = vivos(sb.from("catalogo").select("*"));
    if (p.q.get("tipo")) q = q.eq("tipo", p.q.get("tipo")!);
    return camel(ok(await q.order("tipo").order("nombre")));
  }],
  [/^\/planes$/, async () => camel(ok(await sb.from("plan").select("*").order("precio_usd").order("nombre")))],
  [/^\/franquicias$/, async () => camel(ok(await sb.rpc("listar_franquicias")))],
  [/^\/config\/franquicia$/, async () => camel(ok(await sb.from("franquicia").select("*").eq("id", sesion().f).single()))],
  [/^\/config\/consultorios$/, async () => camel(ok(await vivos(sb.from("consultorio").select("*").eq("franquicia_id", sesion().f)).order("nombre")))],
  [/^\/config\/usuarios$/, async () => camel(ok(await sb.rpc("miembros", { p_franquicia: sesion().f })))],
  [/^\/config\/correo$/, async () => {
    const { f } = sesion();
    const propias = ok(await sb.from("plantilla_correo").select("*").eq("franquicia_id", f)) as Fila[];
    const { habilitado } = await funcion<{ habilitado: boolean }>("correo", { accion: "estado" }).catch(() => ({ habilitado: false }));
    return {
      habilitado,
      plantillas: (["CITA", "RECETA"] as const).map((tipo) => {
        const mia = propias.find((x) => x.tipo === tipo);
        const base = PLANTILLAS[tipo];
        return { tipo, asunto: (mia?.asunto as string) ?? base.asunto, cuerpo: (mia?.cuerpo as string) ?? base.cuerpo, variables: base.variables, personalizada: !!mia };
      }),
    };
  }],
  [/^\/config\/correo\/enviados$/, async (p) => camel(ok(await sb.rpc("correos_enviados", { p_franquicia: sesion().f, p_pagina: Number(p.q.get("pagina") ?? 0) })))],
  [/^\/perfil$/, async () => {
    const fila = ok(await sb.from("profiles").select("*").eq("id", await uid()).single()) as Fila;
    return { email: fila.email, nombre: fila.nombre, especialidad: fila.especialidad, numeroRegistro: fila.numero_registro,
      tieneFirma: !!fila.firma_key, tieneSello: !!fila.sello_key, tienePassword: true };
  }],
  [/^\/reportes$/, async (p) => {
    const { f, k } = consultorio();
    return camel(ok(await sb.rpc("reporte", { p_franquicia: f, p_consultorio: k, p_desde: p.q.get("desde"), p_hasta: p.q.get("hasta") })));
  }],
  [/^\/bitacora$/, async (p) => {
    const g = (n: string) => p.q.get(n) || null;
    return camel(ok(await sb.rpc("listar_bitacora", {
      p_franquicia: useTienda.getState().me?.franquiciaId ?? null, p_usuario: g("usuarioId"), p_desde: g("desde"), p_hasta: g("hasta"),
      p_accion: g("accion"), p_entidad: g("entidad"), p_entidad_id: g("entidadId") ? Number(g("entidadId")) : null,
      p_texto: g("usuario"), p_rechazadas: p.q.get("rechazadas") === "true", p_pagina: Number(p.q.get("pagina") ?? 0),
    })));
  }],
];

const POST: [RegExp, Manejador][] = [
  [/^\/auth\/login$/, async (p) => {
    ok(await sb.auth.signInWithPassword({ email: String(p.json.email).trim().toLowerCase(), password: String(p.json.password) }).then((r) => ({ data: r.data, error: r.error as never })));
    localStorage.removeItem(CTX);
    return me(null);
  }],
  [/^\/auth\/logout$/, async () => {
    await sb.auth.signOut();
    localStorage.removeItem(CTX);
  }],
  [/^\/auth\/contexto$/, async (p) => me((p.json.franquiciaId as number | null) ?? null, (p.json.consultorioId as number | null) ?? null)],
  [/^\/pacientes$/, async (p) => camel(ok(await sb.from("paciente").insert({ franquicia_id: sesion().f, ...snake(p.json, PACIENTE) }).select().single()))],
  [/^\/pacientes\/(\d+)\/foto$/, async (p) => {
    const { f } = sesion();
    const ruta = await guardarArchivo(`franquicias/${f}/pacientes/${id(p)}/foto-${unico()}`, p.archivo!);
    return camel(ok(await sb.from("paciente").update({ foto_key: ruta }).eq("id", id(p)).select().single()));
  }],
  [/^\/citas$/, async (p) => {
    const { f, k } = consultorio();
    const cita = ok(await sb.from("cita").insert({
      franquicia_id: f, consultorio_id: k, paciente_id: p.json.pacienteId, medico_id: p.json.medicoId,
      inicio: p.json.inicio, fin: p.json.fin, motivo: snake(p.json, ["motivo"]).motivo ?? null,
    }).select().single()) as Fila;
    void funcion("correo", { accion: "cita", citaId: cita.id }).catch(() => undefined);
    return camel(cita);
  }],
  [/^\/citas\/(\d+)\/correo$/, async (p) => { await funcion("correo", { accion: "cita", citaId: id(p) }); }],
  [/^\/consultas$/, async (p) => {
    const { f, k } = consultorio();
    return camel(ok(await sb.from("consulta").insert({
      franquicia_id: f, consultorio_id: k, paciente_id: p.json.pacienteId, medico_id: await uid(),
      cita_id: p.json.citaId ?? null, ...snake(p.json, CONSULTA),
    }).select().single()));
  }],
  [/^\/recetas$/, async (p) => {
    const receta = ok(await sb.rpc("emitir_receta", { p_consulta: p.json.consultaId, p_indicaciones: (p.json.indicaciones as string) || null, p_items: p.json.items })) as Fila;
    await funcion("receta-pdf", { recetaId: receta.id });
    return camel(receta);
  }],
  [/^\/recetas\/(\d+)\/(anular|enlace)$/, async (p) => camel(ok(await sb.rpc("receta_cambiar", { p_id: id(p), p_accion: p.m[2] })))],
  [/^\/recetas\/(\d+)\/correo$/, async (p) => funcion("correo", { accion: "receta", recetaId: id(p), email: p.json.email || null })],
  [/^\/vacunas$/, async (p) => {
    const { f, k } = sesion();
    return camel(ok(await sb.from("vacuna_aplicada").insert({
      franquicia_id: f, consultorio_id: k, paciente_id: p.json.pacienteId, aplicada_por: await uid(),
      ...snake(p.json, ["vacuna", "dosis", "fecha", "lote", "proximaDosis"]),
    }).select().single()));
  }],
  [/^\/medicacion$/, async (p) => camel(ok(await sb.from("medicacion").insert({
    franquicia_id: sesion().f, paciente_id: p.json.pacienteId, ...snake(p.json, ["medicamento", "dosis", "frecuencia", "desde", "hasta", "notas"]),
  }).select().single()))],
  [/^\/contactos$/, async (p) => camel(ok(await sb.from("contacto_emergencia").insert({
    franquicia_id: sesion().f, paciente_id: p.json.pacienteId, ...snake(p.json, ["nombre", "parentesco", "telefono", "notas"]),
  }).select().single()))],
  [/^\/adjuntos$/, async (p) => {
    const { f } = sesion();
    const a = p.archivo!;
    const nombre = a.name.replace(/[\\/\p{Cc}]/gu, "_") || "archivo";
    const ruta = await guardarArchivo(`franquicias/${f}/pacientes/${p.extra.pacienteId}/adjuntos/${unico()}`, a);
    return camel(ok(await sb.from("adjunto").insert({
      franquicia_id: f, paciente_id: Number(p.extra.pacienteId), nombre, content_type: a.type || "application/octet-stream",
      tamano: a.size, key: ruta, tipo: p.extra.tipo?.trim() || null, subido_por: await uid(),
    }).select().single()));
  }],
  [/^\/catalogo$/, async (p) => camel(ok(await sb.rpc("catalogo_agregar", { p_franquicia: sesion().f, p_tipo: p.json.tipo, p_nombre: p.json.nombre })))],
  [/^\/planes$/, async (p) => camel(ok(await sb.from("plan").insert(snake(p.json, PLAN)).select().single()))],
  [/^\/franquicias$/, async (p) => {
    const f = ok(await sb.rpc("crear_franquicia", {
      p_nombre: p.json.nombre, p_color: p.json.color || null, p_color_secundario: p.json.colorSecundario || null,
      p_color_oscuro: p.json.colorOscuro || null, p_color_secundario_oscuro: p.json.colorSecundarioOscuro || null,
      p_plan_id: p.json.planId ?? null, p_vence: p.json.vence || null,
    })) as Fila;
    await funcion("usuarios", { accion: "autorizar", franquiciaId: f.id, email: p.json.adminEmail, nombre: p.json.adminNombre, password: p.json.adminPassword, rol: "ADMIN", consultorioIds: [] });
    return camel(f);
  }],
  [/^\/config\/consultorios$/, async (p) => camel(ok(await sb.from("consultorio").insert({ franquicia_id: sesion().f, ...snake(p.json, CONSULTORIO) }).select().single()))],
  [/^\/config\/consultorios\/(\d+)\/logo$/, async (p) => {
    const ruta = await guardarArchivo(`franquicias/${sesion().f}/consultorios/${id(p)}/logo-${unico()}`, p.archivo!);
    return camel(ok(await sb.from("consultorio").update({ logo_key: ruta }).eq("id", id(p)).select().single()));
  }],
  [/^\/config\/franquicia\/logo$/, async (p) => {
    const ruta = await guardarArchivo(`franquicias/${sesion().f}/logo-${unico()}`, p.archivo!);
    return camel(ok(await sb.from("franquicia").update({ logo_key: ruta }).eq("id", sesion().f).select().single()));
  }],
  [/^\/config\/usuarios$/, async (p) => { await funcion("usuarios", { accion: "autorizar", franquiciaId: sesion().f, ...p.json }); }],
  [/^\/config\/usuarios\/([0-9a-f-]{36})\/(firma|sello)$/, async (p) => {
    const ruta = await guardarArchivo(`franquicias/${sesion().f}/usuarios/${p.m[1]}/${p.m[2]}-${unico()}`, p.archivo!);
    ok(await sb.from("membresia").update({ [`${p.m[2]}_key`]: ruta }).eq("usuario_id", p.m[1]).eq("franquicia_id", sesion().f));
  }],
  [/^\/perfil\/(firma|sello)$/, async (p) => {
    const u = await uid();
    const ruta = await guardarArchivo(`usuarios/${u}/${p.m[1]}-${unico()}`, p.archivo!);
    ok(await sb.from("profiles").update({ [`${p.m[1]}_key`]: ruta }).eq("id", u));
  }],
];

const PUT: [RegExp, Manejador][] = [
  [/^\/pacientes\/(\d+)$/, async (p) => camel(ok(await sb.from("paciente").update(snake(p.json, PACIENTE)).eq("id", id(p)).select().single()))],
  [/^\/citas\/(\d+)$/, async (p) => camel(ok(await sb.from("cita").update({
    ...snake(p.json, ["inicio", "fin", "motivo", "estado", "resumen"]), medico_id: p.json.medicoId,
  }).eq("id", id(p)).select().single()))],
  [/^\/consultas\/(\d+)$/, async (p) => camel(ok(await sb.from("consulta").update(snake(p.json, CONSULTA)).eq("id", id(p)).select().single()))],
  [/^\/medicacion\/(\d+)$/, async (p) => camel(ok(await sb.from("medicacion").update(snake(p.json, ["medicamento", "dosis", "frecuencia", "desde", "hasta", "notas"])).eq("id", id(p)).select().single()))],
  [/^\/contactos\/(\d+)$/, async (p) => camel(ok(await sb.from("contacto_emergencia").update(snake(p.json, ["nombre", "parentesco", "telefono", "notas"])).eq("id", id(p)).select().single()))],
  [/^\/adjuntos\/(\d+)$/, async (p) => camel(ok(await sb.from("adjunto").update({ tipo: snake(p.json, ["tipo"]).tipo ?? null }).eq("id", id(p)).select().single()))],
  [/^\/config\/catalogo\/(\d+)$/, async (p) => camel(ok(await sb.from("catalogo").update({ nombre: String(p.json.nombre).trim().replace(/\s+/g, " ") }).eq("id", id(p)).select().single()))],
  [/^\/planes\/(\d+)$/, async (p) => camel(ok(await sb.from("plan").update(snake(p.json, PLAN)).eq("id", id(p)).select().single()))],
  [/^\/franquicias\/(\d+)$/, async (p) => {
    const f = ok(await sb.from("franquicia").update({ ...snake(p.json, ["nombre", ...COLORES, "activo", "vence"]), plan_id: p.json.planId ?? undefined })
      .eq("id", id(p)).select().single()) as Fila;
    if (typeof p.json.adminEmail === "string" && p.json.adminEmail.trim()) {
      await funcion("usuarios", { accion: "autorizar", franquiciaId: id(p), email: p.json.adminEmail, nombre: p.json.adminNombre, password: p.json.adminPassword, rol: "ADMIN", consultorioIds: [] });
    }
    return camel(f);
  }],
  [/^\/config\/franquicia$/, async (p) => camel(ok(await sb.from("franquicia").update(snake(p.json, ["nombre", ...COLORES])).eq("id", sesion().f).select().single()))],
  [/^\/config\/consultorios\/(\d+)$/, async (p) => camel(ok(await sb.from("consultorio").update(snake(p.json, CONSULTORIO)).eq("id", id(p)).select().single()))],
  [/^\/config\/usuarios\/([0-9a-f-]{36})$/, async (p) => {
    ok(await sb.rpc("cambiar_miembro", { p_usuario: p.m[1], p_franquicia: sesion().f, p_rol: p.json.rol, p_activo: p.json.activo, p_ids: p.json.consultorioIds }));
  }],
  [/^\/config\/correo\/(CITA|RECETA)$/, async (p) => {
    ok(await sb.from("plantilla_correo").upsert({ franquicia_id: sesion().f, tipo: p.m[1], asunto: String(p.json.asunto).trim(), cuerpo: String(p.json.cuerpo) }));
  }],
  [/^\/perfil$/, async (p) => {
    ok(await sb.from("profiles").update(snake(p.json, ["nombre", "especialidad", "numeroRegistro"])).eq("id", await uid()));
    return GET[GET.findIndex(([r]) => r.test("/perfil"))][1]({ ...p, m: [] });
  }],
  [/^\/perfil\/password$/, async (p) => {
    const { data } = await sb.auth.getUser();
    if (p.json.actual) {
      const r = await sb.auth.signInWithPassword({ email: data.user!.email!, password: String(p.json.actual) });
      if (r.error) throw new ErrorApi("La contraseña actual no coincide");
    }
    ok(await sb.auth.updateUser({ password: String(p.json.nueva) }).then((r) => ({ data: r.data, error: r.error as never })));
  }],
];

const DELETE: [RegExp, Manejador][] = [
  [/^\/pacientes\/(\d+)$/, borrar("paciente")],
  [/^\/vacunas\/(\d+)$/, borrar("vacuna_aplicada")],
  [/^\/medicacion\/(\d+)$/, borrar("medicacion")],
  [/^\/contactos\/(\d+)$/, borrar("contacto_emergencia")],
  [/^\/adjuntos\/(\d+)$/, borrar("adjunto")],
  [/^\/config\/catalogo\/(\d+)$/, borrar("catalogo")],
  [/^\/config\/consultorios\/(\d+)$/, borrar("consultorio")],
  [/^\/franquicias\/(\d+)$/, borrar("franquicia")],
  [/^\/recetas\/(\d+)\/enlace$/, async (p) => camel(ok(await sb.rpc("receta_cambiar", { p_id: id(p), p_accion: "revocar" })))],
  [/^\/config\/usuarios\/([0-9a-f-]{36})$/, async (p) => { ok(await sb.rpc("quitar_miembro", { p_usuario: p.m[1], p_franquicia: sesion().f })); }],
];

const TABLAS: Record<string, [RegExp, Manejador][]> = { GET, POST, PUT, DELETE };

export async function resolver(ruta: string, metodo: string, json?: unknown, cuerpo?: FormData): Promise<unknown> {
  const url = new URL(ruta, "http://x");
  for (const [re, h] of TABLAS[metodo.toUpperCase()] ?? []) {
    const m = url.pathname.match(re);
    if (!m) continue;
    const extra: Record<string, string> = {};
    let archivo: File | undefined;
    cuerpo?.forEach((v, k) => (v instanceof File ? (archivo = v) : (extra[k] = v)));
    try {
      return await h({ m, q: url.searchParams, json: json ? JSON.parse(JSON.stringify(json)) : {}, archivo, extra });
    } catch (e) {
      const ea = e as ErrorApi;
      if (ea.codigo && SIN_SESION.includes(ea.codigo)) window.location.assign("/login");
      throw e;
    }
  }
  throw new ErrorApi(`Ruta no soportada: ${metodo} ${url.pathname}`);
}

const PLANTILLAS = {
  CITA: {
    asunto: "Tu cita en {{consultorio}} el {{fecha}}",
    cuerpo: "Hola {{paciente}}:\n\nTe confirmamos tu cita en {{consultorio}}.\n\nFecha: {{fecha}}\nHora: {{hora}}\nMédico: {{medico}}\nDirección: {{direccion}}\nCómo llegar: {{mapa}}\n\nSi no puedes asistir, avísanos al {{telefono}}.\n",
    variables: ["paciente", "fecha", "hora", "medico", "motivo", "consultorio", "direccion", "telefono", "mapa"],
  },
  RECETA: {
    asunto: "Tu receta médica de {{consultorio}}",
    cuerpo: "Hola {{paciente}}:\n\nAdjuntamos la receta que te indicó {{medico}} el {{fecha}}.\nTambién puedes verla o mostrarla en la farmacia desde este enlace: {{enlace}}\n\nSigue la dosis y la duración indicadas. Ante cualquier duda, llámanos al {{telefono}}.\n",
    variables: ["paciente", "fecha", "medico", "enlace", "consultorio", "direccion", "telefono"],
  },
};
