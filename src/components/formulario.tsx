"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import type { SxProps, Theme } from "@mui/material/styles";
import TextField, { type TextFieldProps } from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { TimePicker } from "@mui/x-date-pickers/TimePicker";
import dayjs from "dayjs";
import { MuiTelInput } from "mui-tel-input";
import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState, type ReactNode } from "react";
import { useDropzone } from "react-dropzone";
import { FormProvider, useController, useForm, type FieldValues, type Resolver } from "react-hook-form";
import { NumericFormat } from "react-number-format";
import type { z } from "zod";

/**
 * A react-hook-form form validated by a zod schema. `accion` receives the schema's output;
 * if it throws, the message (the server's reason) is shown above the buttons.
 */
export function Formulario<S extends z.ZodType<unknown, FieldValues>>({
  esquema,
  valores,
  accion,
  children,
  etiqueta,
  exito,
  limpiar = false,
  alCancelar,
}: {
  esquema: S;
  valores: z.input<S>;
  accion: (valores: z.output<S>) => Promise<unknown>;
  children: ReactNode;
  etiqueta?: string;
  /** Toast shown after a successful submit. */
  exito?: string;
  limpiar?: boolean;
  alCancelar?: () => void;
}) {
  const { enqueueSnackbar } = useSnackbar();
  const t = useTranslations("comun");
  // The generics stop at the props: inside, react-hook-form works on plain field values and the
  // resolver hands handleSubmit the schema's parsed output.
  const metodos = useForm<FieldValues>({ resolver: zodResolver(esquema) as Resolver<FieldValues>, defaultValues: valores as FieldValues });
  const { errors, isSubmitting } = metodos.formState;
  return (
    <FormProvider {...metodos}>
      <Stack
        component="form"
        noValidate
        spacing={2}
        onSubmit={metodos.handleSubmit(async (v) => {
          try {
            await accion(v as z.output<S>);
            if (exito) enqueueSnackbar(exito, { variant: "success" });
            if (limpiar) metodos.reset();
          } catch (err) {
            metodos.setError("root", { message: (err as Error).message });
          }
        })}
      >
        {children}
        {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
        <Stack direction="row" spacing={1} sx={alCancelar ? { justifyContent: "flex-end" } : undefined}>
          {alCancelar && (
            <Button color="inherit" onClick={alCancelar} disabled={isSubmitting}>
              {t("cancelar")}
            </Button>
          )}
          <Button type="submit" variant="contained" loading={isSubmitting}>
            {etiqueta ?? t("guardar")}
          </Button>
        </Stack>
      </Stack>
    </FormProvider>
  );
}

/** Dialog that holds a Formulario; pass `cerrar` to the form's `alCancelar` as well. */
export function Modal({ abierto, titulo, cerrar, children }: { abierto: boolean; titulo: string; cerrar: () => void; children: ReactNode }) {
  return (
    <Dialog open={abierto} onClose={cerrar} fullWidth maxWidth="md">
      <DialogTitle sx={{ px: { xs: 2.5, sm: 4 }, py: 2.5, fontSize: "1.3rem" }}>{titulo}</DialogTitle>
      {/* DialogContent drops its top padding after a title; restore it so the first field clears the header. */}
      <DialogContent sx={{ px: { xs: 2.5, sm: 4 }, pb: 4, pt: "28px !important" }}>{children}</DialogContent>
    </Dialog>
  );
}

type Restricciones = { min?: string; max?: string; step?: string };
type PropsEntrada = Omit<TextFieldProps, "label" | "variant"> & Restricciones & { etiqueta: string };
const SIEMPRE_ARRIBA = ["date", "time", "datetime-local", "color"];

/** A labelled text field with no form behind it: search boxes, filters. */
export function Entrada({ etiqueta, min, max, step, ...props }: PropsEntrada) {
  return (
    <TextField
      label={etiqueta}
      {...props}
      slotProps={{
        htmlInput: { min, max, step },
        // Native date/time inputs and placeholders always show text, which the resting label would overlap.
        inputLabel: SIEMPRE_ARRIBA.includes(props.type ?? "") || props.placeholder || props.select ? { shrink: true } : undefined,
        select: props.select ? { native: true } : undefined,
      }}
    />
  );
}

/** A field of the enclosing Formulario; shows that field's validation message. */
export function Campo({ name, helperText, ...props }: PropsEntrada & { name: string }) {
  const { field, fieldState } = useController({ name });
  const { ref, ...resto } = field;
  return (
    <Entrada {...props} {...resto} value={resto.value ?? ""} inputRef={ref} error={!!fieldState.error} helperText={fieldState.error?.message ?? helperText} />
  );
}

/**
 * Numeric field of the enclosing Formulario: only digits (and a decimal separator when `decimales` > 0)
 * can be typed. The form value stays a plain string such as "61.5".
 */
export function CampoNumero({
  etiqueta,
  name,
  decimales = 0,
  sufijo,
  required,
  helperText,
}: {
  etiqueta: string;
  name: string;
  decimales?: number;
  sufijo?: string;
  required?: boolean;
  helperText?: string;
}) {
  const { field, fieldState } = useController({ name });
  return (
    <NumericFormat
      customInput={TextField}
      label={etiqueta}
      required={required}
      value={field.value ?? ""}
      onValueChange={(v) => field.onChange(v.value)}
      onBlur={field.onBlur}
      getInputRef={field.ref}
      decimalScale={decimales}
      allowNegative={false}
      suffix={sufijo ? ` ${sufijo}` : undefined}
      inputMode={decimales ? "decimal" : "numeric"}
      error={!!fieldState.error}
      helperText={fieldState.error?.message ?? helperText}
    />
  );
}

/** Phone field with country picker; the form value is the international number, e.g. "+503 7000 1234". */
export function CampoTelefono({ etiqueta, name, helperText }: { etiqueta: string; name: string; helperText?: string }) {
  const { field, fieldState } = useController({ name });
  return (
    <MuiTelInput
      label={etiqueta}
      value={field.value ?? ""}
      // Picking only a country leaves just the calling code; treat that as empty.
      onChange={(valor, info) => field.onChange(info.nationalNumber ? valor : "")}
      onBlur={field.onBlur}
      inputRef={field.ref}
      defaultCountry="SV"
      langOfCountryName="es"
      fullWidth
      // Flags as emoji: the default loads images from an external CDN, which would leak usage and break offline.
      getFlagElement={(iso) => <span aria-hidden>{bandera(iso)}</span>}
      error={!!fieldState.error}
      helperText={fieldState.error?.message ?? helperText}
    />
  );
}

/** "SV" → 🇸🇻: each letter maps to its regional-indicator symbol. */
const bandera = (iso: string) => String.fromCodePoint(...[...iso.toUpperCase()].map((l) => 0x1f1e6 + l.charCodeAt(0) - 65));

export function Area(props: PropsEntrada & { name: string }) {
  return <Campo multiline minRows={2} {...props} />;
}

/** Native <select>: keeps <option> children and mobile pickers working. */
export function Selector(props: PropsEntrada & { name: string }) {
  return <Campo select {...props} />;
}

type PropsFecha = { etiqueta: string; required?: boolean; sinFuturo?: boolean; sx?: SxProps<Theme>; compacto?: boolean };

/** Standalone date picker over an ISO day string ("YYYY-MM-DD", or "" when empty). */
export function EntradaFecha({
  etiqueta,
  valor,
  alCambiar,
  required,
  sinFuturo,
  sx,
  compacto,
  error,
  alSalir,
}: PropsFecha & { valor: string; alCambiar: (dia: string) => void; error?: string; alSalir?: () => void }) {
  return (
    <DatePicker
      label={etiqueta}
      value={valor ? dayjs(valor) : null}
      onChange={(d) => alCambiar(d?.isValid() ? d.format("YYYY-MM-DD") : "")}
      disableFuture={sinFuturo}
      sx={sx}
      slotProps={{ textField: { size: compacto ? "small" : "medium", fullWidth: true, required, onBlur: alSalir, error: !!error, helperText: error } }}
    />
  );
}

/** Date field of the enclosing Formulario; the form value stays an ISO day string. */
export function CampoFecha({ name, ...props }: PropsFecha & { name: string }) {
  const { field, fieldState } = useController({ name });
  return <EntradaFecha {...props} valor={field.value ?? ""} alCambiar={field.onChange} alSalir={field.onBlur} error={fieldState.error?.message} />;
}

/** Time field of the enclosing Formulario; the form value stays "HH:mm". */
export function CampoHora({ etiqueta, name, required }: { etiqueta: string; name: string; required?: boolean }) {
  const { field, fieldState } = useController({ name });
  return (
    <TimePicker
      label={etiqueta}
      value={field.value ? dayjs(`2000-01-01T${field.value}`) : null}
      onChange={(d) => field.onChange(d?.isValid() ? d.format("HH:mm") : "")}
      slotProps={{
        textField: { fullWidth: true, required, onBlur: field.onBlur, error: !!fieldState.error, helperText: fieldState.error?.message },
      }}
    />
  );
}

export function Casilla({ etiqueta, name }: { etiqueta: string; name: string }) {
  const { field } = useController({ name });
  return (
    <FormControlLabel
      label={etiqueta}
      control={<Checkbox size="small" checked={!!field.value} onChange={(e) => field.onChange(e.target.checked)} onBlur={field.onBlur} slotProps={{ input: { ref: field.ref } }} />}
    />
  );
}

/** Checkbox group bound to an array of ids. */
export function Casillas({ etiqueta, name, opciones, vacio }: { etiqueta: string; name: string; opciones: { id: number; nombre: string }[]; vacio: string }) {
  const { field } = useController({ name });
  const elegidos: number[] = field.value ?? [];
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0 }}>
      <FormLabel component="legend">{etiqueta}</FormLabel>
      {opciones.map((o) => (
        <FormControlLabel
          key={o.id}
          label={o.nombre}
          control={
            <Checkbox
              size="small"
              checked={elegidos.includes(o.id)}
              onChange={(e) => field.onChange(e.target.checked ? [...elegidos, o.id] : elegidos.filter((x) => x !== o.id))}
            />
          }
        />
      ))}
      {opciones.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          {vacio}
        </Typography>
      )}
    </Box>
  );
}

