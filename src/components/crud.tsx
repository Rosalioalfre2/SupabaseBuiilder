"use client";

import AddIcon from "@mui/icons-material/Add";
import DrawIcon from "@mui/icons-material/DrawOutlined";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/EditOutlined";
import Box from "@mui/material/Box";
import Button, { type ButtonProps } from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TableCell from "@mui/material/TableCell";
import Typography from "@mui/material/Typography";
import { DataGrid, type DataGridProps, type GridValidRowModel } from "@mui/x-data-grid";
import { esES } from "@mui/x-data-grid/locales";
import { useConfirm } from "material-ui-confirm";
import { useSnackbar } from "notistack";
import { useRef, useState, type ReactNode } from "react";
import SignatureCanvas from "react-signature-canvas";
import { Archivo, Campo, Casilla } from "@/components/formulario";
import { Accion, Muestra, Rejilla } from "@/components/ui";
import { api, subir } from "@/lib/api";

const ANCHO_LIENZO = 420;

/** State for a screen with one "create" dialog and one "edit" dialog over the same kind of record. */
export function useModal<T extends object>() {
  const [modal, setModal] = useState<"nuevo" | T>();
  return {
    nuevo: modal === "nuevo",
    editado: typeof modal === "object" ? modal : undefined,
    abrirNuevo: () => setModal("nuevo"),
    editar: (registro: T) => setModal(registro),
    cerrar: () => setModal(undefined),
  };
}

/**
 * Asks for confirmation, runs the request, then `hecho`. The outcome, or the server's refusal, shows as a
 * toast. `enCurso` is the route being requested, so the row that triggered it can show a spinner.
 */
export function useAccionConfirmada(hecho: () => void) {
  const confirmar = useConfirm();
  const { enqueueSnackbar } = useSnackbar();
  const [enCurso, setEnCurso] = useState<string>();
  const ejecutar = async (
    ruta: string,
    pregunta: string,
    { metodo = "DELETE", verbo = "Eliminar", exito = "Eliminado", alTerminar = hecho } = {},
  ) => {
    const { confirmed } = await confirmar({
      title: pregunta,
      confirmationText: verbo,
      cancellationText: "Cancelar",
      confirmationButtonProps: { color: "error", variant: "contained" },
    });
    if (!confirmed) return;
    setEnCurso(ruta);
    try {
      await api(ruta, { method: metodo });
      enqueueSnackbar(exito, { variant: "success" });
      alTerminar();
    } catch (e) {
      enqueueSnackbar((e as Error).message, { variant: "error" });
    } finally {
      setEnCurso(undefined);
    }
  };
  return { ejecutar, enCurso };
}

/** A button whose click runs a request: it shows a spinner meanwhile and reports failures as a toast. */
export function BotonAccion({ accion, children, ...props }: Omit<ButtonProps, "onClick" | "loading"> & { accion: () => Promise<unknown> }) {
  const [ocupado, setOcupado] = useState(false);
  const { enqueueSnackbar } = useSnackbar();
  return (
    <Button
      {...props}
      loading={ocupado}
      onClick={async () => {
        setOcupado(true);
        try {
          await accion();
        } catch (e) {
          enqueueSnackbar((e as Error).message, { variant: "error" });
        } finally {
          setOcupado(false);
        }
      }}
    >
      {children}
    </Button>
  );
}

export function BotonNuevo({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <Button variant="contained" startIcon={<AddIcon />} onClick={onClick}>
      {children}
    </Button>
  );
}

/** Last cell of a row: extra actions first, then edit and delete. */
export function AccionesFila({
  alEditar,
  alEliminar,
  eliminando,
  children,
}: {
  alEditar?: () => void;
  alEliminar?: () => void;
  eliminando?: boolean;
  children?: ReactNode;
}) {
  return (
    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
      {children}
      {alEditar && (
        <Accion titulo="Editar" onClick={alEditar}>
          <EditIcon fontSize="small" />
        </Accion>
      )}
      {alEliminar && (
        <Accion titulo="Eliminar" peligro onClick={alEliminar} cargando={eliminando}>
          <DeleteIcon fontSize="small" />
        </Accion>
      )}
    </TableCell>
  );
}

export function ChipEstado({ activo, textos = ["Activo", "Inactivo"] }: { activo: boolean; textos?: [string, string] }) {
  return <Chip size="small" variant="outlined" color={activo ? "success" : "default"} label={textos[activo ? 0 : 1]} />;
}

/** First cell of a branded record: color swatch and name. */
export function CeldaMarca({ color, children }: { color: string; children: ReactNode }) {
  return (
    <TableCell>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", fontWeight: 600 }}>
        <Muestra color={color} />
        <span>{children}</span>
      </Stack>
    </TableCell>
  );
}

/** The four brand colors (primary and secondary, per theme). With `heredable`, adds the `heredarColor` checkbox. */
export function CamposColor({ heredable }: { heredable?: boolean }) {
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: "grid", gap: 2 }}>
      <Box component="legend" sx={{ p: 0, mb: 1.5 }}>
        <Typography variant="subtitle2">Colores de marca</Typography>
        <Typography variant="body2" color="text.secondary">
          El principal pinta botones y enlaces; el secundario, el menú lateral y la línea de la receta.
        </Typography>
      </Box>
      <Rejilla>
        <Campo etiqueta="Principal, tema claro" name="color" type="color" />
        <Campo etiqueta="Secundario, tema claro" name="colorSecundario" type="color" />
        <Campo etiqueta="Principal, tema oscuro" name="colorOscuro" type="color" />
        <Campo etiqueta="Secundario, tema oscuro" name="colorSecundarioOscuro" type="color" />
      </Rejilla>
      {heredable && <Casilla etiqueta="Usar los colores de la franquicia" name="heredarColor" />}
    </Box>
  );
}

