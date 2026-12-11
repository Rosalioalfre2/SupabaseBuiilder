"use client";

import Paper from "@mui/material/Paper";
import { useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { Cargando, Fallo } from "@/components/ui";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

/** Every page of the PDF at `url`, stacked. Default export so it can be loaded with next/dynamic. */
export default function PaginasPdf({ url }: { url: string }) {
  const [paginas, setPaginas] = useState(0);
  return (
    <Document
      file={url}
      onLoadSuccess={(pdf) => setPaginas(pdf.numPages)}
      loading={<Cargando mensaje="Cargando el documento…" forma="tarjetas" />}
      error={<Fallo>No se pudo mostrar el documento. Prueba a descargarlo.</Fallo>}
    >
      {Array.from({ length: paginas }, (_, i) => (
        <Paper key={i} elevation={2} sx={{ mb: 2, overflow: "hidden", lineHeight: 0 }}>
          {/* Text and annotation layers are off: they need extra stylesheets and this is a read-only preview. */}
          <Page pageNumber={i + 1} width={720} renderTextLayer={false} renderAnnotationLayer={false} />
        </Paper>
      ))}
    </Document>
  );
}
