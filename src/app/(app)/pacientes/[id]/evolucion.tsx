"use client";

import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { LineChart } from "@mui/x-charts/LineChart";
import dayjs from "dayjs";
import { useState } from "react";
import { Seccion } from "@/components/ui";
import type { Consulta, ConsultaVista } from "@/lib/tipos";

const MEDIDAS = [
  { campo: "pesoKg", nombre: "Peso", unidad: "kg" },
  { campo: "tallaCm", nombre: "Talla", unidad: "cm" },
  { campo: "temperaturaC", nombre: "Temperatura", unidad: "°C" },
  { campo: "frecuenciaCardiaca", nombre: "Frecuencia cardíaca", unidad: "lpm" },
] as const satisfies { campo: keyof Consulta; nombre: string; unidad: string }[];

/**
 * How one vital sign changed across the patient's visits. One measure at a time: they have
 * different units, and sharing an axis would flatten most of them.
 */
export function Evolucion({ consultas }: { consultas: ConsultaVista[] }) {
  const series = MEDIDAS.map((m) => ({
    ...m,
    puntos: consultas
      .filter(({ consulta }) => consulta[m.campo] != null)
      .map(({ consulta }) => ({ fecha: new Date(consulta.fecha), valor: Number(consulta[m.campo]) }))
      .sort((a, b) => a.fecha.getTime() - b.fecha.getTime()),
  })).filter((m) => m.puntos.length >= 2);
  const [elegida, setElegida] = useState<string>();
  if (series.length === 0) return null;
  const medida = series.find((m) => m.campo === elegida) ?? series[0];
  return (
    <Seccion
      titulo={`${medida.nombre} (${medida.unidad}) por consulta`}
      accion={
        series.length > 1 && (
          <ToggleButtonGroup size="small" exclusive value={medida.campo} onChange={(_, v) => v && setElegida(v)} aria-label="Medida">
            {series.map((m) => (
              <ToggleButton key={m.campo} value={m.campo}>
                {m.nombre}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        )
      }
    >
      <LineChart
        height={260}
        hideLegend
        // One tick per visit: a continuous time axis repeats the same day when visits are close together.
        xAxis={[
          {
            data: medida.puntos.map((p) => p.fecha),
            scaleType: "point",
            valueFormatter: (d: Date, contexto) => dayjs(d).format(contexto.location === "tick" ? "D MMM YY" : "D MMM YYYY, H:mm"),
          },
        ]}
        series={[
          {
            data: medida.puntos.map((p) => p.valor),
            label: medida.nombre,
            color: "var(--mui-palette-primary-main)",
            curve: "linear",
            showMark: true,
            valueFormatter: (v) => (v == null ? "" : `${v} ${medida.unidad}`),
          },
        ]}
        grid={{ horizontal: true }}
        margin={{ right: 40 }}
      />
    </Seccion>
  );
}
