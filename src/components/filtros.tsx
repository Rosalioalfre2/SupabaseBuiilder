"use client";

import ClearIcon from "@mui/icons-material/Clear";
import SearchIcon from "@mui/icons-material/Search";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState, type ReactNode } from "react";

type Opcion = { valor: string; texto: string };

/** Row of filters above a table: fields on the left, the result count and "clear" on the right. */
export function BarraFiltros({ children, resumen, alLimpiar }: { children: ReactNode; resumen?: string; alLimpiar?: () => void }) {
  return (
    <Stack direction="row" spacing={1.5} useFlexGap role="search" sx={{ flexWrap: "wrap", alignItems: "center" }}>
      {children}
      {alLimpiar && (
        <Button color="inherit" size="small" startIcon={<ClearIcon />} onClick={alLimpiar}>
          Quitar filtros
        </Button>
      )}
      {resumen && (
        <Typography variant="body2" color="text.secondary" sx={{ ml: "auto" }} aria-live="polite">
          {resumen}
        </Typography>
      )}
    </Stack>
  );
}

export function FiltroTexto({ etiqueta, valor, alCambiar }: { etiqueta: string; valor: string; alCambiar: (v: string) => void }) {
  return (
    <TextField
      type="search"
      placeholder={etiqueta}
      value={valor}
      onChange={(e) => alCambiar(e.target.value)}
      fullWidth={false}
      size="small"
      slotProps={{
        htmlInput: { "aria-label": etiqueta },
        input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> },
      }}
      sx={{ width: { xs: "100%", sm: 280 } }}
    />
  );
}

/** Dropdown filter; the empty value means "any". */
export function FiltroOpcion({
  etiqueta,
  valor,
  alCambiar,
  opciones,
}: {
  etiqueta: string;
  valor: string;
  alCambiar: (v: string) => void;
  opciones: Opcion[];
}) {
  return (
    <TextField
      select
      label={etiqueta}
      value={valor}
      onChange={(e) => alCambiar(e.target.value)}
      fullWidth={false}
      size="small"
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      sx={{ minWidth: 170, width: { xs: "100%", sm: "auto" } }}
    >
      <option value="">Todos</option>
      {opciones.map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.texto}
        </option>
      ))}
    </TextField>
  );
}

export type Filtro<T> = { clave: string; etiqueta: string; opciones: Opcion[]; coincide: (fila: T, valor: string) => boolean };

/**
 * Client-side filtering for a list already in memory: a free-text search over `texto(fila)`
 * plus any number of dropdown filters. Returns the filtered rows and the bar to render.
 */
export function useFiltros<T>(filas: T[] | undefined, { buscar, texto, filtros = [] }: { buscar: string; texto: (fila: T) => string; filtros?: Filtro<T>[] }) {
  const [q, setQ] = useState("");
  const [elegidos, setElegidos] = useState<Record<string, string>>({});
  const aguja = q.trim().toLowerCase();
  const filtradas = (filas ?? []).filter(
    (f) => (!aguja || texto(f).toLowerCase().includes(aguja)) && filtros.every((d) => !elegidos[d.clave] || d.coincide(f, elegidos[d.clave])),
  );
  const activos = !!aguja || Object.values(elegidos).some(Boolean);
  const barra = (
    <BarraFiltros
      resumen={filas ? (activos ? `${filtradas.length} de ${filas.length}` : `${filas.length} en total`) : undefined}
      alLimpiar={activos ? () => { setQ(""); setElegidos({}); } : undefined}
    >
      <FiltroTexto etiqueta={buscar} valor={q} alCambiar={setQ} />
      {filtros.map((d) => (
        <FiltroOpcion key={d.clave} etiqueta={d.etiqueta} opciones={d.opciones} valor={elegidos[d.clave] ?? ""} alCambiar={(v) => setElegidos({ ...elegidos, [d.clave]: v })} />
      ))}
    </BarraFiltros>
  );
  return { filtradas, barra, activos };
}

export const FILTRO_ESTADO = (activo: string, inactivo: string) => [
  { valor: "si", texto: activo },
  { valor: "no", texto: inactivo },
];
