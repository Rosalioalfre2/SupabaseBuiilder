"use client";

import AddIcon from "@mui/icons-material/Add";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import { useSnackbar } from "notistack";
import { useState, type Ref } from "react";
import { useController } from "react-hook-form";
import { api, useDatos } from "@/lib/api";
import { useTienda } from "@/lib/tienda";

export type TipoCatalogo = "VACUNA" | "MEDICAMENTO" | "ENFERMEDAD" | "TIPO_SANGRE" | "TIPO_ADJUNTO";
export type EntradaCatalogo = { id: number; tipo: TipoCatalogo; nombre: string };
export const NOMBRE_TIPO: Record<TipoCatalogo, string> = {
  VACUNA: "Vacuna",
  MEDICAMENTO: "Medicamento",
  ENFERMEDAD: "Enfermedad",
  TIPO_SANGRE: "Tipo de sangre",
  TIPO_ADJUNTO: "Tipo de adjunto",
};

// Marks the synthetic "create" option; a control character cannot be typed into the field.
const CREAR = "\u0000";

/** Field of the enclosing Formulario bound to a catalog; the form value is the chosen name. */
export function CampoCatalogo({ etiqueta, name, tipo, required }: { etiqueta: string; name: string; tipo: TipoCatalogo; required?: boolean }) {
  const { field, fieldState } = useController({ name });
  return (
    <SelectorCatalogo
      etiqueta={etiqueta}
      tipo={tipo}
      required={required}
      valor={field.value ?? ""}
      alCambiar={field.onChange}
      alSalir={field.onBlur}
      inputRef={field.ref}
      error={fieldState.error?.message}
    />
  );
}

/**
 * Suggests names from the franquicia's catalog. When what was typed is not there, a "Crear" option
 * adds it to the catalog on the spot.
 */
export function SelectorCatalogo({
  etiqueta,
  tipo,
  valor,
  alCambiar,
  alSalir,
  inputRef,
  error,
  required,
  compacto,
}: {
  etiqueta: string;
  tipo: TipoCatalogo;
  valor: string;
  alCambiar: (nombre: string) => void;
  alSalir?: () => void;
  inputRef?: Ref<HTMLInputElement>;
  error?: string;
  required?: boolean;
  compacto?: boolean;
}) {
  const { datos, recargar, cargando } = useDatos<EntradaCatalogo[]>(`/catalogo?tipo=${tipo}`);
  const [creando, setCreando] = useState(false);
  // Reception fills in patient data but may not add catalog entries, so it is not offered "Crear".
  const puedeCrear = useTienda((s) => s.me?.rol) !== "RECEPCION";
  const { enqueueSnackbar } = useSnackbar();
  const nombres = (datos ?? []).map((e) => e.nombre);

  const crear = async (nombre: string) => {
    setCreando(true);
    try {
      const entrada = await api<EntradaCatalogo>("/catalogo", { json: { tipo, nombre } });
      recargar();
      alCambiar(entrada.nombre);
      enqueueSnackbar(`«${entrada.nombre}» se añadió al catálogo`, { variant: "success" });
    } catch (e) {
      enqueueSnackbar((e as Error).message, { variant: "error" });
    } finally {
      setCreando(false);
    }
  };

  return (
    <Autocomplete
      freeSolo
      autoHighlight
      selectOnFocus
      handleHomeEndKeys
      options={nombres}
      loading={cargando}
      loadingText="Cargando catálogo…"
      value={valor || null}
      inputValue={valor}
      onInputChange={(_, texto, motivo) => motivo !== "reset" && alCambiar(texto)}
      onChange={(_, elegido) => {
        if (typeof elegido === "string" && elegido.startsWith(CREAR)) void crear(elegido.slice(CREAR.length));
        else alCambiar(elegido ?? "");
      }}
      filterOptions={(opciones, { inputValue }) => {
        const buscado = inputValue.trim().toLowerCase();
        const coinciden = opciones.filter((o) => o.toLowerCase().includes(buscado));
        if (puedeCrear && buscado && !opciones.some((o) => o.toLowerCase() === buscado)) coinciden.push(CREAR + inputValue.trim());
        return coinciden;
      }}
      getOptionLabel={(o) => (o.startsWith(CREAR) ? o.slice(CREAR.length) : o)}
      renderOption={({ key, ...props }, opcion) => (
        <Box component="li" key={key} {...props} sx={opcion.startsWith(CREAR) ? { color: "primary.main", fontWeight: 600, gap: 1 } : undefined}>
          {opcion.startsWith(CREAR) ? (
            <>
              <AddIcon fontSize="small" />
              Crear «{opcion.slice(CREAR.length)}» en el catálogo
            </>
          ) : (
            opcion
          )}
        </Box>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label={etiqueta}
          required={required}
          size={compacto ? "small" : "medium"}
          inputRef={inputRef}
          onBlur={alSalir}
          error={!!error}
          helperText={error}
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps?.input,
              endAdornment: (
                <>
                  {creando && <CircularProgress size={18} aria-label="Añadiendo al catálogo" />}
                  {params.slotProps?.input?.endAdornment}
                </>
              ),
            },
          }}
        />
      )}
    />
  );
}