/** MUI DataGrid with this app's defaults: Spanish texts, rows sized to their content, no row selection. */
export function TablaDatos<R extends GridValidRowModel>({ localeText, ...props }: DataGridProps<R>) {
  return (
    <Paper variant="outlined" sx={{ overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <DataGrid
        localeText={{ ...esES.components.MuiDataGrid.defaultProps.localeText, ...localeText }}
        disableRowSelectionOnClick
        disableColumnFilter
        getRowHeight={() => "auto"}
        slotProps={{ loadingOverlay: { variant: "skeleton", noRowsVariant: "skeleton" } }}
        pageSizeOptions={[10, 25, 50]}
        initialState={{ pagination: { paginationModel: { pageSize: 25 } } }}
        {...props}
        sx={{
          border: 0,
          "& .MuiDataGrid-cell": { display: "flex", alignItems: "center", py: 1 },
          "& .MuiDataGrid-columnHeaderTitle": { fontWeight: 600 },
        }}
      />
    </Paper>
  );
}

/**
 * TablaDatos props for a list the server returns `tamano` rows at a time without a total: a full page
 * means there may be another, a short one is the last.
 */
export function propsPaginaServidor(filas: unknown[] | undefined, pagina: number, tamano: number, irA: (pagina: number) => void) {
  const hayMas = (filas?.length ?? 0) === tamano;
  return {
    paginationMode: "server",
    // -1 = unknown; once the last page arrives the exact total is known.
    rowCount: hayMas ? -1 : pagina * tamano + (filas?.length ?? 0),
    paginationMeta: { hasNextPage: hayMas },
    paginationModel: { page: pagina, pageSize: tamano },
    pageSizeOptions: [tamano],
    onPaginationModelChange: (m: { page: number }) => irA(m.page),
    // The server pages and filters; sorting one page client-side would mislead.
    disableColumnSorting: true,
  } as const;
}

/**
 * An image kept on the server at `ruta` (GET shows it, POST replaces it), e.g. a doctor's signature.
 * With `dibujable` it can also be drawn on screen.
 */
export function ImagenSubible({ ruta, titulo, tiene, dibujable }: { ruta: string; titulo: string; tiene: boolean; dibujable?: boolean }) {
  const [estado, setEstado] = useState({ tiene, version: 0 });
  const [dibujando, setDibujando] = useState(false);
  const lienzo = useRef<SignatureCanvas>(null);
  const guardar = async (archivo: File) => {
    await subir(ruta, archivo);
    setEstado((e) => ({ tiene: true, version: e.version + 1 }));
  };
  return (
    <Stack spacing={1} sx={{ alignItems: "flex-start" }}>
      <Typography variant="subtitle2">{titulo}</Typography>
      {estado.tiene ? (
        <Box
          component="img"
          src={`/api${ruta}?v=${estado.version}`}
          alt={`${titulo} actual`}
          // White backing: signatures and stamps are dark ink on transparent PNG and would vanish in dark mode.
          sx={{ height: 80, maxWidth: "100%", bgcolor: "#fff", borderRadius: 1, border: 1, borderColor: "divider" }}
        />
      ) : (
        <Typography variant="body2" color="text.secondary">
          Aún no hay imagen.
        </Typography>
      )}
      <Archivo etiqueta="Subir imagen (PNG o JPEG, máx. 2 MB)" accept="image/png,image/jpeg" accion={guardar} />
      {dibujable && (
        <Button variant="outlined" startIcon={<DrawIcon />} onClick={() => setDibujando(true)}>
          Dibujar en pantalla
        </Button>
      )}
      <Dialog open={dibujando} onClose={() => setDibujando(false)}>
        <DialogTitle>Dibuja tu {titulo.toLowerCase()}</DialogTitle>
        <DialogContent sx={{ pt: "20px !important", display: "grid", gap: 2 }}>
          {/* Fixed pixel size: scaling the canvas with CSS would offset the pen from the pointer. */}
          <Box sx={{ bgcolor: "#fff", border: 1, borderColor: "divider", borderRadius: 1, width: ANCHO_LIENZO, maxWidth: "100%", overflow: "hidden", touchAction: "none" }}>
            <SignatureCanvas ref={lienzo} penColor="#111" canvasProps={{ width: ANCHO_LIENZO, height: 180, "aria-label": `Área para dibujar la ${titulo.toLowerCase()}` }} />
          </Box>
          <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
            <Button color="inherit" onClick={() => lienzo.current?.clear()}>
              Borrar
            </Button>
            <Button color="inherit" onClick={() => setDibujando(false)}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={() => {
                if (!lienzo.current || lienzo.current.isEmpty()) return;
                lienzo.current.getCanvas().toBlob(async (blob) => {
                  if (!blob) return;
                  await guardar(new File([blob], `${titulo}.png`, { type: "image/png" }));
                  setDibujando(false);
                }, "image/png");
              }}
            >
              Usar este dibujo
            </Button>
          </Stack>
        </DialogContent>
      </Dialog>
    </Stack>
  );
}
