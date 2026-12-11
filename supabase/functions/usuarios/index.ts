// Da de alta (o reactiva) a una persona en una franquicia. Crear cuentas de Auth requiere la service key,
// por eso vive aquí y no en el navegador. Equivale a Usuarios.autorizar + ConfigController.autorizar.
import { admin, conUsuario, ErrorHttp, servir } from "../_shared/mod.ts";

const ROLES = ["ADMIN", "MEDICO", "RECEPCION"];

servir(async (req) => {
  const { sb } = await conUsuario(req);
  const c = await req.json();
  if (c.accion !== "autorizar") throw new ErrorHttp(400, "Acción desconocida");

  const franquiciaId = Number(c.franquiciaId);
  const email = String(c.email ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new ErrorHttp(400, "Correo inválido");
  if (!ROLES.includes(c.rol)) throw new ErrorHttp(400, "Rol inválido");
  if (c.password && String(c.password).length < 8) throw new ErrorHttp(400, "La contraseña debe tener al menos 8 caracteres");

  // Solo un ADMIN de esa franquicia (o el super admin) y con suscripción vigente.
  const { data: esAdmin } = await sb.rpc("es_admin", { f: franquiciaId });
  if (!esAdmin) throw new ErrorHttp(403, "Sin permiso");
  const { data: vigente } = await sb.rpc("vigente", { f: franquiciaId });
  if (!vigente) throw new ErrorHttp(402, "Suscripción vencida: solo lectura. Contacta para renovar tu plan.");

  const db = admin();
  let { data: perfil } = await db.from("profiles").select("id").eq("email", email).maybeSingle();
  if (!perfil) {
    // La contraseña solo se aplica a una cuenta nueva: las cuentas son globales y otra franquicia
    // no debe poder cambiarla. Sin contraseña, entra con magic link o Google.
    const { data, error } = await db.auth.admin.createUser({
      email,
      password: c.password || crypto.randomUUID() + crypto.randomUUID(),
      email_confirm: true,
      user_metadata: { nombre: String(c.nombre ?? "").trim() || email },
    });
    if (error) throw new ErrorHttp(400, error.message);
    perfil = { id: data.user.id };
  }
  const { error } = await db.rpc("autorizar_membresia", {
    p_usuario: perfil.id, p_franquicia: franquiciaId, p_rol: c.rol, p_ids: (c.consultorioIds ?? []).map(Number),
  });
  if (error) throw new ErrorHttp(error.code === "P0402" ? 402 : 400, error.message);
  await db.from("bitacora").insert({ usuario_id: (await sb.auth.getUser()).data.user!.id, franquicia_id: franquiciaId, accion: "Autorizó usuario", entidad: "usuario", detalle: email, estado_http: 200 });
  return { id: perfil.id };
});
