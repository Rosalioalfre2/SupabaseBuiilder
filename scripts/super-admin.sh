#!/usr/bin/env bash
# Crea (o promueve) la cuenta de super admin de la plataforma.
# Uso: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... ./scripts/super-admin.sh correo contraseña
set -euo pipefail
email="${1:?correo}"; password="${2:?contraseña}"
: "${SUPABASE_URL:=http://127.0.0.1:54321}"; : "${SUPABASE_SERVICE_ROLE_KEY:?falta SUPABASE_SERVICE_ROLE_KEY}"
auth=(-H "apikey: $SUPABASE_SERVICE_ROLE_KEY" -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" -H "Content-Type: application/json")
curl -fsS "${auth[@]}" -X POST "$SUPABASE_URL/auth/v1/admin/users" \
  -d "$(printf '{"email":"%s","password":"%s","email_confirm":true,"user_metadata":{"nombre":"Super admin"}}' "$email" "$password")" >/dev/null || echo "(la cuenta ya existía)"
curl -fsS "${auth[@]}" -X PATCH "$SUPABASE_URL/rest/v1/profiles?email=eq.$(printf %s "$email" | tr 'A-Z' 'a-z')" -d '{"super_admin":true}' >/dev/null
echo "Super admin listo: $email"
