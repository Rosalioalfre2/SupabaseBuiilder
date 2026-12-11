import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const cabeceras = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export const json = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cabeceras, "Content-Type": "application/json" } });

/** El frontend lee `detail` (igual que el ProblemDetail de Spring). */
export class ErrorHttp extends Error {
  constructor(readonly estado: number, mensaje: string) {
    super(mensaje);
  }
}

export const admin = (): SupabaseClient =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

/** Cliente con la identidad de quien llama: RLS decide qué ve. */
export async function conUsuario(req: Request) {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) throw new ErrorHttp(401, "No autenticado");
  return { sb, usuario: data.user };
}

export function servir(manejador: (req: Request) => Promise<unknown>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cabeceras });
    try {
      return json((await manejador(req)) ?? {});
    } catch (e) {
      if (e instanceof ErrorHttp) return json({ detail: e.message }, e.estado);
      console.error(e);
      return json({ detail: e instanceof Error ? e.message : "Error interno" }, 500);
    }
  });
}

export const zona = () => Deno.env.get("APP_ZONA") ?? "America/El_Salvador";
