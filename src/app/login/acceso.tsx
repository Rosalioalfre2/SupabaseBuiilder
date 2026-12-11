"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Campo, Formulario } from "@/components/formulario";
import { api } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { esquemas } from "@/lib/esquemas";
import { ModoOscuro, TINTA } from "../tema";

export function Acceso({ aviso }: { aviso?: string }) {
  const router = useRouter();
  const t = useTranslations("login");
  const entrarConGoogle = () =>
    createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback` } });
  return (
    <Box sx={{ minHeight: "100dvh", display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1.1fr) minmax(0, 1fr)" } }}>
      <Box
        sx={{
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          justifyContent: "space-between",
          bgcolor: TINTA,
          color: "#fff",
          p: 6,
        }}
      >
        <Typography sx={{ fontWeight: 700, fontSize: 20 }}>SysDoctor</Typography>
        <Box>
          <Typography component="p" sx={{ fontSize: "clamp(2rem, 3.2vw, 2.9rem)", fontWeight: 600, lineHeight: 1.12, letterSpacing: "-0.025em", maxWidth: "14ch" }}>
            {t("lema")}
          </Typography>
          <Typography sx={{ mt: 2, color: "rgba(255,255,255,.68)", maxWidth: "44ch" }}>
            {t("resumen")}
          </Typography>
        </Box>
      </Box>
      <Box component="main" sx={{ display: "grid", placeItems: "center", p: 3, position: "relative", bgcolor: "background.paper" }}>
        <Box sx={{ position: "absolute", top: 12, right: 12 }}>
          <ModoOscuro />
        </Box>
        <Box sx={{ width: "100%", maxWidth: 360, display: "grid", gap: 2.5 }}>
          <Box>
            <Typography sx={{ display: { md: "none" }, fontWeight: 700, color: "primary.main", mb: 1 }}>SysDoctor</Typography>
            <Typography variant="h4" component="h1">
              {t("titulo")}
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              {t("ayuda")}
            </Typography>
          </Box>
          {aviso && <Alert severity="error">{aviso}</Alert>}
          <Formulario
            esquema={esquemas.login}
            valores={{ email: "", password: "" }}
            etiqueta={t("titulo")}
            accion={async (v) => {
              await api("/auth/login", { json: v });
              router.replace("/");
            }}
          >
            <Campo etiqueta={t("correo")} name="email" type="email" autoComplete="username" required />
            <Campo etiqueta={t("password")} name="password" type="password" autoComplete="current-password" required />
          </Formulario>
          <Divider>o</Divider>
          <Button onClick={entrarConGoogle} variant="outlined">
            {t("google")}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