/** Uploads on selection; `accion` receives the chosen file. */
export function Archivo({
  etiqueta,
  accept,
  accion,
}: {
  etiqueta: string;
  accept: string;
  accion: (archivo: File) => Promise<unknown>;
}) {
  const [error, setError] = useState<string>();
  const [ocupado, setOcupado] = useState(false);
  return (
    <Stack spacing={1} sx={{ alignItems: "flex-start" }}>
      <Button component="label" variant="outlined" startIcon={<UploadFileIcon />} loading={ocupado}>
        {etiqueta}
        {/* Visually hidden rather than display:none so it stays reachable by keyboard. */}
        <Box
          component="input"
          type="file"
          accept={accept}
          sx={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" }}
          onChange={async (e) => {
            const input = e.currentTarget;
            const archivo = input.files?.[0];
            if (!archivo) return;
            setError(undefined);
            setOcupado(true);
            try {
              await accion(archivo);
            } catch (err) {
              setError((err as Error).message);
            } finally {
              input.value = "";
              setOcupado(false);
            }
          }}
        />
      </Button>
      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  );
}

/** Drag-and-drop area for several files; each accepted file is passed to `accion` in turn. */
export function ZonaArchivos({
  etiqueta,
  tipos,
  maximo,
  accion,
}: {
  etiqueta: string;
  /** MIME types accepted, e.g. ["application/pdf", "image/png"]. */
  tipos: string[];
  /** Largest file accepted, in bytes. */
  maximo: number;
  /** Receives the file and a callback to report upload progress (0 to 100). */
  accion: (archivo: File, alProgresar: (porcentaje: number) => void) => Promise<unknown>;
}) {
  const [errores, setErrores] = useState<string[]>([]);
  const [pendientes, setPendientes] = useState(0);
  const [progreso, setProgreso] = useState(0);
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: Object.fromEntries(tipos.map((t) => [t, []])),
    maxSize: maximo,
    onDrop: async (aceptados, rechazados) => {
      const fallos = rechazados.map((r) => `${r.file.name}: tipo no permitido o demasiado grande`);
      setPendientes(aceptados.length);
      for (const archivo of aceptados) {
        try {
          setProgreso(0);
          await accion(archivo, setProgreso);
        } catch (err) {
          fallos.push(`${archivo.name}: ${(err as Error).message}`);
        }
        setPendientes((n) => n - 1);
      }
      setErrores(fallos);
    },
  });
  return (
    <Stack spacing={1}>
      <Box
        {...getRootProps()}
        sx={{
          p: 3,
          textAlign: "center",
          cursor: "pointer",
          borderRadius: 3,
          border: "2px dashed",
          borderColor: isDragActive ? "primary.main" : "divider",
          bgcolor: isDragActive ? "action.hover" : "transparent",
          "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
        }}
      >
        <input {...getInputProps()} />
        <UploadFileIcon color="action" />
        <Typography sx={{ fontWeight: 500 }}>
          {pendientes > 0 ? `Subiendo… ${progreso}% (quedan ${pendientes})` : isDragActive ? "Suelta los archivos aquí" : etiqueta}
        </Typography>
        {pendientes > 0 && <LinearProgress variant="determinate" value={progreso} sx={{ mt: 1.5, borderRadius: 1 }} aria-label="Progreso de la subida" />}
      </Box>
      {errores.map((e) => (
        <Alert key={e} severity="error">
          {e}
        </Alert>
      ))}
    </Stack>
  );
}
