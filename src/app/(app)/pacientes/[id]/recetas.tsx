"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { VisorArchivo } from "@/components/archivos";
import { BotonAccion, useAccionConfirmada } from "@/components/crud";
import { Campo, Formulario, Modal } from "@/components/formulario";
import { Cargando, Fallo, Seccion, Vacio } from "@/components/ui";
import { api, fechaHora, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";
import type { Receta } from "@/lib/tipos";

export function Recetas({ pacienteId, email }: { pacienteId: number; email: string | null }) {
  const { datos, error, recargar, cargando } = useDatos<{ receta: Receta; medico: string }[]>(`/recetas?pacienteId=${pacienteId}`);
  const [viendo, setViendo] = useState<number>();
  // Id of the prescription being emailed.
  const [enviando, setEnviando] = useState<number>();
  const accion = (ruta: string, method: string) => api(ruta, { method }).then(recargar);
  const { ejecutar: anular, enCurso } = useAccionConfirmada(recargar);
  if (cargando) return <Cargando mensaje="Cargando recetas…" />;
  return (
    <Stack spacing={2}>
      <Fallo>{error}</Fallo>
      {viendo && <VisorArchivo url={`/api/recetas/${viendo}/pdf`} nombre={`receta-${viendo}.pdf`} tipo="application/pdf" cerrar={() => setViendo(undefined)} />}
      <Modal abierto={!!enviando} titulo={`Enviar la receta n.º ${enviando} por correo`} cerrar={() => setEnviando(undefined)}>
        <Formulario
          esquema={esquemas.correoDestino}
          valores={{ email: email ?? "" }}
          etiqueta="Enviar"
          exito="Receta enviada por correo"
          alCancelar={() => setEnviando(undefined)}
          accion={async (v) => {
            await api(`/recetas/${enviando}/correo`, { json: v });
            setEnviando(undefined);
            await recargar();
          }}
        >
          <Typography variant="body2" color="text.secondary">
            Se envía el PDF adjunto y un enlace para verla. Si la receta no tenía enlace público, se crea uno.
          </Typography>
          <Campo etiqueta="Correo del paciente" name="email" type="email" required />
        </Formulario>
      </Modal>
      {datos?.length === 0 && <Vacio>Sin recetas. Se emiten desde una consulta, en la pestaña Consultas.</Vacio>}
      {datos?.map(({ receta: r, medico }) => {
        const enlace = r.tokenPublico && `${location.origin}/r/${r.tokenPublico}`;
        return (
          <Seccion
            key={r.id}
            titulo={
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <span>Receta #{r.id}</span>
                {r.estado === "ANULADA" && <Chip label="Anulada" color="error" size="small" />}
              </Stack>
            }
            descripcion={`${fechaHora(r.fecha)} · ${medico}`}
          >
            <Typography component="ol" variant="body2" sx={{ pl: 2.5, m: 0 }}>
              {r.items.map((it, i) => (
                <li key={i}>
                  <strong>{it.medicamento}</strong>{" "}
                  <Typography component="span" variant="body2" color="text.secondary">
                    {[it.dosis, it.frecuencia, it.duracion].filter(Boolean).join(" · ")}
                  </Typography>
                </li>
              ))}
            </Typography>
            {r.indicaciones && (
              <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                {r.indicaciones}
              </Typography>
            )}
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
              <Button variant="outlined" size="small" onClick={() => setViendo(r.id)}>
                Ver PDF
              </Button>
              <Button component="a" href={`/api/recetas/${r.id}/pdf`} variant="outlined" size="small">
                Exportar PDF
              </Button>
              {r.estado === "EMITIDA" && (
                <Button variant="outlined" size="small" onClick={() => setEnviando(r.id)}>
                  Enviar por correo
                </Button>
              )}
              {r.estado === "EMITIDA" && !enlace && (
                <BotonAccion variant="outlined" size="small" accion={() => accion(`/recetas/${r.id}/enlace`, "POST")}>
                  Crear enlace para el paciente
                </BotonAccion>
              )}
              {enlace && (
                <BotonAccion variant="outlined" size="small" accion={() => accion(`/recetas/${r.id}/enlace`, "DELETE")}>
                  Revocar enlace
                </BotonAccion>
              )}
              {r.estado === "EMITIDA" && (
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  loading={enCurso === `/recetas/${r.id}/anular`}
                  onClick={() =>
                    anular(`/recetas/${r.id}/anular`, "¿Anular esta receta? No se puede deshacer.", {
                      metodo: "POST",
                      verbo: "Anular",
                      exito: "Receta anulada",
                    })
                  }
                >
                  Anular
                </Button>
              )}
            </Stack>
            {enlace && (
              <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
                <TextField
                  label="Enlace público de la receta"
                  value={enlace}
                  onFocus={(e) => e.target.select()}
                  slotProps={{ htmlInput: { readOnly: true } }}
                  helperText={`Cualquiera con este enlace puede ver la receta. Vence el ${r.tokenExpira && fechaHora(r.tokenExpira)}.`}
                />
                <Button variant="outlined" onClick={() => navigator.clipboard.writeText(enlace)}>
                  Copiar
                </Button>
              </Stack>
            )}
            {enlace && (
              <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
                {/* White quiet zone so scanners read it in dark mode too. */}
                <Box sx={{ bgcolor: "#fff", p: 1.5, borderRadius: 2, border: 1, borderColor: "divider", lineHeight: 0 }}>
                  <QRCodeSVG value={enlace} size={132} title={`Código QR de la receta ${r.id}`} />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ maxWidth: "36ch" }}>
                  El paciente o la farmacia pueden escanear este código para abrir la receta.
                </Typography>
              </Stack>
            )}
          </Seccion>
        );
      })}
    </Stack>
  );
}
