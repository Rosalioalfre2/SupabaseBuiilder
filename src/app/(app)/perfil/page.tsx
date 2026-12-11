"use client";

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import { ImagenSubible } from "@/components/crud";
import { Campo, Formulario } from "@/components/formulario";
import { Cabecera, Cargando, Fallo, Rejilla, Seccion } from "@/components/ui";
import { api, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";

type Perfil = {
  email: string;
  nombre: string;
  especialidad: string | null;
  numeroRegistro: string | null;
  tieneFirma: boolean;
  tieneSello: boolean;
  tienePassword: boolean;
};

export default function MiPerfil() {
  const { datos: p, error, recargar } = useDatos<Perfil>("/perfil");
  if (error) return <Fallo>{error}</Fallo>;
  if (!p) return <Cargando mensaje="Cargando tu perfil…" forma="formulario" />;
  return (
    <Stack spacing={3}>
      <Cabecera titulo="Mi perfil" descripcion="Tus datos profesionales, tu firma y tu contraseña." />
      <Box sx={{ display: "grid", gap: 3, alignItems: "start", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" } }}>
      <Seccion titulo="Datos" descripcion={`${p.email}. Especialidad y registro aparecen en las recetas.`}>
        <Formulario
          esquema={esquemas.perfil}
          valores={{ nombre: p.nombre, especialidad: p.especialidad ?? "", numeroRegistro: p.numeroRegistro ?? "" }}
          exito="Perfil guardado"
          accion={(v) => api("/perfil", { method: "PUT", json: v }).then(recargar)}
        >
          <Campo etiqueta="Nombre" name="nombre" required />
          <Rejilla>
            <Campo etiqueta="Especialidad" name="especialidad" />
            <Campo etiqueta="Número de registro profesional" name="numeroRegistro" />
          </Rejilla>
        </Formulario>
      </Seccion>
      <Seccion titulo="Firma y sello" descripcion="Se imprimen en las recetas que emitas a partir de ahora.">
        <Rejilla>
          <ImagenSubible titulo="Firma" ruta="/perfil/firma" tiene={p.tieneFirma} dibujable />
          <ImagenSubible titulo="Sello" ruta="/perfil/sello" tiene={p.tieneSello} />
        </Rejilla>
      </Seccion>
      <Seccion titulo="Contraseña" descripcion={p.tienePassword ? undefined : "Entras con Google. Puedes añadir una contraseña si quieres."}>
        <Formulario
          esquema={esquemas.password}
          valores={{ actual: "", nueva: "" }}
          etiqueta="Cambiar contraseña"
          exito="Contraseña actualizada"
          limpiar
          accion={(v) => api("/perfil/password", { method: "PUT", json: v }).then(recargar)}
        >
          {p.tienePassword && <Campo etiqueta="Contraseña actual" name="actual" type="password" autoComplete="current-password" required />}
          <Campo etiqueta="Nueva contraseña (mín. 8 caracteres)" name="nueva" type="password" autoComplete="new-password" required />
        </Formulario>
      </Seccion>
      </Box>
    </Stack>
  );
}
