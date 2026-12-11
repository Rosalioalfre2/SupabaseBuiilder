// Correos de citas y recetas (Correos.java). SMTP por secretos: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD,
// MAIL_FROM, APP_URL. Sin SMTP_HOST el correo queda desactivado.
import nodemailer from "npm:nodemailer@6";
import { admin, conUsuario, ErrorHttp, servir, zona } from "../_shared/mod.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
const habilitado = () => !!env("SMTP_HOST") && !!(env("MAIL_FROM") || env("SMTP_USER"));

const POR_DEFECTO: Record<string, { asunto: string; cuerpo: string }> = {
  CITA: { asunto: "Tu cita en {{consultorio}} el {{fecha}}", cuerpo: "Hola {{paciente}}:\n\nTe confirmamos tu cita en {{consultorio}}.\n\nFecha: {{fecha}}\nHora: {{hora}}\nMédico: {{medico}}\nDirección: {{direccion}}\nCómo llegar: {{mapa}}\n\nSi no puedes asistir, avísanos al {{telefono}}.\n" },
  RECETA: { asunto: "Tu receta médica de {{consultorio}}", cuerpo: "Hola {{paciente}}:\n\nAdjuntamos la receta que te indicó {{medico}} el {{fecha}}.\nTambién puedes verla o mostrarla en la farmacia desde este enlace: {{enlace}}\n\nSigue la dosis y la duración indicadas. Ante cualquier duda, llámanos al {{telefono}}.\n" },
};

