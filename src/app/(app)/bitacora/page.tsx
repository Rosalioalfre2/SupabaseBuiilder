"use client";

import VisibilityIcon from "@mui/icons-material/VisibilityOutlined";
import Chip from "@mui/material/Chip";
import MuiLink from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import type { GridColDef } from "@mui/x-data-grid";
import Link from "next/link";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useDebounce } from "use-debounce";
import { TablaDatos, propsPaginaServidor } from "@/components/crud";
import { BarraFiltros, FiltroOpcion, FiltroTexto } from "@/components/filtros";
import { EntradaFecha } from "@/components/formulario";
import { Accion, Cabecera, Fallo } from "@/components/ui";
import { fechaHora, useDatos } from "@/lib/api";

type Registro = {
  id: number;
  fecha: string;
  usuario: string | null;
  email: string | null;
  consultorio: string | null;
  accion: string;
  entidad: string | null;
  entidadId: number | null;
  detalle: string | null;
  estadoHttp: number | null;
  ip: string | null;
};

const PAGINA = 100;
const SIN_FILTROS = { desde: "", hasta: "", usuario: "", accion: "", entidad: "", rechazadas: "" };
const texto = parseAsString.withDefault("");
const FILTROS = { desde: texto, hasta: texto, usuario: texto, accion: texto, entidad: texto, rechazadas: texto, pagina: parseAsInteger.withDefault(0) };
const ENTIDADES = ["paciente", "cita", "consulta", "receta", "vacuna", "medicacion", "adjunto", "usuario", "consultorio", "franquicia"].map(
  (valor) => ({ valor, texto: valor[0].toUpperCase() + valor.slice(1) }),
);
const COLUMNAS: GridColDef<Registro>[] = [
  { field: "fecha", headerName: "Fecha", width: 170, valueFormatter: (v) => fechaHora(v) },
  { field: "usuario", headerName: "Usuario", flex: 1, minWidth: 160, valueGetter: (v, r) => v ?? r.detalle ?? "—" },
  { field: "accion", headerName: "Acción", flex: 1.4, minWidth: 200 },
  {
    field: "entidad",
    headerName: "Registro",
    width: 150,
    renderCell: ({ row: r }) =>
      !r.entidad ? null : r.entidad === "paciente" && r.entidadId ? (
        <MuiLink component={Link} href={`/pacientes/${r.entidadId}`} underline="hover">
          paciente #{r.entidadId}
        </MuiLink>
      ) : (
        `${r.entidad} #${r.entidadId ?? "?"}`
      ),
  },
  { field: "consultorio", headerName: "Consultorio", flex: 1, minWidth: 140 },
  {
    field: "estadoHttp",
    headerName: "Resultado",
    width: 150,
    renderCell: ({ value }) => {
      const rechazada = !!value && value >= 400;
      return <Chip size="small" variant="outlined" color={rechazada ? "error" : "success"} label={rechazada ? `Rechazada (${value})` : "Correcta"} />;
    },
  },
  { field: "ip", headerName: "IP", width: 130 },
  {
    field: "acciones",
    headerName: "Acciones",
    width: 100,
    renderCell: ({ row: r }) =>
      r.entidad === "paciente" && r.entidadId ? (
        <Accion titulo="Ver expediente" href={`/pacientes/${r.entidadId}`}>
          <VisibilityIcon fontSize="small" />
        </Accion>
      ) : null,
  },
];

export default function Bitacora() {
  const [{ pagina, ...filtros }, setEstado] = useQueryStates(FILTROS);
  // Text filters wait for a pause in typing before asking the server.
  const [aplicados] = useDebounce(filtros, 300);
  const consulta = new URLSearchParams({ ...aplicados, pagina: String(pagina) });
  [...consulta].forEach(([k, v]) => v === "" && consulta.delete(k));
  const { datos, error, cargando } = useDatos<Registro[]>(`/bitacora?${consulta}`);
  const filtrar = (campo: keyof typeof SIN_FILTROS) => (valor: string) => setEstado({ [campo]: valor, pagina: 0 });
  return (
    <Stack spacing={3}>
      <Cabecera titulo="Bitácora" descripcion="Quién hizo qué y cuándo. Los registros no se pueden editar ni borrar." />
      <BarraFiltros alLimpiar={Object.values(filtros).some(Boolean) ? () => setEstado({ ...SIN_FILTROS, pagina: 0 }) : undefined}>
        <EntradaFecha compacto etiqueta="Desde" valor={filtros.desde} alCambiar={filtrar("desde")} sx={{ width: 180 }} />
        <EntradaFecha compacto etiqueta="Hasta" valor={filtros.hasta} alCambiar={filtrar("hasta")} sx={{ width: 180 }} />
        <FiltroTexto etiqueta="Usuario (nombre o correo)" valor={filtros.usuario} alCambiar={filtrar("usuario")} />
        <FiltroTexto etiqueta="Acción contiene" valor={filtros.accion} alCambiar={filtrar("accion")} />
        <FiltroOpcion etiqueta="Tipo de registro" valor={filtros.entidad} alCambiar={filtrar("entidad")} opciones={ENTIDADES} />
        <FiltroOpcion
          etiqueta="Resultado"
          valor={filtros.rechazadas}
          alCambiar={filtrar("rechazadas")}
          opciones={[{ valor: "true", texto: "Solo rechazadas" }]}
        />
      </BarraFiltros>
      <Fallo>{error}</Fallo>
      <TablaDatos
        rows={datos ?? []}
        columns={COLUMNAS}
        loading={cargando}
        {...propsPaginaServidor(datos, pagina, PAGINA, (p) => setEstado({ pagina: p }))}
        localeText={{ noRowsLabel: "Sin registros." }}
      />
    </Stack>
  );
}
