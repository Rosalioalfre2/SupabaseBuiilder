"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Colores, Me } from "@/lib/tipos";

type Tienda = {
  me: Me | null;
  /** Brand colors painting the theme; null means the defaults. */
  colores: Colores | null;
  setMe: (me: Me | null) => void;
  setColores: (colores: Colores | null) => void;
};

export const useTienda = create<Tienda>((set) => ({
  me: null,
  colores: null,
  setMe: (me) => set({ me, colores: me?.colores ?? null }),
  setColores: (colores) => set({ colores }),
}));

/** The signed-in account. Only valid under the app layout, which waits for it before rendering. */
export function useSesion() {
  const me = useTienda((s) => s.me);
  if (!me) throw new Error("useSesion fuera del layout de la aplicación");
  return { me, clinico: me.rol === "ADMIN" || me.rol === "MEDICO" };
}

type Menu = { abierto: boolean; alternar: () => void; cerrar: () => void };

/** Side menu visibility. Hidden until the user opens it; their choice is remembered on this device. */
export const useMenu = create<Menu>()(
  persist(
    (set) => ({
      abierto: false,
      alternar: () => set((s) => ({ abierto: !s.abierto })),
      cerrar: () => set({ abierto: false }),
    }),
    { name: "sysdoctor-menu" },
  ),
);