const rellenar = (t: string, v: Record<string, string | null | undefined>) =>
  Object.entries(v).reduce((s, [k, x]) => s.replaceAll(`{{${k}}}`, x ?? ""), t).replace(/\{\{\w+}}/g, "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Marca = { franquiciaId: number; consultorioId: number; consultorio: string; direccion: string | null; telefono: string | null; color: string | null };

async function enviar(marca: Marca, tipo: string, para: string, vars: Record<string, string | null | undefined>,
  adjunto: { nombre: string; bytes: Uint8Array } | null, usuarioId: string, citaId: number | null, recetaId: number | null) {
  if (!habilitado()) throw new ErrorHttp(409, "El envío de correo no está configurado en el servidor");
  const db = admin();
  const { data: mia } = await db.from("plantilla_correo").select("asunto, cuerpo").eq("franquicia_id", marca.franquiciaId).eq("tipo", tipo).maybeSingle();
  const p = mia ?? POR_DEFECTO[tipo];
  const asunto = rellenar(p.asunto, vars).replace(/[\r\n]+/g, " ").trim(); // un encabezado es una sola línea
  const texto = rellenar(p.cuerpo, vars).trim();
  const acento = /^#[0-9a-f]{6}$/i.test(marca.color ?? "") ? marca.color! : "#0b6e69";
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border-top:4px solid ${acento};padding:16px">` +
    `<h2 style="color:${acento};margin:0 0 12px">${esc(marca.consultorio)}</h2><div style="white-space:pre-wrap;line-height:1.5">${esc(texto)}</div>` +
    `<hr style="border:0;border-top:1px solid #ddd;margin:16px 0"><small style="color:#666">${esc([marca.direccion, marca.telefono].filter(Boolean).join(" · "))}</small></div>`;
  let error: string | null = null;
  try {
    const t = nodemailer.createTransport({ host: env("SMTP_HOST"), port: Number(env("SMTP_PORT") || 587), secure: env("SMTP_PORT") === "465",
      auth: env("SMTP_USER") ? { user: env("SMTP_USER"), pass: env("SMTP_PASSWORD") } : undefined, connectionTimeout: 10000, socketTimeout: 15000 });
    await t.sendMail({ from: { name: marca.consultorio, address: env("MAIL_FROM") || env("SMTP_USER") }, to: para.trim(), subject: asunto, text: texto, html,
      attachments: adjunto ? [{ filename: adjunto.nombre, content: adjunto.bytes, contentType: "application/pdf" }] : [] });
  } catch (e) { error = e instanceof Error ? e.message : String(e); }
  await db.from("correo_enviado").insert({ franquicia_id: marca.franquiciaId, consultorio_id: marca.consultorioId, usuario_id: usuarioId, tipo, para: para.trim(),
    asunto, cuerpo: texto, adjunto: adjunto?.nombre ?? null, estado: error ? "FALLIDO" : "ENVIADO", error, cita_id: citaId, receta_id: recetaId });
  if (error) throw new ErrorHttp(502, `El servidor de correo rechazó el envío: ${error}`);
}

servir(async (req) => {
  const { sb, usuario } = await conUsuario(req);
  const c = await req.json();
  if (c.accion === "estado") return { habilitado: habilitado() };
  const larga = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es", { timeZone: zona(), ...o }).format(d);
  const db = admin();

  if (c.accion === "cita") {
    // RLS: solo miembros de la franquicia ven la cita
    const { data: ci } = await sb.from("cita").select("id").eq("id", c.citaId).maybeSingle();
    if (!ci) throw new ErrorHttp(404, "Cita no encontrada");
    if (!habilitado()) throw new ErrorHttp(409, "El envío de correo no está configurado en el servidor");
    const { data: d } = await db.from("cita").select(`id, franquicia_id, inicio, motivo,
      paciente:paciente_id(nombres, apellidos, email), medico:medico_id(nombre),
      consultorio:consultorio_id(id, nombre, direccion, telefono, maps_url, color), franquicia:franquicia_id(color)`).eq("id", c.citaId).single();
    const p = d!.paciente as unknown as Record<string, string>, k = d!.consultorio as unknown as Record<string, string | null>;
    if (!p.email?.trim()) throw new ErrorHttp(409, "El paciente no tiene correo registrado");
    const cuando = new Date(d!.inicio);
    await enviar({ franquiciaId: d!.franquicia_id, consultorioId: Number(k.id), consultorio: k.nombre!, direccion: k.direccion, telefono: k.telefono, color: k.color ?? (d!.franquicia as unknown as Record<string, string>).color },
      "CITA", p.email, { paciente: `${p.nombres} ${p.apellidos}`, fecha: larga(cuando, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
        hora: larga(cuando, { hour: "numeric", minute: "2-digit", hour12: true }), medico: (d!.medico as unknown as Record<string, string>).nombre, motivo: d!.motivo,
        consultorio: k.nombre, direccion: k.direccion, telefono: k.telefono, mapa: k.maps_url }, null, usuario.id, d!.id, null);
    await db.from("cita").update({ correo_enviado: new Date().toISOString() }).eq("id", d!.id);
    return {};
  }

  if (c.accion === "receta") {
    const { data: r0 } = await sb.from("receta").select("id, estado, token_publico, token_expira").eq("id", c.recetaId).maybeSingle();
    if (!r0) throw new ErrorHttp(404, "Receta no encontrada");
    if (r0.estado !== "EMITIDA") throw new ErrorHttp(409, "La receta está anulada");
    const { data: d } = await db.from("receta").select(`id, fecha, pdf_key, franquicia_id,
      consulta:consulta_id(paciente:paciente_id(nombres, apellidos, email), medico:medico_id(nombre),
        consultorio:consultorio_id(id, nombre, direccion, telefono, color)), franquicia:franquicia_id(color)`).eq("id", c.recetaId).single();
    const cs = d!.consulta as unknown as { paciente: Record<string, string>; medico: Record<string, string>; consultorio: Record<string, string | null> };
    const para = (c.email as string)?.trim() || cs.paciente.email;
    if (!para?.trim()) throw new ErrorHttp(409, "El paciente no tiene correo registrado");
    if (!habilitado()) throw new ErrorHttp(409, "El envío de correo no está configurado en el servidor");
    // el enlace público viaja en el correo: se crea si falta o venció
    let token = r0.token_publico;
    if (!token || new Date(r0.token_expira!) < new Date()) {
      const { data: nueva, error } = await sb.rpc("receta_cambiar", { p_id: d!.id, p_accion: "enlace" });
      if (error) throw new ErrorHttp(400, error.message);
      token = nueva.token_publico;
    }
    const { data: archivo } = await db.storage.from("archivos").download(d!.pdf_key!);
    const k = cs.consultorio;
    const app = env("APP_URL").replace(/\/+$/, "");
    await enviar({ franquiciaId: d!.franquicia_id, consultorioId: Number(k.id), consultorio: k.nombre!, direccion: k.direccion, telefono: k.telefono, color: k.color ?? (d!.franquicia as unknown as Record<string, string>).color },
      "RECETA", para, { paciente: `${cs.paciente.nombres} ${cs.paciente.apellidos}`, fecha: larga(new Date(d!.fecha), { day: "numeric", month: "long", year: "numeric" }),
        medico: cs.medico.nombre, enlace: app ? `${app}/r/${token}` : null, consultorio: k.nombre, direccion: k.direccion, telefono: k.telefono },
      { nombre: `receta-${d!.id}.pdf`, bytes: new Uint8Array(await archivo!.arrayBuffer()) }, usuario.id, null, d!.id);
    return {};
  }
  throw new ErrorHttp(400, "Acción desconocida");
});
