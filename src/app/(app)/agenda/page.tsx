"use client";

import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import MuiLink from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import dayjs from "dayjs";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useDebounce } from "use-debounce";
import { useState } from "react";
import { BotonAccion, BotonNuevo } from "@/components/crud";
import { useFiltros } from "@/components/filtros";
import { Area, CampoFecha, CampoHora, CampoNumero, Entrada, EntradaFecha, Formulario, Modal, Selector } from "@/components/formulario";
import { Cabecera, Cargando, Fallo, Rejilla, Vacio } from "@/components/ui";
import { api, fechaHora, hora, hoy, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";
import { ESTADO_CITA as ESTADO } from "@/lib/citas";
import { useSesion } from "@/lib/tienda";
import { Calendario } from "./calendario";
import type { Cita, CitaVista, Medico, Paciente } from "@/lib/tipos";

export default function Agenda() {
  const { me } = useSesion();
  const { enqueueSnackbar } = useSnackbar();
  // Day and view live in the URL so a given day or week can be linked or opened in another tab.
  const [{ dia, vista }, setUrl] = useQueryStates({
    dia: parseAsString.withDefault(hoy()),
    // Month first: the usual question on opening the agenda is "how does the month look".
    vista: parseAsStringLiteral(["dia", "timeGridWeek", "dayGridMonth"]).withDefault("dayGridMonth"),
  });
  const setDia = (d: string) => setUrl({ dia: d });
  // undefined: closed. Otherwise the day and hour the new appointment starts from.
  const [nueva, setNueva] = useState<{ fecha: string; hora: string }>();
  const [version, setVersion] = useState(0);
  // The appointment whose attendance and summary are being recorded.
  const [resultadoId, setResultadoId] = useState<number>();
  const [busqueda, setBusqueda] = useState("");
  // Day bounds are computed in the browser's zone, so the server never has to guess the clinic's.
  const desde = dayjs(dia).startOf("day");
  const { datos, error, recargar, cargando } = useDatos<CitaVista[]>(
    me.consultorioId ? `/citas?desde=${desde.toISOString()}&hasta=${desde.add(1, "day").toISOString()}` : null,
  );
  const { datos: medicos } = useDatos<Medico[]>(me.consultorioId ? "/medicos" : null);
  const [buscado] = useDebounce(busqueda, 300);
  const { datos: pacientes } = useDatos<Paciente[]>(nueva ? `/pacientes?q=${encodeURIComponent(buscado)}` : null);

  const mover = (dias: number) => setDia(desde.add(dias, "day").format("YYYY-MM-DD"));
  const cerrar = () => setNueva(undefined);
  const estado = (c: Cita, nuevo: Cita["estado"]) => api(`/citas/${c.id}`, { method: "PUT", json: { ...c, estado: nuevo } }).then(recargar);
  const titulo = desde.format("dddd, D [de] MMMM");
  // Looked up by id on every render: the dialog must start from the appointment as it is now, not as it
  // was when a button was clicked (its status may have just been changed from the row).
  const resultado = datos?.find((c) => c.cita.id === resultadoId)?.cita;
  const setResultado = (c?: Cita) => setResultadoId(c?.id);
  const { filtradas, barra, activos } = useFiltros(datos, {
    buscar: "Buscar paciente o motivo",
    texto: (c) => `${c.paciente} ${c.cita.motivo ?? ""}`,
    filtros: [
      {
        clave: "medico",
        etiqueta: "Médico",
        opciones: (medicos ?? []).map((m) => ({ valor: String(m.id), texto: m.nombre })),
        coincide: (c, v) => c.cita.medicoId === v,
      },
      {
        clave: "estado",
        etiqueta: "Estado",
        opciones: Object.entries(ESTADO).map(([valor, e]) => ({ valor, texto: e.texto })),
        coincide: (c, v) => c.cita.estado === v,
      },
    ],
  });

  if (!me.consultorioId) return <Vacio>Elige un consultorio en la barra superior para ver su agenda.</Vacio>;

  return (
    <Stack spacing={3}>
      <Cabecera
        titulo="Agenda"
        descripcion={
          vista === "dia" ? (
            <Box component="span" sx={{ display: "inline-block", "&::first-letter": { textTransform: "uppercase" } }}>{titulo}</Box>
          ) : (
            "Haz clic en un hueco para programar una cita, o en una cita para abrir el expediente."
          )
        }
      >
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", display: vista === "dia" ? "flex" : "none" }}>
          <IconButton aria-label="Día anterior" onClick={() => mover(-1)}>
            <ChevronLeftIcon />
          </IconButton>
          <EntradaFecha compacto etiqueta="Día" valor={dia} alCambiar={(d) => d && setDia(d)} sx={{ width: 190 }} />
          <IconButton aria-label="Día siguiente" onClick={() => mover(1)}>
            <ChevronRightIcon />
          </IconButton>
          <Button color="inherit" onClick={() => setDia(hoy())}>
            Hoy
          </Button>
        </Stack>
        <ToggleButtonGroup size="small" exclusive value={vista} onChange={(_, v) => v && setUrl({ vista: v })} aria-label="Vista de la agenda">
          <ToggleButton value="dia">Día</ToggleButton>
          <ToggleButton value="timeGridWeek">Semana</ToggleButton>
          <ToggleButton value="dayGridMonth">Mes</ToggleButton>
        </ToggleButtonGroup>
        <BotonNuevo onClick={() => setNueva({ fecha: dia, hora: "" })}>Nueva cita</BotonNuevo>
      </Cabecera>
      <Modal abierto={!!nueva} titulo="Nueva cita" cerrar={cerrar}>
        {nueva && (<Formulario
          esquema={esquemas.cita}
          valores={{ pacienteId: "", medicoId: "", fecha: nueva.fecha, hora: nueva.hora, duracion: "30", motivo: "" }}
          etiqueta="Programar cita"
          exito="Cita programada"
          alCancelar={cerrar}
          accion={async ({ fecha, hora, duracion, ...v }) => {
            const inicio = dayjs(`${fecha}T${hora}`);
            await api("/citas", { json: { ...v, inicio, fin: inicio.add(duracion, "minute") } });
            cerrar();
            setDia(fecha);
            setVersion((n) => n + 1);
            recargar();
          }}
        >
          <Rejilla>
            <Entrada etiqueta="Buscar paciente" type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            <Selector etiqueta="Paciente" name="pacienteId" required>
              <option value="">Elige…</option>
              {pacientes?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.apellidos}, {p.nombres} {p.documento && `(${p.documento})`}
                </option>
              ))}
            </Selector>
            <Selector etiqueta="Médico" name="medicoId" required>
              <option value="">Elige…</option>
              {medicos?.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </Selector>
            <CampoFecha etiqueta="Fecha" name="fecha" required />
            <CampoHora etiqueta="Hora" name="hora" required />
            <CampoNumero etiqueta="Duración" name="duracion" sufijo="min" required />
          </Rejilla>
          <Area etiqueta="Motivo" name="motivo" />
          {medicos?.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              Ningún médico atiende en este consultorio. Un administrador debe asignarlos en Configuración.
            </Typography>
          )}
        </Formulario>)}
      </Modal>
      <Modal abierto={!!resultado} titulo="Asistencia y resumen de la cita" cerrar={() => setResultado(undefined)}>
        {resultado && (
          <Formulario
            key={`${resultado.id}:${resultado.estado}`}
            esquema={esquemas.citaResultado}
            valores={{ estado: resultado.estado, resumen: resultado.resumen ?? "" }}
            exito="Cita actualizada"
            alCancelar={() => setResultado(undefined)}
            accion={async (v) => {
              await api(`/citas/${resultado.id}`, { method: "PUT", json: { ...resultado, ...v } });
              setResultado(undefined);
              setVersion((n) => n + 1);
              recargar();
            }}
          >
            <Selector etiqueta="¿El paciente llegó?" name="estado">
              <option value="PROGRAMADA">Aún no se sabe (programada)</option>
              <option value="ATENDIDA">Sí, asistió</option>
              <option value="NO_ASISTIO">No asistió</option>
              <option value="CANCELADA">Se canceló</option>
            </Selector>
            <Area etiqueta="Resumen de la cita" name="resumen" minRows={4} helperText="Qué pasó en la cita, acuerdos o motivo de la ausencia." />
          </Formulario>
        )}
      </Modal>
      <Fallo>{error}</Fallo>
      {vista !== "dia" && (
        <Calendario vista={vista} dia={dia} version={version} alElegir={(fecha, h) => setNueva({ fecha, hora: h ?? "" })} />
      )}
      {vista === "dia" && barra}
      {vista === "dia" && cargando && <Cargando mensaje="Cargando la agenda del día…" />}
      {vista === "dia" && datos && filtradas.length === 0 && (
        <Vacio>{activos ? "Ninguna cita coincide con los filtros." : "Sin citas este día. Programa una con «Nueva cita»."}</Vacio>
      )}
      <Stack component="ol" spacing={1.5} sx={{ listStyle: "none", p: 0, m: 0 }}>
        {vista === "dia" && filtradas.map(({ cita, paciente, medico }) => {
          const e = ESTADO[cita.estado];
          return (
            <Paper
              key={cita.id}
              component="li"
              variant="outlined"
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 2,
                p: 2,
                // The status rule lets the day be scanned without reading each chip.
                borderLeft: 4,
                borderLeftColor: e.color === "default" ? "divider" : `${e.color}.main`,
                opacity: cita.estado === "CANCELADA" ? 0.65 : 1,
              }}
            >
              <Box sx={{ width: 76, fontVariantNumeric: "tabular-nums" }}>
                <Typography sx={{ fontSize: 20, fontWeight: 600, lineHeight: 1.1 }}>{hora(cita.inicio)}</Typography>
                <Typography variant="caption" color="text.secondary">
                  hasta {hora(cita.fin)}
                </Typography>
              </Box>
              <Box sx={{ flexGrow: 1, minWidth: 180 }}>
                <MuiLink component={Link} href={`/pacientes/${cita.pacienteId}`} underline="hover" color="text.primary" sx={{ fontWeight: 600 }}>
                  {paciente}
                </MuiLink>
                <Typography variant="body2" color="text.secondary">
                  {medico}
                  {cita.motivo && `, ${cita.motivo}`}
                </Typography>
                {cita.correoEnviado && (
                  <Typography variant="caption" color="text.secondary" component="p">
                    Correo de confirmación enviado el {fechaHora(cita.correoEnviado)}
                  </Typography>
                )}
                {cita.resumen && (
                  <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: "pre-wrap" }}>
                    <strong>Resumen:</strong> {cita.resumen}
                  </Typography>
                )}
              </Box>
              <Chip label={e.texto} size="small" variant="outlined" color={e.color} />
              <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap" }}>
                {cita.estado === "PROGRAMADA" && (
                  <>
                    <BotonAccion size="small" variant="outlined" accion={() => estado(cita, "ATENDIDA")}>
                      Asistió
                    </BotonAccion>
                    <BotonAccion size="small" variant="outlined" color="warning" accion={() => estado(cita, "NO_ASISTIO")}>
                      No asistió
                    </BotonAccion>
                    <BotonAccion size="small" color="inherit" accion={() => estado(cita, "CANCELADA")}>
                      Cancelar
                    </BotonAccion>
                  </>
                )}
                <Button size="small" color="inherit" onClick={() => setResultado(cita)}>
                  {cita.resumen ? "Editar resumen" : "Añadir resumen"}
                </Button>
                <BotonAccion
                  size="small"
                  color="inherit"
                  accion={async () => {
                    await api(`/citas/${cita.id}/correo`, { method: "POST" });
                    enqueueSnackbar("Correo enviado al paciente", { variant: "success" });
                    await recargar();
                  }}
                >
                  {cita.correoEnviado ? "Reenviar correo" : "Enviar correo"}
                </BotonAccion>
              </Stack>
            </Paper>
          );
        })}
      </Stack>
    </Stack>
  );
}
