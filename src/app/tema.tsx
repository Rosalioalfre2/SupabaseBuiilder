"use client";

import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import CssBaseline from "@mui/material/CssBaseline";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { ThemeProvider, createTheme, lighten, rgbToHex, useColorScheme } from "@mui/material/styles";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import type {} from "@mui/x-date-pickers/themeAugmentation";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ConfirmProvider } from "material-ui-confirm";
import { NextIntlClientProvider, useTranslations } from "next-intl";
import { SnackbarProvider } from "notistack";
import { useMemo, type ReactNode } from "react";
import { useTienda } from "@/lib/tienda";
import mensajes from "../../messages/es.json";
import type { Colores } from "@/lib/tipos";

// Defaults: primary teal, and the ink of the side menu and the login panel as secondary.
export const COLOR = "#0b6e69";
export const TINTA = "#0f2a2e";

/**
 * The four colors actually in use, as hex: what the theme paints with and what the color pickers start from.
 * A missing dark primary is the light one lightened (brand colors are picked against white and would be
 * too dim on dark surfaces); a missing dark secondary is the light secondary.
 */
export function coloresEfectivos(c?: Partial<Colores> | null) {
  const color = c?.color ?? COLOR;
  const colorSecundario = c?.colorSecundario ?? TINTA;
  return {
    color,
    colorSecundario,
    colorOscuro: c?.colorOscuro ?? rgbToHex(lighten(color, 0.5)),
    colorSecundarioOscuro: c?.colorSecundarioOscuro ?? colorSecundario,
  };
}

const crearTema = (c: ReturnType<typeof coloresEfectivos>) =>
  createTheme({
    // Class selector (not the media query) so the toggle can override the system preference.
    cssVariables: { colorSchemeSelector: "class" },
    colorSchemes: {
      light: {
        palette: {
          primary: { main: c.color },
          secondary: { main: c.colorSecundario },
          // Off-white surfaces: pure white on a large screen is tiring over a full shift.
          background: { default: "#dfe5e3", paper: "#f4f6f4" },
          text: { primary: "#0e1f22", secondary: "#3a4f53" },
          divider: "#b3c0be",
        },
      },
      dark: {
        palette: {
          primary: { main: c.colorOscuro },
          secondary: { main: c.colorSecundarioOscuro },
          background: { default: "#0c1516", paper: "#132022" },
          text: { primary: "#e6efee", secondary: "#9ab0b0" },
          divider: "#2c4144",
        },
      },
    },
    typography: {
      fontFamily: "var(--font-plex), system-ui, sans-serif",
      h4: { fontWeight: 600, letterSpacing: "-0.02em" },
      h5: { fontWeight: 600, letterSpacing: "-0.015em" },
      h6: { fontWeight: 600, fontSize: "1.05rem" },
      subtitle2: { fontWeight: 600 },
      button: { textTransform: "none", fontWeight: 600 },
    },
    shape: { borderRadius: 8 },
    components: {
      // Full-height fields in forms; filter bars and the navbar ask for the compact size explicitly.
      MuiTextField: { defaultProps: { fullWidth: true } },
      MuiButton: { defaultProps: { disableElevation: true } },
      MuiCard: { defaultProps: { variant: "outlined" }, styleOverrides: { root: { borderRadius: 12 } } },
      MuiPaper: { styleOverrides: { outlined: { borderRadius: 12 } } },
      MuiOutlinedInput: {
        styleOverrides: {
          // Fields are a step brighter than the surface they sit on, so they read as places to type.
          root: ({ theme }) => ({
            backgroundColor: "#ffffff",
            ...theme.applyStyles("dark", { backgroundColor: "rgba(255, 255, 255, 0.06)" }),
          }),
          // The default outline is too faint to read as a field edge.
          notchedOutline: ({ theme }) => ({ borderWidth: 1.5, borderColor: `rgba(${theme.vars.palette.text.secondaryChannel} / 0.8)` }),
        },
      },
      // Date and time pickers draw their own outlined input; keep it identical to every other field.
      MuiPickersOutlinedInput: {
        styleOverrides: {
          root: ({ theme }) => ({
            backgroundColor: "#ffffff",
            ...theme.applyStyles("dark", { backgroundColor: "rgba(255, 255, 255, 0.06)" }),
          }),
          notchedOutline: ({ theme }) => ({ borderWidth: 1.5, borderColor: `rgba(${theme.vars.palette.text.secondaryChannel} / 0.8)` }),
        },
      },
      MuiInputLabel: { styleOverrides: { root: ({ theme }) => ({ color: theme.vars.palette.text.secondary, fontWeight: 500 }) } },
      MuiBackdrop: {
        styleOverrides: { root: { "&:not(.MuiBackdrop-invisible)": { backgroundColor: "rgba(6, 16, 18, 0.66)" } } },
      },
      MuiDialog: {
        styleOverrides: {
          paper: ({ theme }) => ({
            borderRadius: 14,
            border: `1px solid ${theme.vars.palette.divider}`,
            backgroundImage: "none",
            boxShadow: "0 24px 64px rgba(0, 0, 0, 0.38)",
          }),
        },
      },
      MuiDialogTitle: {
        styleOverrides: {
          root: ({ theme }) => ({
            fontWeight: 600,
            fontSize: "1.15rem",
            backgroundColor: `rgba(${theme.vars.palette.text.primaryChannel} / 0.06)`,
            borderBottom: `1px solid ${theme.vars.palette.divider}`,
          }),
        },
      },
      MuiTableCell: {
        styleOverrides: {
          head: ({ theme }) => ({
            backgroundColor: `rgba(${theme.vars.palette.text.primaryChannel} / 0.07)`,
            color: theme.vars.palette.text.primary,
            fontWeight: 600,
            fontSize: "0.8125rem",
            whiteSpace: "nowrap",
          }),
        },
      },
      MuiTableRow: { styleOverrides: { root: { "&:last-child td": { borderBottom: 0 } } } },
      MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
    },
  });

