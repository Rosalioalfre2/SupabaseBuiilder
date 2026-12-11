"use client";

import AccountCircleIcon from "@mui/icons-material/AccountCircleOutlined";
import BarChartIcon from "@mui/icons-material/BarChartOutlined";
import BusinessIcon from "@mui/icons-material/BusinessOutlined";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonthOutlined";
import HistoryIcon from "@mui/icons-material/HistoryOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import MenuIcon from "@mui/icons-material/Menu";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import PeopleIcon from "@mui/icons-material/PeopleAltOutlined";
import SellIcon from "@mui/icons-material/SellOutlined";
import SettingsIcon from "@mui/icons-material/SettingsOutlined";
import AppBar from "@mui/material/AppBar";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Collapse from "@mui/material/Collapse";
import Container from "@mui/material/Container";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Skeleton from "@mui/material/Skeleton";
import TextField from "@mui/material/TextField";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Sentry from "@sentry/nextjs";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { Cargando, Fallo } from "@/components/ui";
import { api, useDatos } from "@/lib/api";
import { useMenu, useTienda } from "@/lib/tienda";
import type { Me } from "@/lib/tipos";
import { ModoOscuro } from "../tema";

const ANCHO = 248;
const ROL = { ADMIN: "Administrador", MEDICO: "Médico", RECEPCION: "Recepción" };
// Overlays derived from the menu's own text color, so they work on any secondary color a clinic picks.
const velo = (porcentaje: number) => `color-mix(in srgb, currentColor ${porcentaje}%, transparent)`;
type Enlace =
  | { texto: string; icono: ReactNode; href: string }
  | { texto: string; icono: ReactNode; base: string; hijos: { href: string; texto: string }[] };
const estiloEnlace = {
  borderRadius: 2,
  opacity: 0.8,
  "&:hover": { bgcolor: velo(8) },
  "&.Mui-selected, &.Mui-selected:hover": { bgcolor: velo(16), opacity: 1 },
};

