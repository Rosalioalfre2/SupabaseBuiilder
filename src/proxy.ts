import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLICAS = /^\/(login|bienvenida|r\/|auth\/|api\/public\/)/;

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // getUser valida el token con Supabase y renueva la cookie; getSession no.
  const { data: { user } } = await supabase.auth.getUser();
  const ruta = request.nextUrl.pathname;

  // Visitantes sin sesión ven la página de ventas en la raíz.
  if (ruta === "/" && !user) return NextResponse.rewrite(new URL("/bienvenida", request.url));
  if (user || PUBLICAS.test(ruta)) return response;
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
