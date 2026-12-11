"use client";

import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import dayjs from "dayjs";
import { parseAsString, useQueryStates } from "nuqs";
import { BarraFiltros } from "@/components/filtros";
import { EntradaFecha } from "@/components/formulario";
import { Cabecera, Fallo } from "@/components/ui";
import { useDatos } from "@/lib/api";

type Resumen = {
  citas: number;
  atendidas: number;
  noAsistio: number;
  canceladas: number;
  consultas: number;
  recetas: number;
  pacientesNuevos: number;
  medicos: { medico: string; citas: number; atendidas: number; consultas: number }[];
};

const RANGO = {
  desde: parseAsString.withDefault(dayjs().startOf("month").format("YYYY-MM-DD")),
  hasta: parseAsString.withDefault(dayjs().format("YYYY-MM-DD")),
};

export default function Reportes() {
  const [{ desde, hasta }, setRango] = useQueryStates(RANGO);
  const valido = !!desde && !!hasta && desde <= hasta;
  const { datos, error } = useDatos<Resumen>(valido ? `/reportes?desde=${desde}&hasta=${hasta}` : null);
  const totales = datos && [
    ["Citas", datos.citas],
    ["Asistieron", datos.atendidas],
    ["No asistieron", datos.noAsistio],
    ["Canceladas", datos.canceladas],
    ["Consultas", datos.consultas],
    ["Recetas emitidas", datos.recetas],
    ["Pacientes nuevos (franquicia)", datos.pacientesNuevos],
  ] as const;
  return (
    <Stack spacing={3}>
      <Cabecera titulo="Reportes" descripcion="Actividad del consultorio activo en el periodo elegido." />
      <BarraFiltros>
        <EntradaFecha compacto etiqueta="Desde" valor={desde} alCambiar={(v) => setRango({ desde: v })} sx={{ width: 180 }} />
        <EntradaFecha compacto etiqueta="Hasta" valor={hasta} alCambiar={(v) => setRango({ hasta: v })} sx={{ width: 180 }} />
      </BarraFiltros>
      {!valido && <Fallo>La fecha inicial debe ser anterior o igual a la final.</Fallo>}
      <Fallo>{error}</Fallo>
      {totales && (
        <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: "wrap" }}>
          {totales.map(([etiqueta, valor]) => (
            <Paper key={etiqueta} variant="outlined" sx={{ p: 2, minWidth: 160, flex: "1 1 160px" }}>
              <Typography variant="h4" component="p">
                {valor}
              </Typography>
              <Typography color="text.secondary">{etiqueta}</Typography>
            </Paper>
          ))}
        </Stack>
      )}
      {datos && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Médico</TableCell>
                <TableCell align="right">Citas (sin canceladas)</TableCell>
                <TableCell align="right">Asistieron</TableCell>
                <TableCell align="right">Consultas</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {datos.medicos.map((m) => (
                <TableRow key={m.medico}>
                  <TableCell>{m.medico}</TableCell>
                  <TableCell align="right">{m.citas}</TableCell>
                  <TableCell align="right">{m.atendidas}</TableCell>
                  <TableCell align="right">{m.consultas}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Stack>
  );
}
