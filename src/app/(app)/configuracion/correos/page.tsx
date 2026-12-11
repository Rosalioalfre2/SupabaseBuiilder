"use client";

import VisibilityIcon from "@mui/icons-material/VisibilityOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { GridColDef } from "@mui/x-data-grid";
import { useState } from "react";
import { TablaDatos, propsPaginaServidor } from "@/components/crud";
import { Area, Campo, Formulario } from "@/components/formulario";
import { Accion, Cabecera, Cargando, Dato, Datos, Fallo, Seccion } from "@/components/ui";
import { api, fechaHora, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";

type Plantilla = { tipo: "CITA" | "RECETA"; asunto: string; cuerpo: string; variables: string[]; personalizada: boolean };
type Estado = { habilitado: boolean; plantillas: Plantilla[] };
type Enviado = {
  id: number;
  fecha: string;
  tipo: string;
  para: string;
  asunto: string;
  cuerpo: string;
  adjunto: string | null;
  estado: "ENVIADO" | "FALLIDO";
  error: string | null;
  usuario: string | null;
  consultorio: string | null;
};

const TITULO = { CITA: "Confirmación de cita", RECETA: "Envío de receta" };
const CUANDO = {
  CITA: "Se envía sola al programar una cita, si el paciente tiene correo.",
  RECETA: "Se envía cuando el médico pulsa «Enviar por correo» en una receta, con el PDF adjunto.",
};
const PAGINA = 100;

export default function Correos() {
  const { datos, error, cargando, recargar } = useDatos<Estado>("/config/correo");
  const [pagina, setPagina] = useState(0);
  const enviados = useDatos<Enviado[]>(`/config/correo/enviados?pagina=${pagina}`);
  const [viendo, setViendo] = useState<Enviado>();
  const columnas: GridColDef<Enviado>[] = [
    { field: "fecha", headerName: "Fecha", width: 170, valueFormatter: (v) => fechaHora(v) },
    { field: "tipo", headerName: "Tipo", width: 170, valueGetter: (v: keyof typeof TITULO) => TITULO[v] ?? v },
    { field: "para", headerName: "Para", flex: 1, minWidth: 200 },
    { field: "asunto", headerName: "Asunto", flex: 1.4, minWidth: 220 },
    { field: "usuario", headerName: "Enviado por", flex: 1, minWidth: 150, valueGetter: (v) => v ?? "Automático" },
    {
      field: "estado",
      headerName: "Resultado",
      width: 130,
      renderCell: ({ value }) => <Chip size="small" variant="outlined" color={value === "ENVIADO" ? "success" : "error"} label={value === "ENVIADO" ? "Enviado" : "Falló"} />,
    },
    {
      field: "acciones",
      headerName: "Acciones",
      width: 110,
      renderCell: ({ row }) => (
        <Accion titulo="Ver el contenido" onClick={() => setViendo(row)}>
          <VisibilityIcon fontSize="small" />
        </Accion>
      ),
    },
  ];
  return (
    <Stack spacing={3}>
      <Cabecera titulo="Correos" descripcion="El texto de los correos que reciben los pacientes y el registro de todo lo enviado." />
      <Fallo>{error ?? enviados.error}</Fallo>
      {cargando && <Cargando mensaje="Cargando plantillas…" forma="formulario" />}
      {datos && !datos.habilitado && (
        <Alert severity="warning">
          El envío de correo no está configurado en el servidor, así que no saldrá ningún correo. Puedes dejar listas las
          plantillas; para activarlo hay que definir la cuenta de correo en la configuración del servidor.
        </Alert>
      )}
      {datos?.plantillas.map((p) => (
        <Seccion key={p.tipo} titulo={TITULO[p.tipo]} descripcion={CUANDO[p.tipo]}>
          <Formulario
            key={p.asunto + p.cuerpo}
            esquema={esquemas.plantillaCorreo}
            valores={{ asunto: p.asunto, cuerpo: p.cuerpo }}
            etiqueta="Guardar plantilla"
            exito="Plantilla guardada"
            accion={(v) => api(`/config/correo/${p.tipo}`, { method: "PUT", json: v }).then(recargar)}
          >
            <Campo etiqueta="Asunto" name="asunto" required />
            <Area etiqueta="Mensaje" name="cuerpo" minRows={8} required />
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                Se sustituyen por los datos de cada envío:
              </Typography>
              <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                {p.variables.map((v) => (
                  <Chip key={v} size="small" variant="outlined" label={`{{${v}}}`} sx={{ fontFamily: "monospace" }} />
                ))}
              </Stack>
            </Box>
          </Formulario>
        </Seccion>
      ))}
      <Seccion titulo="Correos enviados" descripcion="Cada intento de envío, con su destinatario y el texto exacto. No se puede editar ni borrar.">
        <TablaDatos
          rows={enviados.datos ?? []}
          columns={columnas}
          loading={enviados.cargando}
          {...propsPaginaServidor(enviados.datos, pagina, PAGINA, setPagina)}
          localeText={{ noRowsLabel: "Aún no se ha enviado ningún correo." }}
        />
      </Seccion>
      <Dialog open={!!viendo} onClose={() => setViendo(undefined)} fullWidth maxWidth="md">
        <DialogTitle>{viendo?.asunto}</DialogTitle>
        {viendo && (
          <DialogContent sx={{ pt: "24px !important", display: "grid", gap: 2 }}>
            <Datos>
              <Dato etiqueta="Para">{viendo.para}</Dato>
              <Dato etiqueta="Fecha">{fechaHora(viendo.fecha)}</Dato>
              <Dato etiqueta="Enviado por">{viendo.usuario ?? "Automático"}</Dato>
              <Dato etiqueta="Consultorio">{viendo.consultorio}</Dato>
              <Dato etiqueta="Adjunto">{viendo.adjunto}</Dato>
            </Datos>
            {viendo.error && <Alert severity="error">No se entregó: {viendo.error}</Alert>}
            <Typography sx={{ whiteSpace: "pre-wrap", p: 2, borderRadius: 2, border: 1, borderColor: "divider", bgcolor: "background.default" }}>
              {viendo.cuerpo}
            </Typography>
          </DialogContent>
        )}
      </Dialog>
    </Stack>
  );
}