const consultas = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } });

/** Every app-wide provider: data cache, theme painted with the brand colors, date pickers, confirm dialogs and toasts. */
export function Tema({ children }: { children: ReactNode }) {
  const colores = useTienda((s) => s.colores);
  const theme = useMemo(() => crearTema(coloresEfectivos(colores)), [colores]);
  return (
    // One locale for now. To add a language: add messages/<locale>.json and choose locale and messages here.
    <NextIntlClientProvider locale="es" messages={mensajes} timeZone="America/El_Salvador">
    <QueryClientProvider client={consultas}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="es">
          <ConfirmProvider>
            <SnackbarProvider maxSnack={3} autoHideDuration={4000} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
              {children}
            </SnackbarProvider>
          </ConfirmProvider>
        </LocalizationProvider>
      </ThemeProvider>
      {/* Renders nothing in production builds. */}
      <ReactQueryDevtools buttonPosition="bottom-left" />
    </QueryClientProvider>
    </NextIntlClientProvider>
  );
}

export function ModoOscuro() {
  const { mode, systemMode, setMode } = useColorScheme();
  const oscuro = (mode === "system" ? systemMode : mode) === "dark";
  const t = useTranslations("menu");
  const etiqueta = oscuro ? t("modoClaro") : t("modoOscuro");
  return (
    <Tooltip title={etiqueta}>
      {/* mode is undefined until hydration; keep the slot so the navbar does not shift. */}
      <IconButton
        color="inherit"
        aria-label={etiqueta}
        onClick={() => setMode(oscuro ? "light" : "dark")}
        sx={{ visibility: mode ? "visible" : "hidden" }}
      >
        {oscuro ? <LightModeIcon /> : <DarkModeIcon />}
      </IconButton>
    </Tooltip>
  );
}
