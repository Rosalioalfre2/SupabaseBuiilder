import { Acceso } from "./acceso";

const ERRORES: Record<string, string> = {
  google: "No se pudo iniciar sesión con Google.",
  inactivo: "Tu cuenta está desactivada.",
};

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return <Acceso aviso={typeof error === "string" ? ERRORES[error] : undefined} />;
}
