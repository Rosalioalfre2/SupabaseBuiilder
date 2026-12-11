"use client";

import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/EditOutlined";
import SettingsIcon from "@mui/icons-material/SettingsOutlined";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { GridColDef } from "@mui/x-data-grid";
import { BotonNuevo, CamposColor, ChipEstado, TablaDatos, useAccionConfirmada, useModal } from "@/components/crud";
import { FILTRO_ESTADO, useFiltros } from "@/components/filtros";
import { Campo, CampoFecha, Casilla, Formulario, Modal, Selector } from "@/components/formulario";
import { Accion, Cabecera, Fallo, Muestra, Rejilla } from "@/components/ui";
import { api, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";
import type { Franquicia, Plan } from "@/lib/tipos";
import dayjs from "dayjs";
import { COLOR, coloresEfectivos } from "../../tema";

const ADMIN_VACIO = { adminEmail: "", adminNombre: "", adminPassword: "" };

function CamposAdmin({ obligatorio, ayuda }: { obligatorio?: boolean; ayuda: string }) {
  return (
    <>
      <Rejilla>
        <Campo etiqueta="Correo" name="adminEmail" type="email" required={obligatorio} />
        <Campo etiqueta="Nombre" name="adminNombre" />
      </Rejilla>
      <Campo etiqueta="Contraseña inicial (opcional)" name="adminPassword" type="password" autoComplete="new-password" helperText={ayuda} />
    </>
  );
}

/** An exclusive plan is only offered to the franquicia it was made for. */
function CamposPlan({ planes, actual }: { planes: Plan[]; actual?: number }) {
  return (
    <Rejilla>
      <Selector etiqueta="Plan" name="planId" required>
        {planes.filter((p) => !p.exclusivo || p.id === actual).map((p) => (
          <option key={p.id} value={p.id}>{p.nombre} (${p.precioUsd}/mes){p.exclusivo ? " · exclusivo" : ""}</option>
        ))}
      </Selector>
      <CampoFecha etiqueta="Pagado hasta" name="vence" required />
    </Rejilla>
  );
}

export default function Franquicias() {
  const { datos, error, recargar, cargando } = useDatos<Franquicia[]>("/franquicias");
  const { datos: planes = [] } = useDatos<Plan[]>("/planes");
  const { nuevo, editado, abrirNuevo, editar, cerrar } = useModal<Franquicia>();
  const { ejecutar: eliminar, enCurso } = useAccionConfirmada(recargar);
  const { filtradas, barra, activos } = useFiltros(datos, {
    buscar: "Buscar por nombre o administrador",
    texto: (f) => `${f.nombre} ${f.admins ?? ""}`,
    filtros: [
      { clave: "estado", etiqueta: "Estado", opciones: FILTRO_ESTADO("Activas", "Inactivas"), coincide: (f, v) => f.activo === (v === "si") },
      {
        clave: "consultorios",
        etiqueta: "Consultorios",
        opciones: [{ valor: "con", texto: "Con consultorios" }, { valor: "sin", texto: "Sin consultorios" }],
        coincide: (f, v) => ((f.consultorios ?? 0) > 0) === (v === "con"),
      },
    ],
  });

  return (
    <Stack spacing={3}>
      <Cabecera titulo="Franquicias" descripcion="Cada franquicia tiene sus propios consultorios, usuarios y pacientes.">
        <BotonNuevo onClick={abrirNuevo}>Nueva franquicia</BotonNuevo>
      </Cabecera>
      <Fallo>{error}</Fallo>
      {barra}
      <TablaDatos
        rows={filtradas}
        loading={cargando}
        localeText={{ noRowsLabel: activos ? "Ninguna franquicia coincide con los filtros." : "Aún no hay franquicias. Crea la primera con «Nueva franquicia»." }}
        columns={
          [
            {
              field: "nombre",
              headerName: "Franquicia",
              flex: 1.4,
              minWidth: 220,
              renderCell: ({ row: f }) => (
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", fontWeight: 600 }}>
                  <Muestra color={f.color ?? COLOR} />
                  <span>{f.nombre}</span>
                </Stack>
              ),
            },
            { field: "admins", headerName: "Administradores", flex: 2, minWidth: 240, valueGetter: (v) => v || "Sin administrador" },
            { field: "consultorios", headerName: "Consultorios", type: "number", width: 130 },
            { field: "plan", headerName: "Plan", width: 130 },
            {
              field: "vence",
              headerName: "Vence",
              width: 130,
              renderCell: ({ row: f }) => (
                <span style={dayjs(f.vence).isBefore(dayjs(), "day") ? { color: "#d32f2f", fontWeight: 600 } : undefined}>{dayjs(f.vence).format("DD/MM/YYYY")}</span>
              ),
            },
            {
              field: "activo",
              headerName: "Estado",
              width: 120,
              renderCell: ({ row: f }) => <ChipEstado activo={f.activo} textos={["Activa", "Inactiva"]} />,
            },
            {
              field: "acciones",
              headerName: "Acciones",
              width: 150,
              sortable: false,
              filterable: false,
              renderCell: ({ row: f }) => (
                <>
                  <Accion titulo="Configurar consultorios, usuarios y marca" href={`/franquicias/${f.id}`}>
                    <SettingsIcon fontSize="small" />
                  </Accion>
                  <Accion titulo="Editar" onClick={() => editar(f)}>
                    <EditIcon fontSize="small" />
                  </Accion>
                  <Accion
                    titulo="Eliminar"
                    peligro
                    cargando={enCurso === `/franquicias/${f.id}`}
                    onClick={() => eliminar(`/franquicias/${f.id}`, `¿Eliminar la franquicia «${f.nombre}»? No se puede deshacer.`)}
                  >
                    <DeleteIcon fontSize="small" />
                  </Accion>
                </>
              ),
            },
          ] satisfies GridColDef<Franquicia>[]
        }
      />

      <Modal abierto={nuevo} titulo="Nueva franquicia" cerrar={cerrar}>
        <Formulario
          esquema={esquemas.franquiciaNueva}
          valores={{
            nombre: "",
            ...coloresEfectivos(),
            ...ADMIN_VACIO,
            planId: String(planes.find((p) => p.nombre === "Prueba")?.id ?? ""),
            vence: dayjs().add(30, "day").format("YYYY-MM-DD"),
          }}
          etiqueta="Crear franquicia"
          exito="Franquicia creada"
          alCancelar={cerrar}
          accion={(v) => api("/franquicias", { json: v }).then(recargar).then(cerrar)}
        >
          <Campo etiqueta="Nombre" name="nombre" required />
          <CamposColor />
          <CamposPlan planes={planes} />
          <Divider />
          <Typography variant="subtitle2">Administrador de la franquicia</Typography>
          <CamposAdmin obligatorio ayuda="Sin contraseña, esa persona entra con Google usando ese correo." />
        </Formulario>
      </Modal>

      <Modal abierto={!!editado} titulo="Editar franquicia" cerrar={cerrar}>
        {editado && (
          <Formulario
            esquema={esquemas.franquiciaEditada}
            valores={{
              nombre: editado.nombre,
              ...coloresEfectivos(editado),
              activo: editado.activo,
              planId: String(editado.planId),
              vence: editado.vence,
              ...ADMIN_VACIO,
            }}
            exito="Franquicia guardada"
            alCancelar={cerrar}
            accion={(v) => api(`/franquicias/${editado.id}`, { method: "PUT", json: v }).then(recargar).then(cerrar)}
          >
            <Campo etiqueta="Nombre" name="nombre" required />
            <CamposColor />
            <Casilla etiqueta="Activa" name="activo" />
            <CamposPlan planes={planes} actual={editado.planId} />
            <Divider />
            <Typography variant="subtitle2">Añadir un administrador</Typography>
            <Typography variant="body2" color="text.secondary">
              Actuales: {editado.admins || "ninguno"}. Para quitar o cambiar a alguien, entra a la configuración de la franquicia.
            </Typography>
            <CamposAdmin ayuda="Solo se aplica si la cuenta es nueva." />
          </Formulario>
        )}
      </Modal>
    </Stack>
  );
}
