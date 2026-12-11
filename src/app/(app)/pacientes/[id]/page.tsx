"use client";

import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import Alert from "@mui/material/Alert";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { RecortarImagen } from "@/components/archivos";
import { Archivo, Formulario } from "@/components/formulario";
import { Cargando, Dato, Datos, Fallo } from "@/components/ui";
import { api, edad, fecha, subir, useDatos } from "@/lib/api";
import type { Contacto, Paciente } from "@/lib/tipos";
import { esquemas } from "@/lib/esquemas";
import { useSesion } from "@/lib/tienda";
import { CamposPaciente, valoresPaciente } from "../campos";
import { Consultas } from "./consultas";
import { Recetas } from "./recetas";
import { Adjuntos, CitasPaciente, Contactos, MedicacionPaciente, Vacunas } from "./registros";

const CLINICAS = [
  ["consultas", "Consultas"],
  ["recetas", "Recetas"],
  ["vacunas", "Vacunas"],
  ["medicacion", "Medicación"],
  ["adjuntos", "Adjuntos"],
];

export default function Ficha() {
  const { id } = useParams<{ id: string }>();
  const { clinico } = useSesion();
  const { datos: p, error, recargar } = useDatos<Paciente>(`/pacientes/${id}`);
  // The tab lives in the URL so each one is a real link: it can be opened in a new tab or shared.
  const [foto, setFoto] = useState<File>();
  const { datos: contactos } = useDatos<Contacto[]>(`/contactos?pacienteId=${id}`);
  const pedida = useSearchParams().get("tab") ?? "datos";
  const visibles = ["datos", "contactos", ...(clinico ? CLINICAS.map(([valor]) => valor) : []), "citas"];
  const tab = visibles.includes(pedida) ? pedida : "datos";
  const enlace = (valor: string) => ({ component: Link, href: `/pacientes/${id}?tab=${valor}`, scroll: false, value: valor });
  if (error) return <Fallo>{error}</Fallo>;
  if (!p) return <Cargando mensaje="Cargando el expediente…" forma="ficha" />;
  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, display: "grid", gap: 2.5 }}>
        <Stack direction="row" spacing={2.5} sx={{ alignItems: "center" }}>
          <Avatar
            alt=""
            src={p.fotoKey ? `/api/pacientes/${p.id}/foto?v=${p.fotoKey}` : undefined}
            sx={{ width: 72, height: 72, fontSize: 26, fontWeight: 600, bgcolor: "primary.main", color: "primary.contrastText" }}
          >
            {p.nombres[0]}
            {p.apellidos[0]}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary">
              Expediente n.º {p.id}
            </Typography>
            <Typography variant="h4" component="h1">
              {p.nombres} {p.apellidos}
            </Typography>
          </Box>
        </Stack>
        <Datos>
          <Dato etiqueta="Edad">{p.fechaNacimiento && `${edad(p.fechaNacimiento)} años`}</Dato>
          <Dato etiqueta="Nacimiento">{p.fechaNacimiento && fecha(p.fechaNacimiento)}</Dato>
          <Dato etiqueta="Sexo">{p.sexo === "F" ? "Femenino" : p.sexo === "M" ? "Masculino" : null}</Dato>
          <Dato etiqueta="Documento">{p.documento}</Dato>
          <Dato etiqueta="Tipo de sangre">{p.tipoSangre}</Dato>
          <Dato etiqueta="Teléfono">{p.telefono}</Dato>
          <Dato etiqueta="Contacto de emergencia">
            {contactos?.[0] && `${contactos[0].nombre}${contactos[0].telefono ? `, ${contactos[0].telefono}` : ""}${contactos.length > 1 ? ` (+${contactos.length - 1})` : ""}`}
          </Dato>
        </Datos>
        {p.alergias && (
          <Alert severity="error" icon={<WarningAmberIcon />}>
            <strong>Alergias:</strong> {p.alergias}
          </Alert>
        )}
      </Paper>
      <Tabs
        value={tab}
        variant="scrollable"
        allowScrollButtonsMobile
        aria-label="Secciones del expediente"
        sx={{ borderBottom: 1, borderColor: "divider" }}
      >
        <Tab {...enlace("datos")} label="Datos" />
        <Tab {...enlace("contactos")} label="Contactos de emergencia" />
        {clinico && CLINICAS.map(([valor, texto]) => <Tab key={valor} {...enlace(valor)} label={texto} />)}
        <Tab {...enlace("citas")} label="Citas" />
      </Tabs>
      <Box role="tabpanel">
        {tab === "datos" && (
          <Stack spacing={3}>
            <Formulario
              esquema={esquemas.paciente}
              valores={valoresPaciente(p)}
              exito="Paciente guardado"
              accion={(v) => api(`/pacientes/${p.id}`, { method: "PUT", json: v }).then(recargar)}
            >
              <CamposPaciente />
            </Formulario>
            {/* The picked image is cropped to a square first; the upload happens from the crop dialog. */}
            <Archivo etiqueta="Cambiar foto (PNG o JPEG)" accept="image/png,image/jpeg" accion={async (a) => setFoto(a)} />
            {foto && (
              <RecortarImagen
                archivo={foto}
                cerrar={() => setFoto(undefined)}
                alAceptar={(recortada) => subir(`/pacientes/${p.id}/foto`, recortada).then(recargar)}
              />
            )}
          </Stack>
        )}
        {tab === "contactos" && <Contactos pacienteId={p.id} />}
        {tab === "consultas" && <Consultas pacienteId={p.id} />}
        {tab === "recetas" && <Recetas pacienteId={p.id} email={p.email} />}
        {tab === "vacunas" && <Vacunas pacienteId={p.id} />}
        {tab === "medicacion" && <MedicacionPaciente pacienteId={p.id} />}
        {tab === "adjuntos" && <Adjuntos pacienteId={p.id} />}
        {tab === "citas" && <CitasPaciente pacienteId={p.id} />}
      </Box>
    </Stack>
  );
}
