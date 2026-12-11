"use client";

import EditIcon from "@mui/icons-material/EditOutlined";
import Stack from "@mui/material/Stack";
import type { GridColDef } from "@mui/x-data-grid";
import { BotonNuevo, TablaDatos, useModal } from "@/components/crud";
import { Campo, CampoNumero, Casilla, Formulario, Modal } from "@/components/formulario";
import { Accion, Cabecera, Fallo, Rejilla } from "@/components/ui";
import { api, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";
import type { Plan } from "@/lib/tipos";

const limite = (v: number | null) => v ?? "Ilimitado";
const mb = (v: number | null) => (v === null ? "Ilimitado" : v >= 1024 ? `${v / 1024} GB` : `${v} MB`);
const texto = (v: number | null) => (v === null ? "" : String(v));

export default function Planes() {
  const { datos, error, recargar, cargando } = useDatos<Plan[]>("/planes");
  const { nuevo, editado, abrirNuevo, editar, cerrar } = useModal<Plan>();

  const campos = (
    <>
      <Campo etiqueta="Nombre" name="nombre" required />
      <CampoNumero etiqueta="Precio mensual" name="precioUsd" decimales={2} sufijo="USD" required />
      <Rejilla>
        <CampoNumero etiqueta="Pacientes" name="maxPacientes" helperText="Vacío = ilimitado" />
        <CampoNumero etiqueta="Usuarios" name="maxUsuarios" helperText="Vacío = ilimitado" />
        <CampoNumero etiqueta="Consultorios" name="maxConsultorios" helperText="Vacío = ilimitado" />
        <CampoNumero etiqueta="Almacenamiento (MB)" name="maxMb" helperText="Vacío = ilimitado. 1024 MB = 1 GB" />
      </Rejilla>
      <Casilla etiqueta="Exclusivo (solo se ofrece a la franquicia que ya lo tiene)" name="exclusivo" />
    </>
  );

  return (
    <Stack spacing={3}>
      <Cabecera titulo="Planes" descripcion="Límites y precio de cada plan. Un cambio aplica de inmediato a todas las franquicias que lo usan.">
        <BotonNuevo onClick={abrirNuevo}>Nuevo plan</BotonNuevo>
      </Cabecera>
      <Fallo>{error}</Fallo>
      <TablaDatos
        rows={datos}
        loading={cargando}
        columns={
          [
            { field: "nombre", headerName: "Plan", flex: 1, minWidth: 160, valueGetter: (_, p) => p.nombre + (p.exclusivo ? " · exclusivo" : "") },
            { field: "precioUsd", headerName: "USD/mes", width: 110, valueGetter: (v) => `$${v}` },
            { field: "maxPacientes", headerName: "Pacientes", width: 120, valueGetter: limite },
            { field: "maxUsuarios", headerName: "Usuarios", width: 110, valueGetter: limite },
            { field: "maxConsultorios", headerName: "Consultorios", width: 130, valueGetter: limite },
            { field: "maxMb", headerName: "Almacenamiento", width: 150, valueGetter: mb },
            {
              field: "acciones",
              headerName: "Acciones",
              width: 100,
              sortable: false,
              filterable: false,
              renderCell: ({ row: p }) => (
                <Accion titulo="Editar" onClick={() => editar(p)}>
                  <EditIcon fontSize="small" />
                </Accion>
              ),
            },
          ] satisfies GridColDef<Plan>[]
        }
      />

      <Modal abierto={nuevo} titulo="Nuevo plan" cerrar={cerrar}>
        <Formulario
          esquema={esquemas.plan}
          valores={{ nombre: "", precioUsd: "", maxPacientes: "", maxUsuarios: "", maxConsultorios: "", maxMb: "", exclusivo: false }}
          etiqueta="Crear plan"
          exito="Plan creado"
          alCancelar={cerrar}
          accion={(v) => api("/planes", { json: v }).then(recargar).then(cerrar)}
        >
          {campos}
        </Formulario>
      </Modal>

      <Modal abierto={!!editado} titulo="Editar plan" cerrar={cerrar}>
        {editado && (
          <Formulario
            esquema={esquemas.plan}
            valores={{
              nombre: editado.nombre,
              precioUsd: String(editado.precioUsd),
              maxPacientes: texto(editado.maxPacientes),
              maxUsuarios: texto(editado.maxUsuarios),
              maxConsultorios: texto(editado.maxConsultorios),
              maxMb: texto(editado.maxMb),
              exclusivo: editado.exclusivo,
            }}
            exito="Plan guardado"
            alCancelar={cerrar}
            accion={(v) => api(`/planes/${editado.id}`, { method: "PUT", json: v }).then(recargar).then(cerrar)}
          >
            {campos}
          </Formulario>
        )}
      </Modal>
    </Stack>
  );
}
