"use client";

import Stack from "@mui/material/Stack";
import { CamposColor } from "@/components/crud";
import { Archivo, Campo, Formulario } from "@/components/formulario";
import { Cabecera, Cargando, Fallo, Seccion } from "@/components/ui";
import { api, subir, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";
import type { Franquicia } from "@/lib/tipos";
import { coloresEfectivos } from "../../../tema";
import { Logo, recargarTodo } from "../comun";

export default function Marca() {
  const { datos: f, error, cargando } = useDatos<Franquicia>("/config/franquicia");
  return (
    <Stack spacing={3}>
      <Cabecera titulo="Marca" descripcion="Nombre, colores y logo de la franquicia: aparecen en la aplicación, en las recetas, en los correos y en el enlace público." />
      <Fallo>{error}</Fallo>
      {cargando && <Cargando mensaje="Cargando la marca…" forma="formulario" />}
      {f && (
        <>
          <Seccion titulo="Nombre y colores">
            <Formulario
              esquema={esquemas.marca}
              valores={{ nombre: f.nombre, ...coloresEfectivos(f) }}
              accion={(v) => api("/config/franquicia", { method: "PUT", json: v }).then(recargarTodo)}
            >
              <Campo etiqueta="Nombre" name="nombre" required />
              <CamposColor />
            </Formulario>
          </Seccion>
          <Seccion titulo="Logo" descripcion="PNG o JPEG de hasta 2 MB. Los consultorios sin logo propio usan este.">
            {f.logoKey && <Logo src={`/api/public/logos/franquicia/${f.id}?v=${f.logoKey}`} />}
            <Archivo etiqueta="Subir logo" accept="image/png,image/jpeg" accion={(a) => subir("/config/franquicia/logo", a).then(recargarTodo)} />
          </Seccion>
        </>
      )}
    </Stack>
  );
}
