"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Slider from "@mui/material/Slider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import dynamic from "next/dynamic";
import { useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Cargando } from "@/components/ui";

// pdf.js needs browser APIs, so the viewer is loaded on the client only.
const PaginasPdf = dynamic(() => import("./paginas-pdf"), {
  ssr: false,
  loading: () => <Cargando mensaje="Preparando el visor…" forma="tarjetas" />,
});

/** Shows a stored PDF or image in a dialog, with a link to download it. */
export function VisorArchivo({ url, nombre, tipo, cerrar }: { url: string; nombre: string; tipo: string; cerrar: () => void }) {
  return (
    <Dialog open onClose={cerrar} fullWidth maxWidth="md">
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        <Box component="span" sx={{ flexGrow: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {nombre}
        </Box>
        <Button component="a" href={url} download={nombre} variant="outlined" size="small">
          Descargar
        </Button>
        <Button onClick={cerrar} color="inherit" size="small">
          Cerrar
        </Button>
      </DialogTitle>
      <DialogContent sx={{ pt: "20px !important", display: "grid", justifyItems: "center", gap: 2, bgcolor: "action.hover" }}>
        {tipo === "application/pdf" ? (
          <PaginasPdf url={url} />
        ) : (
          <Box component="img" src={url} alt={nombre} sx={{ maxWidth: "100%", borderRadius: 1 }} />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Draws the chosen area of an image onto a canvas and returns it as a JPEG file. */
async function recortar(origen: string, area: Area, nombre: string): Promise<File> {
  const imagen = new Image();
  imagen.src = origen;
  await imagen.decode();
  // Photos straight from a phone are far larger than an avatar needs; cap the side to keep the upload small.
  const lado = Math.min(area.width, 800);
  const lienzo = document.createElement("canvas");
  lienzo.width = lado;
  lienzo.height = Math.round((lado * area.height) / area.width);
  lienzo.getContext("2d")!.drawImage(imagen, area.x, area.y, area.width, area.height, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise<Blob>((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo recortar la imagen"))), "image/jpeg", 0.9));
  return new File([blob], nombre.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

/** Lets the user frame a picked image (square, shown round) before it is uploaded. */
export function RecortarImagen({ archivo, cerrar, alAceptar }: { archivo: File; cerrar: () => void; alAceptar: (recortada: File) => Promise<unknown> }) {
  const [origen] = useState(() => URL.createObjectURL(archivo));
  const [posicion, setPosicion] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area>();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <Dialog open onClose={cerrar} fullWidth maxWidth="xs">
      <DialogTitle>Encuadra la foto</DialogTitle>
      <DialogContent sx={{ pt: "20px !important", display: "grid", gap: 2 }}>
        <Box sx={{ position: "relative", height: 300, borderRadius: 2, overflow: "hidden", bgcolor: "#111" }}>
          <Cropper
            image={origen}
            crop={posicion}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setPosicion}
            onZoomChange={setZoom}
            onCropComplete={(_, pixeles) => setArea(pixeles)}
          />
        </Box>
        <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
          <Typography variant="body2" id="zoom-recorte">
            Zoom
          </Typography>
          <Slider value={zoom} min={1} max={3} step={0.05} onChange={(_, v) => setZoom(v as number)} aria-labelledby="zoom-recorte" />
        </Stack>
        {error && (
          <Typography variant="body2" color="error" role="alert">
            {error}
          </Typography>
        )}
        <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
          <Button color="inherit" onClick={cerrar}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            loading={ocupado}
            disabled={!area}
            onClick={async () => {
              setOcupado(true);
              setError(undefined);
              try {
                await alAceptar(await recortar(origen, area!, archivo.name));
                cerrar();
              } catch (e) {
                setError((e as Error).message);
                setOcupado(false);
              }
            }}
          >
            Usar esta foto
          </Button>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