function PantallaConError({ error, resetErrorBoundary }: FallbackProps) {
  const t = useTranslations();
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={resetErrorBoundary}>
          {t("comun.reintentar")}
        </Button>
      }
    >
      <AlertTitle>{t("error.titulo")}</AlertTitle>
      {t("error.ayuda")} {error instanceof Error && `(${error.message})`}
    </Alert>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  const { datos, error } = useDatos<Me>("/auth/me");
  const me = useTienda((s) => s.me);
  const setMe = useTienda((s) => s.setMe);
  // Pages read the session from the store, so they render only once it is there.
  useEffect(() => setMe(datos ?? null), [setMe, datos]);
  const ruta = usePathname();
  const { abierto, alternar, cerrar } = useMenu();
  const escritorio = useMediaQuery((tema: Theme) => tema.breakpoints.up("md"));
  const t = useTranslations("menu");
  // "salir" or "cambiar" while that request is in flight, to show progress and block a second click.
  const [ocupado, setOcupado] = useState<"salir" | "cambiar">();
  // The settings group starts open when one of its pages is the current one.
  const [grupoAbierto, setGrupoAbierto] = useState(ruta.startsWith("/configuracion"));
  if (error) return <Box sx={{ p: 3 }}><Fallo>{error}</Fallo></Box>;
  if (!me) {
    return (
      <Box>
        <Box sx={{ height: 64, px: 3, display: "flex", alignItems: "center", gap: 2, bgcolor: "background.paper", borderBottom: 1, borderColor: "divider" }}>
          <Skeleton variant="rounded" width={34} height={34} />
          <Skeleton width={180} height={28} />
        </Box>
        <Box sx={{ p: { xs: 2, sm: 3, lg: 5 } }}>
          <Cargando mensaje={t("cargandoSesion")} forma="tabla" />
        </Box>
      </Box>
    );
  }

  const salir = async () => {
    setOcupado("salir");
    await api("/auth/logout", { method: "POST" }).catch(() => setOcupado(undefined));
    window.location.assign("/login");
  };
  // A full reload: every screen's data depends on the active franquicia and consultorio.
  const cambiar = async (valor: string) => {
    const [franquiciaId, consultorioId] = valor.split(":").map((v) => (v ? Number(v) : null));
    setOcupado("cambiar");
    try {
      await api("/auth/contexto", { json: { franquiciaId, consultorioId } });
      window.location.assign("/");
    } catch {
      setOcupado(undefined);
    }
  };

  const enlaces = ([
    me.rol && { href: "/pacientes", texto: t("pacientes"), icono: <PeopleIcon /> },
    me.rol && { href: "/agenda", texto: t("agenda"), icono: <CalendarMonthIcon /> },
    me.rol === "ADMIN" && { href: "/reportes", texto: t("reportes"), icono: <BarChartIcon /> },
    me.rol === "ADMIN" && {
      base: "/configuracion",
      texto: t("configuracion"),
      icono: <SettingsIcon />,
      hijos: [
        { href: "/configuracion/marca", texto: "Marca" },
        { href: "/configuracion/consultorios", texto: "Consultorios" },
        { href: "/configuracion/usuarios", texto: "Usuarios y doctores" },
        { href: "/configuracion/catalogos", texto: "Catálogos" },
        { href: "/configuracion/correos", texto: "Correos" },
      ],
    },
    me.superAdmin && { href: "/franquicias", texto: t("franquicias"), icono: <BusinessIcon /> },
    me.superAdmin && { href: "/planes", texto: t("planes"), icono: <SellIcon /> },
    (me.rol === "ADMIN" || me.superAdmin) && { href: "/bitacora", texto: t("bitacora"), icono: <HistoryIcon /> },
    { href: "/perfil", texto: t("perfil"), icono: <AccountCircleIcon /> },
  ] as (Enlace | false | null)[]).filter((e): e is Enlace => !!e);
  const activa = me.opciones.find((o) => o.franquiciaId === me.franquiciaId && o.consultorioId === me.consultorioId);
  const pendiente = !me.superAdmin && me.opciones.length === 0;
  const nombre = activa?.consultorio ?? activa?.franquicia ?? "SysDoctor";
  const logo = me.consultorioId ? `/api/public/logos/consultorio/${me.consultorioId}` : undefined;

  const lateral = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", p: 2, gap: 3 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 1, pt: 1 }}>
        <Avatar variant="rounded" alt="" src={logo} sx={{ bgcolor: velo(14), color: "inherit", fontWeight: 700, width: 40, height: 40 }}>
          {nombre[0]}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 600, lineHeight: 1.25 }}>
            {nombre}
          </Typography>
          {activa?.consultorio && (
            <Typography noWrap variant="caption" component="p" sx={{ opacity: 0.68 }}>
              {activa.franquicia}
            </Typography>
          )}
        </Box>
      </Box>
      <List component="nav" aria-label="Principal" disablePadding sx={{ display: "grid", gap: 0.5 }}>
        {enlaces.map((e) =>
          "hijos" in e ? (
            <Box key={e.texto}>
              <ListItemButton
                onClick={() => setGrupoAbierto(!grupoAbierto)}
                aria-expanded={grupoAbierto}
                sx={{ ...estiloEnlace, ...(ruta.startsWith(e.base) && !grupoAbierto ? { bgcolor: velo(16), opacity: 1 } : {}) }}
              >
                <ListItemIcon sx={{ color: "inherit", minWidth: 36 }}>{e.icono}</ListItemIcon>
                <ListItemText primary={e.texto} slotProps={{ primary: { sx: { fontWeight: 500 } } }} />
                {grupoAbierto ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
              </ListItemButton>
              <Collapse in={grupoAbierto} unmountOnExit>
                <List disablePadding sx={{ display: "grid", gap: 0.25, mt: 0.25 }}>
                  {e.hijos.map((h) => (
                    <ListItemButton
                      key={h.href}
                      component={Link}
                      href={h.href}
                      selected={ruta.startsWith(h.href)}
                      onClick={() => !escritorio && cerrar()}
                      sx={{ ...estiloEnlace, pl: 6.5, py: 0.5 }}
                    >
                      <ListItemText primary={h.texto} slotProps={{ primary: { sx: { fontSize: 14 } } }} />
                    </ListItemButton>
                  ))}
                </List>
              </Collapse>
            </Box>
          ) : (
            <ListItemButton
              key={e.href}
              component={Link}
              href={e.href}
              selected={ruta.startsWith(e.href)}
              onClick={() => !escritorio && cerrar()}
              sx={estiloEnlace}
            >
              <ListItemIcon sx={{ color: "inherit", minWidth: 36 }}>{e.icono}</ListItemIcon>
              <ListItemText primary={e.texto} slotProps={{ primary: { sx: { fontWeight: 500 } } }} />
            </ListItemButton>
          ),
        )}
      </List>
      <Typography variant="caption" sx={{ mt: "auto", px: 1, opacity: 0.5 }}>
        SysDoctor
      </Typography>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100dvh" }}>
      {/* On desktop the menu pushes the page; on small screens it slides over it. */}
      <Box
        component="aside"
        sx={{
          width: escritorio && abierto ? ANCHO : 0,
          flexShrink: 0,
          transition: "width 200ms ease",
          "@media (prefers-reduced-motion: reduce)": { transition: "none" },
        }}
      >
        <Drawer
          variant={escritorio ? "persistent" : "temporary"}
          open={abierto}
          onClose={cerrar}
          slotProps={{
            // Painted with the brand's secondary color; contrastText keeps the labels readable on it.
            paper: { sx: { width: ANCHO, bgcolor: "secondary.main", color: "secondary.contrastText", border: 0, backgroundImage: "none" } },
          }}
        >
          {lateral}
        </Drawer>
      </Box>
      <Box sx={{ flexGrow: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <AppBar position="sticky" color="inherit" elevation={0} sx={{ bgcolor: "background.paper", borderBottom: 1, borderColor: "divider" }}>
          <Toolbar sx={{ gap: 1 }}>
            <Tooltip title={abierto ? t("ocultar") : t("mostrar")}>
              <IconButton edge="start" color="inherit" aria-label={abierto ? t("ocultar") : t("mostrar")} aria-expanded={abierto} onClick={alternar}>
                {abierto ? <MenuOpenIcon /> : <MenuIcon />}
              </IconButton>
            </Tooltip>
            {!(escritorio && abierto) && (
              <Box component={Link} href="/" sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0, mr: 1, color: "inherit", textDecoration: "none" }}>
                <Avatar variant="rounded" alt="" src={logo} sx={{ bgcolor: "primary.main", color: "primary.contrastText", fontWeight: 700, width: 34, height: 34 }}>
                  {nombre[0]}
                </Avatar>
                <Typography noWrap sx={{ fontWeight: 600, display: { xs: "none", sm: "block" }, maxWidth: 220 }}>
                  {nombre}
                </Typography>
              </Box>
            )}
            {(me.opciones.length > 1 || me.superAdmin) && (
              <TextField
                select
                hiddenLabel
                size="small"
                value={`${me.franquiciaId ?? ""}:${me.consultorioId ?? ""}`}
                onChange={(e) => cambiar(e.target.value)}
                disabled={ocupado === "cambiar"}
                slotProps={{ select: { native: true }, htmlInput: { "aria-label": t("consultorioActivo") } }}
                sx={{ width: { xs: 150, sm: 300 } }}
              >
                {me.superAdmin && <option value=":">{t("plataforma")}</option>}
                {me.franquiciaId && !me.consultorioId && activa?.consultorioId !== null && (
                  <option value={`${me.franquiciaId}:`}>{t("elegirConsultorio")}</option>
                )}
                {me.opciones.map((o) => (
                  <option key={`${o.franquiciaId}:${o.consultorioId}`} value={`${o.franquiciaId}:${o.consultorioId ?? ""}`}>
                    {o.consultorio ? `${o.consultorio} — ${o.franquicia}` : o.franquicia}
                  </option>
                ))}
              </TextField>
            )}
            <Box sx={{ flexGrow: 1 }} />
            <ModoOscuro />
            <Box sx={{ display: { xs: "none", md: "flex" }, alignItems: "center", gap: 1.25, ml: 1, minWidth: 0 }}>
              <Avatar sx={{ width: 34, height: 34, bgcolor: "primary.main", color: "primary.contrastText", fontSize: 15, fontWeight: 600 }}>
                {me.nombre[0]?.toUpperCase()}
              </Avatar>
              <Box sx={{ minWidth: 0, maxWidth: 200 }}>
                <Typography noWrap variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                  {me.nombre}
                </Typography>
                <Typography noWrap variant="caption" color="text.secondary" component="p">
                  {me.rol ? ROL[me.rol] : me.superAdmin ? "Super administrador" : "Sin acceso"}
                </Typography>
              </Box>
            </Box>
            <Tooltip title={t("salir")}>
              <IconButton color="inherit" aria-label={t("salir")} onClick={salir} loading={ocupado === "salir"}>
                <LogoutIcon />
              </IconButton>
            </Tooltip>
          </Toolbar>
        </AppBar>
        {/* Fluid: the page takes the full width left by the menu, with only side gutters. */}
        <Container component="main" maxWidth={false} sx={{ py: { xs: 3, md: 4 }, px: { xs: 2, sm: 3, lg: 5 } }}>
          {pendiente && ruta !== "/perfil" ? (
            <Box sx={{ maxWidth: 480 }}>
              <Typography variant="h4" component="h1">
                Cuenta pendiente de autorización
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                Tu cuenta <strong>{me.email}</strong> todavía no tiene acceso a ninguna clínica. Pide al administrador de tu
                clínica que autorice ese correo.
              </Typography>
            </Box>
          ) : (
            // A failing screen is contained here: the menu stays usable. Navigating away clears the error.
            <>
            {!me.superAdmin && me.plan && me.plan.dias <= 7 && (
              <Alert severity={me.plan.dias < 0 ? "error" : "warning"} sx={{ mb: 3 }}>
                {me.plan.dias < 0
                  ? `Tu plan ${me.plan.nombre} venció. La cuenta está en modo solo lectura: contacta para renovar.`
                  : `Tu plan ${me.plan.nombre} vence en ${me.plan.dias} día${me.plan.dias === 1 ? "" : "s"}. Contacta para renovar.`}
              </Alert>
            )}
            <ErrorBoundary FallbackComponent={PantallaConError} resetKeys={[ruta]} onError={(e) => Sentry.captureException(e)}>
              {/* Screens that read the URL's query string suspend while it resolves. */}
              <Suspense fallback={<Cargando mensaje={t("cargandoSesion")} forma="tabla" />}>{children}</Suspense>
            </ErrorBoundary>
            </>
          )}
        </Container>
      </Box>
    </Box>
  );
}
