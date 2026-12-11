"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import "dayjs/locale/es";

dayjs.locale("es");

type Opciones = {
  method?: string;
  json?: unknown;
  body?: FormData;
  /** Upload progress, 0 to 100. */
  alProgresar?: (porcentaje: number) => void;
};

/** Same contract the Spring backend had (REST path in, JSON out); `resolver` answers it from Supabase. */
export async function api<T = void>(ruta: string, { method, json, body, alProgresar }: Opciones = {}): Promise<T> {
  const metodo = method ?? (json !== undefined || body ? "POST" : "GET");
  const { resolver, ErrorApi } = await import("@/lib/supabase/rutas");
  try {
    const datos = (await resolver(ruta, metodo, json, body)) as T;
    alProgresar?.(100);
    return datos;
  } catch (e) {
    throw e instanceof ErrorApi || e instanceof Error ? e : new Error("Sin conexión con el servidor");
  }
}

const MAX_LADO = 1600;

/**
 * Phone photos weigh 3-8 MB; shrinking them here is what makes a plan's storage quota last.
 * Only JPEG/WebP above 300 KB are touched (PNG may need transparency, PDFs are sent as-is),
 * and the original is kept whenever re-encoding would not make it smaller.
 */
async function comprimir(archivo: File): Promise<File> {
  if (!/^image\/(jpeg|webp)$/.test(archivo.type) || archivo.size < 300 * 1024) return archivo;
  try {
    const img = await createImageBitmap(archivo);
    const escala = Math.min(1, MAX_LADO / Math.max(img.width, img.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(img.width * escala);
    lienzo.height = Math.round(img.height * escala);
    lienzo.getContext("2d")!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    img.close();
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, "image/jpeg", 0.8));
    return blob && blob.size < archivo.size ? new File([blob], archivo.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }) : archivo;
  } catch {
    return archivo;
  }
}

export async function subir<T = void>(ruta: string, archivo: File, extra: Record<string, string> = {}, alProgresar?: (porcentaje: number) => void) {
  const cuerpo = new FormData();
  Object.entries(extra).forEach(([k, v]) => cuerpo.append(k, v));
  cuerpo.append("archivo", await comprimir(archivo));
  return api<T>(ruta, { body: cuerpo, alProgresar });
}

/**
 * GET with caching. Pass null to skip. Previous rows stay on screen while a changed route loads;
 * `cargando` is true only while there is nothing to show yet.
 */
export function useDatos<T>(ruta: string | null) {
  const { data, error, refetch, isPending, isFetching } = useQuery<T, Error>({
    queryKey: [ruta],
    queryFn: () => api<T>(ruta!),
    enabled: ruta !== null,
    placeholderData: keepPreviousData,
  });
  return {
    datos: data,
    error: error?.message,
    // Resolves once the fresh data is in, so a caller can keep its spinner until the screen is up to date.
    recargar: (): Promise<unknown> => refetch(),
    cargando: ruta !== null && isPending,
    actualizando: isFetching,
  };
}

export const fechaHora = (iso: string) => dayjs(iso).format("D MMM YYYY, H:mm");
export const hora = (iso: string) => dayjs(iso).format("H:mm");
export const fecha = (isoDia: string) => dayjs(isoDia).format("D MMM YYYY");
export const edad = (nacimiento: string) => dayjs().diff(nacimiento, "year");
export const hoy = () => dayjs().format("YYYY-MM-DD");
