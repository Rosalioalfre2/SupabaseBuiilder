"use client";

import Alert from "@mui/material/Alert";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { useReactToPrint } from "react-to-print";
import { Cargando } from "@/components/ui";
import { fechaHora, useDatos } from "@/lib/api";
import type { Colores, RecetaItem } from "@/lib/tipos";
import { useTienda } from "@/lib/tienda";
import { ModoOscuro } from "../../tema";

type RecetaPublica = {
  consultorioId: number;
  consultorio: string;
  direccion: string | null;
  telefono: string | null;
  franquicia: string;
  tieneLogo: boolean;
  colores: Colores;
  mapsUrl: string | null;
  wazeUrl: string | null;
  whatsapp: string | null;
  medico: string;
  especialidad: string | null;
  numeroRegistro: string | null;
  paciente: string;
  fecha: string;
  estado: "EMITIDA" | "ANULADA";
  indicaciones: string | null;
  items: RecetaItem[];
};

export default function RecetaPublica() {
  const { token } = useParams<{ token: string }>();
  const { datos: r, error } = useDatos<RecetaPublica>(`/public/recetas/${token}`);
  const hoja = useRef<HTMLDivElement>(null);
  const imprimir = useReactToPrint({ contentRef: hoja, documentTitle: "Receta médica" });
  const pintar = useTienda((s) => s.setColores);
  useEffect(() => pintar(r?.colores ?? null), [pintar, r?.colores]);
  return (
    <Container component="main" maxWidth="sm" sx={{ py: 3 }}>
      <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <ModoOscuro />
      </Box>
      {error ? (
        <Alert severity="warning">
          <strong>Receta no disponible.</strong> El enlace no existe, venció o fue revocado. Pide uno nuevo a tu médico.
        </Alert>
      ) : !r ? (
        <Cargando mensaje="Cargando la receta…" forma="ficha" />
      ) : (
        <Paper variant="outlined" sx={{ p: 3 }} ref={hoja}>
          <Stack spacing={2.5} divider={<Divider flexItem />}>
            <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
              {r.tieneLogo && (
                <Avatar variant="rounded" alt="" src={`/api/public/logos/consultorio/${r.consultorioId}`} sx={{ width: 64, height: 64 }} />
              )}
              <Box>
                <Typography variant="h6" component="h1" color="primary" sx={{ fontWeight: 700 }}>
                  {r.consultorio}
                </Typography>
                {r.franquicia !== r.consultorio && <Typography variant="body2">{r.franquicia}</Typography>}
                <Typography variant="caption" color="text.secondary">
                  {[r.direccion, r.telefono && `Tel. ${r.telefono}`].filter(Boolean).join(" · ")}
                </Typography>
              </Box>
            </Stack>
            <Box>
              <Typography variant="body2">
                <strong>Paciente:</strong> {r.paciente}
              </Typography>
              <Typography variant="body2">
                <strong>Fecha:</strong> {fechaHora(r.fecha)}
              </Typography>
            </Box>
            {r.estado === "ANULADA" ? (
              <Alert severity="error">Esta receta fue anulada por el médico y ya no es válida.</Alert>
            ) : (
              <Box>
                <Typography variant="h6" component="h2">
                  Rp.
                </Typography>
                <Box component="ol" sx={{ pl: 2.5, my: 1, display: "grid", gap: 1 }}>
                  {r.items.map((it, i) => (
                    <li key={i}>
                      <Typography sx={{ fontWeight: 600 }}>{it.medicamento}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {[it.dosis, it.frecuencia, it.duracion].filter(Boolean).join(" · ")}
                      </Typography>
                    </li>
                  ))}
                </Box>
                {r.indicaciones && (
                  <>
                    <Typography variant="subtitle2" component="h2" sx={{ mt: 2 }}>
                      Indicaciones
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                      {r.indicaciones}
                    </Typography>
                  </>
                )}
              </Box>
            )}
            <Box>
              <Typography sx={{ fontWeight: 600 }}>{r.medico}</Typography>
              <Typography variant="body2" color="text.secondary">
                {[r.especialidad, r.numeroRegistro && `Registro: ${r.numeroRegistro}`].filter(Boolean).join(" · ")}
              </Typography>
            </Box>
          </Stack>
          {(r.mapsUrl || r.wazeUrl || r.whatsapp) && (
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 3, "@media print": { display: "none" } }}>
              {r.mapsUrl && (
                <Button component="a" href={r.mapsUrl} target="_blank" rel="noopener noreferrer" variant="outlined" size="small">
                  Cómo llegar (Google Maps)
                </Button>
              )}
              {r.wazeUrl && (
                <Button component="a" href={r.wazeUrl} target="_blank" rel="noopener noreferrer" variant="outlined" size="small">
                  Abrir en Waze
                </Button>
              )}
              {r.whatsapp && (
                <Button component="a" href={`https://wa.me/${r.whatsapp.replace("+", "")}`} target="_blank" rel="noopener noreferrer" variant="outlined" size="small">
                  Escribir por WhatsApp
                </Button>
              )}
            </Stack>
          )}
          {r.estado === "EMITIDA" && (
            <Stack direction="row" spacing={1} sx={{ mt: 3, "@media print": { display: "none" } }}>
              <Button component="a" href={`/api/public/recetas/${token}/pdf`} variant="contained" fullWidth>
                Descargar PDF
              </Button>
              <Button variant="outlined" fullWidth onClick={() => imprimir()}>
                Imprimir
              </Button>
            </Stack>
          )}
        </Paper>
      )}
    </Container>
  );
}
