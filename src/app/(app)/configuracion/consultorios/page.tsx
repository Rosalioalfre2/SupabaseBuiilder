"use client";

import Divider from "@mui/material/Divider";
import MuiLink from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import { AccionesFila, BotonNuevo, CamposColor, CeldaMarca, ChipEstado, useAccionConfirmada, useModal } from "@/components/crud";
import { FILTRO_ESTADO, useFiltros } from "@/components/filtros";
import { Archivo, Campo, CampoTelefono, Casilla, Formulario, Modal } from "@/components/formulario";
import { Cabecera, Fallo, Rejilla, Tabla } from "@/components/ui";
import { api, subir, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";
import type { Consultorio, Franquicia } from "@/lib/tipos";
import { coloresEfectivos } from "../../../tema";
import { Logo, recargarTodo } from "../comun";

function Campos({ conEstado }: { conEstado?: boolean }) {
  return (
    <>
      <Campo etiqueta="Nombre" name="nombre" required />
      <Rejilla>
        <Campo etiqueta="Dirección" name="direccion" />
        <CampoTelefono etiqueta="Teléfono" name="telefono" />
        <Campo etiqueta="Enlace de Google Maps" name="mapsUrl" type="url" placeholder="https://maps.app.goo.gl/…" />
        <Campo etiqueta="Enlace de Waze" name="wazeUrl" type="url" placeholder="https://waze.com/ul/…" />
        <CampoTelefono etiqueta="WhatsApp" name="whatsapp" helperText="Con código de país." />
      </Rejilla>
      <Divider />
      <CamposColor heredable />
      {conEstado && <Casilla etiqueta="Activo" name="activo" />}
    </>
  );
}

export default function Consultorios() {
  const { datos: f } = useDatos<Franquicia>("/config/franquicia");
  const { datos, error, cargando } = useDatos<Consultorio[]>("/config/consultorios");
  const { nuevo, editado, abrirNuevo, editar, cerrar } = useModal<Consultorio>();
  const { ejecutar: eliminar, enCurso } = useAccionConfirmada(recargarTodo);
  const deFranquicia = coloresEfectivos(f);
  // A consultorio starts from its own colors where it has them, otherwise from the franquicia's.
  const colores = (c?: Consultorio) =>
    coloresEfectivos({
      color: c?.color ?? deFranquicia.color,
      colorSecundario: c?.colorSecundario ?? deFranquicia.colorSecundario,
      colorOscuro: c?.colorOscuro ?? deFranquicia.colorOscuro,
      colorSecundarioOscuro: c?.colorSecundarioOscuro ?? deFranquicia.colorSecundarioOscuro,
    });
  const hereda = (c: Consultorio) => !c.color && !c.colorSecundario && !c.colorOscuro && !c.colorSecundarioOscuro;
  const { filtradas, barra, activos } = useFiltros(datos, {
    buscar: "Buscar consultorio",
    texto: (c) => `${c.nombre} ${c.direccion ?? ""} ${c.telefono ?? ""}`,
    filtros: [{ clave: "estado", etiqueta: "Estado", opciones: FILTRO_ESTADO("Activos", "Inactivos"), coincide: (c, v) => c.activo === (v === "si") }],
  });
  return (
    <Stack spacing={3}>
      <Cabecera titulo="Consultorios" descripcion="Las sucursales de la franquicia. Cada una puede tener sus propios colores y logo; si no, usa los de la franquicia.">
        <BotonNuevo onClick={abrirNuevo}>Nuevo consultorio</BotonNuevo>
      </Cabecera>
      <Fallo>{error}</Fallo>
      {barra}
      <Tabla
        cabeceras={["Consultorio", "Dirección", "Teléfono", "Enlaces", "Estado", "Acciones"]}
        cargando={cargando && "Cargando consultorios…"}
        vacio={filtradas.length === 0 && (activos ? "Ningún consultorio coincide con los filtros." : "Aún no hay consultorios.")}
      >
        {filtradas.map((c) => (
          <TableRow key={c.id} hover>
            <CeldaMarca color={c.color ?? deFranquicia.color}>{c.nombre}</CeldaMarca>
            <TableCell>{c.direccion ?? "—"}</TableCell>
            <TableCell>{c.telefono ?? "—"}</TableCell>
            <TableCell>
              <Stack direction="row" spacing={1.5}>
                {c.mapsUrl && <MuiLink href={c.mapsUrl} target="_blank" rel="noopener noreferrer">Maps</MuiLink>}
                {c.wazeUrl && <MuiLink href={c.wazeUrl} target="_blank" rel="noopener noreferrer">Waze</MuiLink>}
                {c.whatsapp && <MuiLink href={`https://wa.me/${c.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">WhatsApp</MuiLink>}
                {!c.mapsUrl && !c.wazeUrl && !c.whatsapp && "—"}
              </Stack>
            </TableCell>
            <TableCell>
              <ChipEstado activo={c.activo} />
            </TableCell>
            <AccionesFila
              alEditar={() => editar(c)}
              eliminando={enCurso === `/config/consultorios/${c.id}`}
              alEliminar={() => eliminar(`/config/consultorios/${c.id}`, `¿Eliminar el consultorio «${c.nombre}»? Sus citas y consultas se conservan.`)}
            />
          </TableRow>
        ))}
      </Tabla>

      <Modal abierto={nuevo} titulo="Nuevo consultorio" cerrar={cerrar}>
        <Formulario
          esquema={esquemas.consultorio}
          valores={{ nombre: "", direccion: "", telefono: "", mapsUrl: "", wazeUrl: "", whatsapp: "", ...colores(), heredarColor: true, activo: true }}
          etiqueta="Crear consultorio"
          alCancelar={cerrar}
          accion={(v) => api("/config/consultorios", { json: v }).then(recargarTodo)}
        >
          <Campos />
        </Formulario>
      </Modal>

      <Modal abierto={!!editado} titulo="Editar consultorio" cerrar={cerrar}>
        {editado && (
          <Stack spacing={2}>
            <Formulario
              esquema={esquemas.consultorio}
              valores={{
                nombre: editado.nombre,
                direccion: editado.direccion ?? "",
                telefono: editado.telefono ?? "",
                mapsUrl: editado.mapsUrl ?? "",
                wazeUrl: editado.wazeUrl ?? "",
                whatsapp: editado.whatsapp ?? "",
                ...colores(editado),
                heredarColor: hereda(editado),
                activo: editado.activo,
              }}
              alCancelar={cerrar}
              accion={(v) => api(`/config/consultorios/${editado.id}`, { method: "PUT", json: v }).then(recargarTodo)}
            >
              <Campos conEstado />
            </Formulario>
            {editado.logoKey && <Logo src={`/api/public/logos/consultorio/${editado.id}?v=${editado.logoKey}`} />}
            <Archivo
              etiqueta="Subir logo propio (PNG o JPEG, máx. 2 MB)"
              accept="image/png,image/jpeg"
              accion={(a) => subir(`/config/consultorios/${editado.id}/logo`, a).then(recargarTodo)}
            />
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}
