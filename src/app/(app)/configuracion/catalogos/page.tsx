"use client";

import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { NOMBRE_TIPO, type EntradaCatalogo } from "@/components/catalogo";
import { AccionesFila, BotonNuevo, useAccionConfirmada, useModal } from "@/components/crud";
import { useFiltros } from "@/components/filtros";
import { Campo, Formulario, Modal, Selector } from "@/components/formulario";
import { Cabecera, Fallo, Tabla } from "@/components/ui";
import { api, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";

const MAXIMO = 100;

export default function Catalogos() {
  const { datos, error, cargando, recargar } = useDatos<EntradaCatalogo[]>("/catalogo");
  const { nuevo, editado, abrirNuevo, editar, cerrar } = useModal<EntradaCatalogo>();
  const { ejecutar: eliminar, enCurso } = useAccionConfirmada(recargar);
  const { filtradas, barra, activos } = useFiltros(datos, {
    buscar: "Buscar en el catálogo",
    texto: (e) => e.nombre,
    filtros: [
      { clave: "tipo", etiqueta: "Tipo", opciones: Object.entries(NOMBRE_TIPO).map(([valor, texto]) => ({ valor, texto })), coincide: (e, v) => e.tipo === v },
    ],
  });
  return (
    <Stack spacing={3}>
      <Cabecera
        titulo="Catálogos"
        descripcion="Lo que se sugiere al registrar: vacunas, medicamentos, enfermedades, tipos de sangre y tipos de adjunto. Los doctores también añaden entradas desde el propio campo."
      >
        <BotonNuevo onClick={abrirNuevo}>Nueva entrada</BotonNuevo>
      </Cabecera>
      <Fallo>{error}</Fallo>
      {barra}
      <Tabla
        cabeceras={["Nombre", "Tipo", "Acciones"]}
        cargando={cargando && "Cargando catálogos…"}
        vacio={filtradas.length === 0 && (activos ? "Nada coincide con los filtros." : "El catálogo está vacío.")}
      >
        {/* Long lists are capped; the search and the type filter narrow them down. */}
        {filtradas.slice(0, MAXIMO).map((e) => (
          <TableRow key={e.id} hover>
            <TableCell sx={{ fontWeight: 600 }}>{e.nombre}</TableCell>
            <TableCell>
              <Chip size="small" variant="outlined" label={NOMBRE_TIPO[e.tipo]} />
            </TableCell>
            <AccionesFila
              alEditar={() => editar(e)}
              eliminando={enCurso === `/config/catalogo/${e.id}`}
              alEliminar={() => eliminar(`/config/catalogo/${e.id}`, `¿Eliminar «${e.nombre}» del catálogo? Los registros que ya lo usan no cambian.`)}
            />
          </TableRow>
        ))}
      </Tabla>
      {filtradas.length > MAXIMO && (
        <Typography variant="body2" color="text.secondary">
          Se muestran {MAXIMO} de {filtradas.length}. Usa la búsqueda o el filtro por tipo para ver el resto.
        </Typography>
      )}

      <Modal abierto={nuevo} titulo="Nueva entrada de catálogo" cerrar={cerrar}>
        <Formulario
          esquema={esquemas.catalogoNuevo}
          valores={{ tipo: "MEDICAMENTO", nombre: "" }}
          etiqueta="Añadir"
          exito="Entrada añadida"
          alCancelar={cerrar}
          accion={(v) => api("/catalogo", { json: v }).then(recargar).then(cerrar)}
        >
          <Selector etiqueta="Tipo" name="tipo">
            {Object.entries(NOMBRE_TIPO).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </Selector>
          <Campo etiqueta="Nombre" name="nombre" required />
        </Formulario>
      </Modal>

      <Modal abierto={!!editado} titulo="Renombrar entrada" cerrar={cerrar}>
        {editado && (
          <Formulario
            esquema={esquemas.catalogoEditado}
            valores={{ nombre: editado.nombre }}
            exito="Entrada renombrada"
            alCancelar={cerrar}
            accion={(v) => api(`/config/catalogo/${editado.id}`, { method: "PUT", json: v }).then(recargar).then(cerrar)}
          >
            <Campo etiqueta="Nombre" name="nombre" required />
          </Formulario>
        )}
      </Modal>
    </Stack>
  );
}
