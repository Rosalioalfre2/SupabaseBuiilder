"use client";

import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import VisibilityIcon from "@mui/icons-material/VisibilityOutlined";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import MuiLink from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { GridColDef } from "@mui/x-data-grid";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useDebounce } from "use-debounce";
import { BotonNuevo, TablaDatos, propsPaginaServidor, useAccionConfirmada } from "@/components/crud";
import { BarraFiltros, FiltroOpcion, FiltroTexto } from "@/components/filtros";
import { Formulario, Modal } from "@/components/formulario";
import { Accion, Cabecera, Fallo } from "@/components/ui";
import { api, edad, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";
import { useSesion } from "@/lib/tienda";
import type { Paciente } from "@/lib/tipos";
import { CamposPaciente, valoresPaciente } from "./campos";

const PAGINA = 50;
const FILTROS = {
  q: parseAsString.withDefault(""),
  sexo: parseAsString.withDefault(""),
  alergias: parseAsString.withDefault(""),
  pagina: parseAsInteger.withDefault(0),
};
const COLUMNAS_BASE: GridColDef<Paciente>[] = [
  {
    field: "paciente",
    headerName: "Paciente",
    flex: 2,
    minWidth: 240,
    renderCell: ({ row: p }) => (
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0 }}>
        <Avatar
          alt=""
          src={p.fotoKey ? `/api/pacientes/${p.id}/foto?v=${p.fotoKey}` : undefined}
          sx={{ width: 36, height: 36, fontSize: 14, fontWeight: 600, bgcolor: "action.selected", color: "text.primary" }}
        >
          {p.nombres[0]}
          {p.apellidos[0]}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <MuiLink component={Link} href={`/pacientes/${p.id}`} underline="hover" color="text.primary" sx={{ fontWeight: 600 }}>
            {p.apellidos}, {p.nombres}
          </MuiLink>
          {p.alergias && (
            <Typography variant="caption" color="error" component="p">
              Alergias: {p.alergias}
            </Typography>
          )}
        </Box>
      </Stack>
    ),
  },
  { field: "documento", headerName: "Documento", flex: 1, minWidth: 130, valueGetter: (v) => v ?? "—" },
  { field: "edad", headerName: "Edad", width: 110, valueGetter: (_, p) => (p.fechaNacimiento ? `${edad(p.fechaNacimiento)} años` : "—") },
  { field: "telefono", headerName: "Teléfono", flex: 1, minWidth: 130, valueGetter: (v) => v ?? "—" },
];

export default function Pacientes() {
  const router = useRouter();
  const [nuevo, setNuevo] = useState(false);
  // Filters and page live in the URL, so a filtered list can be bookmarked, shared or opened in another tab.
  const [{ q, sexo, alergias, pagina }, setFiltros] = useQueryStates(FILTROS);
  // Any filter change goes back to the first page.
  const filtrar = (cambio: Partial<{ q: string; sexo: string; alergias: string }>) => setFiltros({ ...cambio, pagina: 0 });
  // Wait for a pause in typing before asking the server.
  const [buscado] = useDebounce(q, 300);
  const { clinico } = useSesion();
  const { datos, error, cargando, recargar } = useDatos<Paciente[]>(
    `/pacientes?q=${encodeURIComponent(buscado)}&sexo=${sexo}&conAlergias=${alergias === "true"}&pagina=${pagina}`,
  );
  const propsTabla = propsPaginaServidor(datos, pagina, PAGINA, (p) => setFiltros({ pagina: p }));
  const { ejecutar: eliminar, enCurso } = useAccionConfirmada(recargar);
  const columnas: GridColDef<Paciente>[] = [
    ...COLUMNAS_BASE,
    {
      field: "acciones",
      headerName: "Acciones",
      width: clinico ? 130 : 90,
      renderCell: ({ row: p }) => (
        <>
          <Accion titulo="Ver expediente" href={`/pacientes/${p.id}`}>
            <VisibilityIcon fontSize="small" />
          </Accion>
          {clinico && (
            <Accion
              titulo="Eliminar"
              peligro
              cargando={enCurso === `/pacientes/${p.id}`}
              onClick={() => eliminar(`/pacientes/${p.id}`, `¿Eliminar a ${p.nombres} ${p.apellidos}? Su expediente dejará de aparecer.`, { exito: "Paciente eliminado" })}
            >
              <DeleteIcon fontSize="small" />
            </Accion>
          )}
        </>
      ),
    },
  ];
  const cerrar = () => setNuevo(false);
  return (
    <Stack spacing={3}>
      <Cabecera titulo="Pacientes" descripcion="Busca a alguien para abrir su expediente o registra un paciente nuevo.">
        <BotonNuevo onClick={() => setNuevo(true)}>Nuevo paciente</BotonNuevo>
      </Cabecera>
      <Modal abierto={nuevo} titulo="Nuevo paciente" cerrar={cerrar}>
        <Formulario
          esquema={esquemas.paciente}
          valores={valoresPaciente()}
          exito="Paciente creado"
          etiqueta="Crear paciente"
          alCancelar={cerrar}
          accion={async (v) => {
            const p = await api<Paciente>("/pacientes", { json: v });
            router.push(`/pacientes/${p.id}`);
          }}
        >
          <CamposPaciente />
        </Formulario>
      </Modal>
      <BarraFiltros
        resumen={datos ? `${datos.length}${datos.length === PAGINA ? "+" : ""} en esta página` : undefined}
        alLimpiar={q || sexo || alergias ? () => filtrar({ q: "", sexo: "", alergias: "" }) : undefined}
      >
        <FiltroTexto etiqueta="Buscar por nombre o documento" valor={q} alCambiar={(v) => filtrar({ q: v })} />
        <FiltroOpcion
          etiqueta="Sexo"
          valor={sexo}
          alCambiar={(v) => filtrar({ sexo: v })}
          opciones={[{ valor: "F", texto: "Femenino" }, { valor: "M", texto: "Masculino" }]}
        />
        <FiltroOpcion
          etiqueta="Alergias"
          valor={alergias}
          alCambiar={(v) => filtrar({ alergias: v })}
          opciones={[{ valor: "true", texto: "Con alergias registradas" }]}
        />
      </BarraFiltros>
      <Fallo>{error}</Fallo>
      <TablaDatos
        rows={datos ?? []}
        columns={columnas}
        loading={cargando}
        {...propsTabla}
        localeText={{ noRowsLabel: q || sexo || alergias ? "Nadie coincide con los filtros." : "Aún no hay pacientes. Registra el primero con «Nuevo paciente»." }}
      />
    </Stack>
  );
}
