import type { Cita } from "@/lib/tipos";

/** How each appointment status is named and colored, everywhere it shows. */
export const ESTADO_CITA = {
  PROGRAMADA: { texto: "Programada", color: "primary" },
  ATENDIDA: { texto: "Asistió", color: "success" },
  NO_ASISTIO: { texto: "No asistió", color: "warning" },
  CANCELADA: { texto: "Cancelada", color: "default" },
} as const satisfies Record<Cita["estado"], { texto: string; color: string }>;
