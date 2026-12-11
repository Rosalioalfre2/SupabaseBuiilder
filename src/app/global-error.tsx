"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/** Last resort when the root layout itself fails, so it cannot rely on the theme or providers. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <html lang="es">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 32 }}>
        <h1>Algo falló</h1>
        <p>No se pudo mostrar la página.</p>
        <button onClick={reset}>Reintentar</button>
      </body>
    </html>
  );
}
