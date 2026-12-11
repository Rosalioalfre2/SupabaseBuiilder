import CheckIcon from "@mui/icons-material/Check";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { COLOR, TINTA } from "../tema";

export const metadata: Metadata = {
  title: "SysDoctor · Expediente de pacientes para tus consultorios",
  description: "Agenda, consultas, recetas, vacunas y medicación en un solo lugar. Prueba gratis 30 días.",
};

// shortcut: placeholder address, set the real sales contact before publishing.
const CONTACTO = "mailto:ventas@tudominio.com?subject=Quiero%20probar%20SysDoctor";

const FUNCIONES = [
  ["Expediente completo", "Datos, contactos de emergencia, consultas, medicación y archivos del paciente en una sola ficha."],
  ["Agenda de citas", "Calendario por consultorio y médico, con confirmación por correo al paciente."],
  ["Consulta y receta", "Registra la consulta con texto enriquecido y entrega la receta en PDF con tu marca."],
  ["Varios consultorios", "Una franquicia, muchas sedes. Cada equipo ve solo lo suyo; tú ves todo en Reportes."],
  ["Tu marca", "Logo y colores propios en la app, los correos y las recetas."],
  ["Seguro y auditado", "Roles por usuario y bitácora de quién hizo qué y cuándo."],
];

const PLANES = [
  { nombre: "Prueba", precio: 0, nota: "30 días gratis", items: ["200 pacientes", "3 usuarios", "1 consultorio", "200 MB de archivos"] },
  { nombre: "Básico", precio: 19, items: ["500 pacientes", "2 usuarios", "1 consultorio", "1 GB de archivos"] },
  { nombre: "Profesional", precio: 39, destacado: true, items: ["3,000 pacientes", "6 usuarios", "3 consultorios", "5 GB de archivos"] },
  { nombre: "Clínica", precio: 79, items: ["Pacientes ilimitados", "20 usuarios", "10 consultorios", "20 GB de archivos"] },
];

const PREGUNTAS = [
  ["¿Qué pasa cuando termina la prueba?", "Tu cuenta pasa a solo lectura: sigues viendo todo, sin perder nada. Al contratar un plan se reactiva al instante."],
  ["¿Puedo cambiar de plan?", "Sí, en cualquier momento. El cambio aplica de inmediato."],
  ["¿Mis datos están seguros?", "Cada franquicia está aislada de las demás y cada acción queda en la bitácora."],
];

const Etiqueta = ({ children }: { children: string }) => (
  <Typography sx={{ color: "primary.main", fontWeight: 600, fontSize: 14, letterSpacing: ".06em", textTransform: "uppercase", mb: 1 }}>
    {children}
  </Typography>
);

