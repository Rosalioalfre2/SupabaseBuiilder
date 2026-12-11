import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import type { ReactNode } from "react";

/** Page header: what this screen is, one line on what it is for, and its main actions on the right. */
export function Cabecera({ titulo, descripcion, children }: { titulo: ReactNode; descripcion?: ReactNode; children?: ReactNode }) {
  return (
    <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: "wrap", alignItems: "flex-end" }}>
      <Box sx={{ flexGrow: 1, minWidth: 200 }}>
        <Typography variant="h4" component="h1">
          {titulo}
        </Typography>
        {descripcion && (
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            {descripcion}
          </Typography>
        )}
      </Box>
      {children}
    </Stack>
  );
}

export function Rejilla({ columnas = 2, children }: { columnas?: number; children: ReactNode }) {
  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: `repeat(${columnas}, minmax(0, 1fr))` } }}>
      {children}
    </Box>
  );
}

export function Seccion({
  titulo,
  descripcion,
  accion,
  children,
}: {
  titulo?: ReactNode;
  descripcion?: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card component="section">
      {titulo && (
        <>
          <Stack direction="row" spacing={2} sx={{ px: 2.5, py: 2, alignItems: "center" }}>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography variant="h6" component="h2">
                {titulo}
              </Typography>
              {descripcion && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, maxWidth: "70ch" }}>
                  {descripcion}
                </Typography>
              )}
            </Box>
            {accion}
          </Stack>
          <Divider />
        </>
      )}
      <CardContent sx={{ display: "grid", gap: 2, gridTemplateColumns: "minmax(0, 1fr)", p: 2.5, "&:last-child": { pb: 2.5 } }}>
        {children}
      </CardContent>
    </Card>
  );
}

/** A labelled fact, e.g. "Edad / 36 años". Renders nothing when there is no value. */
export function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  if (children == null || children === "" || children === false) return null;
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="dt">
        {etiqueta}
      </Typography>
      <Typography component="dd" sx={{ m: 0, fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
        {children}
      </Typography>
    </Box>
  );
}

export function Datos({ children }: { children: ReactNode }) {
  return (
    <Box component="dl" sx={{ m: 0, display: "flex", flexWrap: "wrap", columnGap: 4, rowGap: 1.5 }}>
      {children}
    </Box>
  );
}

/** Row action: an icon with its name as tooltip and accessible label. With `href` it is a real link. */
export function Accion({
  titulo,
  onClick,
  href,
  externo,
  peligro,
  cargando,
  children,
}: {
  titulo: string;
  onClick?: () => void;
  href?: string;
  /** With `href`: a plain link (downloads, other sites) instead of an in-app route. */
  externo?: boolean;
  peligro?: boolean;
  /** Shows a spinner in place of the icon while the action's request is in flight. */
  cargando?: boolean;
  children: ReactNode;
}) {
  const comunes = { size: "small", "aria-label": titulo, color: peligro ? "error" : "default" } as const;
  return (
    <Tooltip title={titulo}>
      {href ? (
        <IconButton {...comunes} component={externo ? "a" : Link} href={href}>
          {children}
        </IconButton>
      ) : (
        <IconButton {...comunes} onClick={onClick} loading={cargando}>
          {children}
        </IconButton>
      )}
    </Tooltip>
  );
}

/** Small swatch showing a brand color next to a name. */
export function Muestra({ color }: { color: string | null }) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{ display: "inline-block", width: 14, height: 14, borderRadius: "4px", flexShrink: 0, bgcolor: color ?? "transparent", border: 1, borderColor: "divider" }}
    />
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderStyle: "dashed", bgcolor: "transparent" }}>
      <Typography color="text.secondary">{children}</Typography>
    </Paper>
  );
}

export function Fallo({ children }: { children?: string }) {
  return children ? <Alert severity="error">{children}</Alert> : null;
}

type Forma = "tabla" | "tarjetas" | "ficha" | "formulario";

/** Placeholder shaped like what is about to appear, with a message saying what is loading. */
export function Cargando({ mensaje = "Cargando…", forma = "tarjetas" }: { mensaje?: string; forma?: Forma }) {
  return (
    <Stack spacing={2} role="status" aria-live="polite" aria-busy="true">
      <Typography variant="body2" color="text.secondary">
        {mensaje}
      </Typography>
      {forma === "ficha" && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack direction="row" spacing={2.5} sx={{ alignItems: "center" }}>
            <Skeleton variant="circular" width={72} height={72} />
            <Box sx={{ flexGrow: 1 }}>
              <Skeleton width="20%" />
              <Skeleton width="45%" height={44} />
            </Box>
          </Stack>
          <Skeleton width="60%" height={40} sx={{ mt: 2 }} />
        </Paper>
      )}
      {forma === "tabla" && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} height={44} />
          ))}
        </Paper>
      )}
      {(forma === "tarjetas" || forma === "ficha") &&
        [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={forma === "ficha" ? 64 : 112} />)}
      {forma === "formulario" && (
        <Rejilla>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} variant="rounded" height={40} />
          ))}
        </Rejilla>
      )}
    </Stack>
  );
}

/**
 * `vacio`: message shown as a single row when there is nothing to list.
 * `cargando`: message shown above skeleton rows while the first load is in flight.
 */
export function Tabla({
  cabeceras,
  vacio,
  cargando,
  children,
}: {
  cabeceras: string[];
  vacio?: string | false;
  cargando?: string | false;
  children: ReactNode;
}) {
  return (
    <TableContainer component={Paper} variant="outlined" aria-busy={!!cargando}>
      <Table>
        <TableHead>
          <TableRow>
            {cabeceras.map((c, i) => (
              <TableCell key={i}>{c}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {cargando ? (
            <>
              <TableRow>
                <TableCell colSpan={cabeceras.length} sx={{ color: "text.secondary" }} role="status">
                  {cargando}
                </TableCell>
              </TableRow>
              {[0, 1, 2].map((fila) => (
                <TableRow key={fila}>
                  {cabeceras.map((_, i) => (
                    <TableCell key={i}>
                      <Skeleton />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </>
          ) : (
            children
          )}
          {!cargando && vacio && (
            <TableRow>
              <TableCell colSpan={cabeceras.length} sx={{ color: "text.secondary", textAlign: "center", py: 4 }}>
                {vacio}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
