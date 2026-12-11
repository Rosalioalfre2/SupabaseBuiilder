"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Cargando, Fallo } from "@/components/ui";
import { api } from "@/lib/api";

/**
 * Makes the given franquicia the active one and lands on its settings. A page rather than a button
 * so "Configurar" can be an ordinary link (open in a new tab, copy, middle-click).
 */
export default function EntrarAFranquicia() {
  const { id } = useParams<{ id: string }>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    api("/auth/contexto", { json: { franquiciaId: Number(id), consultorioId: null } }).then(
      () => window.location.replace("/configuracion"),
      (e: Error) => setError(e.message),
    );
  }, [id]);
  return error ? <Fallo>{error}</Fallo> : <Cargando />;
}
