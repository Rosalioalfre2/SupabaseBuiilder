import { createClient as crearAdmin } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Lo único de /api que no es JSON: fotos, logos, PDF y adjuntos. El navegador los pide por URL
// (<img src>, descargas), así que se sirven desde aquí leyendo Storage con la sesión del usuario.
// Los logos y el PDF por enlace público no tienen sesión: usan la service key, solo para esos casos.
const BUCKET = "archivos";

const admin = () => crearAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

async function servir(storage: ReturnType<typeof admin>["storage"], key: string | null | undefined, nombre?: string, publico = false) {
  if (!key) return new NextResponse(null, { status: 404 });
  const { data, error } = await storage.from(BUCKET).download(key);
  if (error || !data) return new NextResponse(null, { status: 404 });
  const cabeceras: Record<string, string> = {
    "Content-Type": data.type || "application/octet-stream",
    "Cache-Control": publico ? "public, max-age=300" : "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
  };
  if (nombre) cabeceras["Content-Disposition"] = `inline; filename="${encodeURIComponent(nombre)}"`;
  return new NextResponse(data, { headers: cabeceras });
}

export async function GET(_: NextRequest, { params }: { params: Promise<{ ruta: string[] }> }) {
  const ruta = "/" + (await params).ruta.join("/");
  let m: RegExpMatchArray | null;

  // ---- públicas (service key; la ruta decide qué se expone) ----
  if ((m = ruta.match(/^\/public\/logos\/consultorio\/(\d+)$/))) {
    const a = admin();
    const { data: c } = await a.from("consultorio").select("logo_key, franquicia:franquicia_id(logo_key)").eq("id", m[1]).is("eliminado", null).maybeSingle();
    const f = c?.franquicia as unknown as { logo_key: string | null } | null;
    return servir(a.storage, c?.logo_key ?? f?.logo_key, undefined, true);
  }
  if ((m = ruta.match(/^\/public\/logos\/franquicia\/(\d+)$/))) {
    const a = admin();
    const { data: f } = await a.from("franquicia").select("logo_key").eq("id", m[1]).is("eliminado", null).maybeSingle();
    return servir(a.storage, f?.logo_key, undefined, true);
  }
  if ((m = ruta.match(/^\/public\/recetas\/([\w-]+)\/pdf$/))) {
    const a = admin();
    const { data: r } = await a.from("receta").select("id, pdf_key").eq("token_publico", m[1]).eq("estado", "EMITIDA").gt("token_expira", new Date().toISOString()).maybeSingle();
    if (r) await a.from("bitacora").insert({ accion: "Descargó receta por enlace público", entidad: "receta", entidad_id: r.id, estado_http: 200 });
    return servir(a.storage, r?.pdf_key, "receta.pdf");
  }

  // ---- con sesión: RLS decide qué fila (y qué archivo de Storage) puede ver ----
  const sb = await createClient();
  const consulta = async (tabla: string, col: string, id: string, cols = col) =>
    ((await sb.from(tabla).select(cols).eq("id", id).maybeSingle()).data as unknown as Record<string, string | null> | null);

  if ((m = ruta.match(/^\/pacientes\/(\d+)\/foto$/))) return servir(sb.storage, (await consulta("paciente", "foto_key", m[1]))?.foto_key);
  if ((m = ruta.match(/^\/recetas\/(\d+)\/pdf$/))) {
    await sb.rpc("registrar_bitacora", { p_franquicia: (await consulta("receta", "franquicia_id", m[1]))?.franquicia_id, p_accion: "Descargó receta", p_entidad: "receta", p_id: Number(m[1]) });
    return servir(sb.storage, (await consulta("receta", "pdf_key", m[1]))?.pdf_key, `receta-${m[1]}.pdf`);
  }
  if ((m = ruta.match(/^\/adjuntos\/(\d+)$/))) {
    const a = await consulta("adjunto", "key", m[1], "key, nombre, franquicia_id");
    if (a) await sb.rpc("registrar_bitacora", { p_franquicia: a.franquicia_id, p_accion: "Descargó adjunto", p_entidad: "adjunto", p_id: Number(m[1]) });
    return servir(sb.storage, a?.key, a?.nombre ?? undefined);
  }
  if ((m = ruta.match(/^\/perfil\/(firma|sello)$/))) {
    const { data: u } = await sb.auth.getUser();
    return servir(sb.storage, u.user && (await consulta("profiles", `${m[1]}_key`, u.user.id))?.[`${m[1]}_key`]);
  }
  if ((m = ruta.match(/^\/config\/usuarios\/([0-9a-f-]{36})\/(firma|sello)$/))) {
    const { data } = await sb.from("membresia").select(`${m[2]}_key, franquicia_id`).eq("usuario_id", m[1]);
    const fila = (data as unknown as Record<string, string | null>[] | null)?.[0];
    return servir(sb.storage, fila?.[`${m[2]}_key`]);
  }
  return new NextResponse(null, { status: 404 });
}
