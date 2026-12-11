# SupabaseBuilder — MiPaciente sobre Supabase

MiPaciente (agenda, expedientes, recetas, multi-franquicia) migrado de Spring Boot + Postgres a Supabase.
El código original no se toca; esto es una copia adaptada.

| Antes (Spring) | Ahora (Supabase) |
|---|---|
| Login propio con JWT + cookie, Google OAuth | Supabase Auth (correo/contraseña, magic link, Google) |
| `@TenantId` de Hibernate, `@PreAuthorize`, `Suscripcion`, `Limites` | RLS + triggers (`supabase/migrations/*_seguridad.sql`) |
| Controladores REST | Tablas con RLS y RPC (`*_rpc.sql`); `src/lib/supabase/rutas.ts` responde las mismas rutas que usaba el frontend |
| Disco local (`Almacen`) | Storage, bucket privado `archivos` |
| PDF de receta (OpenPDF), correos (JavaMail) | Edge Functions `receta-pdf` y `correo` |
| Alta de usuarios con contraseña (BCrypt) | Edge Function `usuarios` (Auth admin API) |
| Bitácora con `@Bitacora` | Triggers `auditar` + RPC `registrar_bitacora` |

## Arrancar en local
Requisitos: Node 20+, Docker.

```bash
npm install
npx supabase start                      # imprime URL, anon key y service_role key
cp .env.example .env.local              # pegar las claves
npx supabase db reset                   # aplica supabase/migrations
./scripts/super-admin.sh tu@correo.com 'una-clave-larga'   # SUPABASE_SERVICE_ROLE_KEY en el entorno
cp supabase/functions/.env.example supabase/functions/.env
npx supabase functions serve --env-file supabase/functions/.env
npm run dev                             # http://localhost:3000
```

Correos de prueba (confirmaciones, magic link): Mailpit en http://127.0.0.1:54324. Studio: http://127.0.0.1:54323.

## Google
Crear credenciales OAuth con redirect `http://127.0.0.1:54321/auth/v1/callback`, ponerlas en `supabase/.env`
(ver `supabase/.env.example`) y reiniciar `supabase start`.

## Notas de la migración
- Los ids de usuario pasan de `bigint` a `uuid` (los de Auth); el resto de ids sigue siendo `bigint`.
- El contexto activo (franquicia y consultorio) vive en `localStorage`; `rpc me()` lo valida contra las membresías.
- El borrado sigue siendo lógico (`eliminado`); las listas filtran `eliminado is null`.
- Las notas con formato se limpian con DOMPurify al mostrarse (Spring las limpiaba con Jsoup al guardar).
- Quedó fuera: límite de intentos de login (lo da Supabase Auth) y el cálculo de "login fallido" en la bitácora.