export default function Bienvenida() {
  return (
    <Box component="main" sx={{ bgcolor: "background.default" }}>
      <Box component="header" sx={{ bgcolor: TINTA, color: "#fff" }}>
        <Container maxWidth="lg" sx={{ py: 2, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Typography sx={{ fontWeight: 700, fontSize: 20 }}>SysDoctor</Typography>
          <Button href="/login" color="inherit" variant="outlined" size="small">
            Entrar
          </Button>
        </Container>
        <Container maxWidth="lg" sx={{ py: { xs: 8, md: 14 } }}>
          <Typography
            component="h1"
            sx={{ fontSize: "clamp(2.2rem, 5vw, 4rem)", fontWeight: 600, lineHeight: 1.08, letterSpacing: "-0.03em", maxWidth: "16ch" }}
          >
            El expediente de cada paciente, en todos tus consultorios.
          </Typography>
          <Typography sx={{ mt: 3, fontSize: 20, color: "rgba(255,255,255,.72)", maxWidth: "48ch" }}>
            Agenda, consultas, recetas, vacunas y medicación en un solo lugar. Deja el papel y las hojas de cálculo.
          </Typography>
          <Box sx={{ mt: 5, display: "flex", gap: 2, flexWrap: "wrap" }}>
            <Button href={CONTACTO} variant="contained" size="large" sx={{ bgcolor: "#fff", color: TINTA, "&:hover": { bgcolor: "#e6f2f1" } }}>
              Probar 30 días gratis
            </Button>
            <Button href="#planes" color="inherit" size="large">
              Ver planes
            </Button>
          </Box>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 8, md: 12 } }}>
        <Etiqueta>Todo en uno</Etiqueta>
        <Typography component="h2" variant="h4" sx={{ mb: 5, maxWidth: "24ch" }}>
          Lo que tu consultorio usa cada día
        </Typography>
        <Box sx={{ display: "grid", gap: 4, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(3, 1fr)" } }}>
          {FUNCIONES.map(([titulo, texto]) => (
            <Box key={titulo} sx={{ borderTop: 3, borderColor: "primary.main", pt: 2 }}>
              <Typography component="h3" variant="h6">
                {titulo}
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                {texto}
              </Typography>
            </Box>
          ))}
        </Box>
      </Container>

      <Box id="planes" sx={{ bgcolor: "background.paper", py: { xs: 8, md: 12 } }}>
        <Container maxWidth="lg">
          <Etiqueta>Planes</Etiqueta>
          <Typography component="h2" variant="h4" sx={{ mb: 5 }}>
            Precio claro, sin contratos forzosos
          </Typography>
          <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
            {PLANES.map((p) => (
              <Box
                key={p.nombre}
                sx={{
                  p: 3,
                  border: p.destacado ? 2 : 1,
                  borderColor: p.destacado ? "primary.main" : "divider",
                  borderRadius: 2,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <Typography component="h3" variant="h6">
                  {p.nombre}
                  {p.destacado && <Typography component="span" sx={{ ml: 1, color: "primary.main", fontSize: 13, fontWeight: 600 }}>Más elegido</Typography>}
                </Typography>
                <Typography sx={{ fontSize: 40, fontWeight: 700, my: 1 }}>
                  ${p.precio}
                  <Typography component="span" color="text.secondary"> USD/mes</Typography>
                </Typography>
                {p.nota && <Typography color="primary.main" sx={{ fontWeight: 600 }}>{p.nota}</Typography>}
                <Box component="ul" sx={{ listStyle: "none", p: 0, my: 2, flex: 1, display: "grid", gap: 1 }}>
                  {p.items.map((i) => (
                    <Box component="li" key={i} sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                      <CheckIcon fontSize="small" color="primary" />
                      {i}
                    </Box>
                  ))}
                </Box>
                <Button href={CONTACTO} variant={p.destacado ? "contained" : "outlined"}>
                  {p.precio === 0 ? "Empezar gratis" : "Contratar"}
                </Button>
              </Box>
            ))}
          </Box>
        </Container>
      </Box>

      <Container maxWidth="md" sx={{ py: { xs: 8, md: 12 } }}>
        <Etiqueta>Preguntas</Etiqueta>
        <Typography component="h2" variant="h4" sx={{ mb: 4 }}>
          Antes de empezar
        </Typography>
        {PREGUNTAS.map(([p, r]) => (
          <Box key={p} sx={{ py: 2.5, borderTop: 1, borderColor: "divider" }}>
            <Typography component="h3" variant="h6">
              {p}
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              {r}
            </Typography>
          </Box>
        ))}
      </Container>

      <Box sx={{ bgcolor: COLOR, color: "#fff", py: { xs: 7, md: 10 }, textAlign: "center" }}>
        <Container maxWidth="sm">
          <Typography component="h2" variant="h4">
            Ordena tu consultorio hoy
          </Typography>
          <Typography sx={{ mt: 1.5, mb: 4, opacity: 0.85 }}>30 días gratis. Sin tarjeta.</Typography>
          <Button href={CONTACTO} variant="contained" size="large" sx={{ bgcolor: "#fff", color: TINTA, "&:hover": { bgcolor: "#e6f2f1" } }}>
            Probar gratis
          </Button>
        </Container>
      </Box>

      <Box component="footer" sx={{ bgcolor: TINTA, color: "rgba(255,255,255,.6)", py: 3, textAlign: "center", fontSize: 14 }}>
        © {new Date().getFullYear()} SysDoctor
      </Box>
    </Box>
  );
}
