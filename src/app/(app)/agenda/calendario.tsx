"use client";

import Box from "@mui/material/Box";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import esLocale from "@fullcalendar/react/locales/es";
import classicThemePlugin from "@fullcalendar/react/themes/classic";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";
import dayjs from "dayjs";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDatos } from "@/lib/api";
import type { CitaVista } from "@/lib/tipos";

// Fill and the text color that stays readable on it, in both themes.
const COLOR_ESTADO = {
  PROGRAMADA: ["var(--mui-palette-primary-main)", "var(--mui-palette-primary-contrastText)"],
  ATENDIDA: ["var(--mui-palette-success-main)", "var(--mui-palette-success-contrastText)"],
  NO_ASISTIO: ["var(--mui-palette-warning-main)", "var(--mui-palette-warning-contrastText)"],
  CANCELADA: ["var(--mui-palette-action-disabledBackground)", "var(--mui-palette-text-secondary)"],
};

/** Week or month view of the active consultorio. Clicking a slot asks to create an appointment there. */
export function Calendario({
  vista,
  dia,
  version,
  alElegir,
}: {
  vista: "timeGridWeek" | "dayGridMonth";
  dia: string;
  /** Bump to refetch after an appointment is created elsewhere. */
  version: number;
  alElegir: (dia: string, hora: string | null) => void;
}) {
  const router = useRouter();
  const [rango, setRango] = useState<{ desde: string; hasta: string }>();
  const { datos } = useDatos<CitaVista[]>(rango ? `/citas?desde=${rango.desde}&hasta=${rango.hasta}&v=${version}` : null);
  return (
    <Box
      sx={{
        p: 2,
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderRadius: 3,
        // Map the calendar's own palette onto the app theme so it follows brand colors and dark mode.
        "--fc-classic-primary": "var(--mui-palette-primary-main)",
        "--fc-classic-primary-foreground": "var(--mui-palette-primary-contrastText)",
        "--fc-classic-button": "var(--mui-palette-primary-main)",
        "--fc-classic-button-border": "var(--mui-palette-primary-main)",
        "--fc-classic-button-strong": "var(--mui-palette-primary-dark)",
        "--fc-classic-button-strong-border": "var(--mui-palette-primary-dark)",
        "--fc-classic-button-foreground": "var(--mui-palette-primary-contrastText)",
        "--fc-classic-background": "var(--mui-palette-background-paper)",
        "--fc-classic-foreground": "var(--mui-palette-text-primary)",
        "--fc-classic-muted-foreground": "var(--mui-palette-text-secondary)",
        "--fc-classic-faint-foreground": "var(--mui-palette-text-disabled)",
        "--fc-classic-border": "var(--mui-palette-divider)",
        "--fc-classic-strong-border": "var(--mui-palette-divider)",
        "--fc-classic-today": "rgba(var(--mui-palette-primary-mainChannel) / 0.1)",
        "--fc-classic-faint": "rgba(var(--mui-palette-text-primaryChannel) / 0.04)",
        "--fc-classic-muted": "rgba(var(--mui-palette-text-primaryChannel) / 0.08)",
        "--fc-classic-strong": "rgba(var(--mui-palette-text-primaryChannel) / 0.14)",
        fontFamily: "inherit",
      }}
    >
      <FullCalendar
        // Remount on view change: the view is chosen by the toggle above, not by the calendar's own toolbar.
        key={vista}
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, classicThemePlugin]}
        locale={esLocale}
        initialView={vista}
        initialDate={dia}
        headerToolbar={{ start: "prev,next today", center: "title", end: "" }}
        height="auto"
        allDaySlot={false}
        nowIndicator
        slotMinTime="06:00:00"
        slotMaxTime="21:00:00"
        datesSet={(r) => setRango({ desde: r.start.toISOString(), hasta: r.end.toISOString() })}
        dateClick={(c) => alElegir(dayjs(c.date).format("YYYY-MM-DD"), c.allDay ? null : dayjs(c.date).format("HH:mm"))}
        eventClick={(c) => router.push(`/pacientes/${c.event.extendedProps.pacienteId}`)}
        events={(datos ?? []).map(({ cita, paciente, medico }) => ({
          id: String(cita.id),
          title: `${paciente} (${medico})`,
          start: cita.inicio,
          end: cita.fin,
          color: COLOR_ESTADO[cita.estado][0],
          textColor: COLOR_ESTADO[cita.estado][1],
          extendedProps: { pacienteId: cita.pacienteId },
        }))}
      />
    </Box>
  );
}
