"use client";

import DownloadIcon from "@mui/icons-material/DownloadOutlined";
import EventIcon from "@mui/icons-material/EventOutlined";
import VisibilityIcon from "@mui/icons-material/VisibilityOutlined";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import MuiLink from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import dayjs from "dayjs";
import { useState } from "react";
import { VisorArchivo } from "@/components/archivos";
import { CampoCatalogo, SelectorCatalogo } from "@/components/catalogo";
import { AccionesFila, BotonNuevo, useAccionConfirmada, useModal } from "@/components/crud";
import { useFiltros } from "@/components/filtros";
import { Area, Campo, CampoFecha, CampoTelefono, Formulario, Modal, Selector, ZonaArchivos } from "@/components/formulario";
import { Accion, Rejilla, Tabla } from "@/components/ui";
import { api, fecha, fechaHora, hoy, subir, useDatos } from "@/lib/api";
import { ESTADO_CITA } from "@/lib/citas";
import { esquemas } from "@/lib/esquemas";
import type { Adjunto, CitaVista, Contacto, Medicacion, Vacuna } from "@/lib/tipos";

type Props = { pacienteId: number };
const PREGUNTA = "¿Eliminar este registro?";

export function Vacunas({ pacienteId }: Props) {
  const { datos, recargar, cargando } = useDatos<Vacuna[]>(`/vacunas?pacienteId=${pacienteId}`);
  const { filtradas, barra, activos } = useFiltros(datos, { buscar: "Buscar vacuna o lote", texto: (v) => `${v.vacuna} ${v.dosis ?? ""} ${v.lote ?? ""}` });
  const { ejecutar: eliminar, enCurso } = useAccionConfirmada(recargar);
  const [nuevo, setNuevo] = useState(false);
  const cerrar = () => setNuevo(false);
  return (
    <Stack spacing={3}>
      <Box>
        <BotonNuevo onClick={() => setNuevo(true)}>Registrar vacuna</BotonNuevo>
      </Box>
      <Modal abierto={nuevo} titulo="Registrar vacuna" cerrar={cerrar}>
        <Formulario
          esquema={esquemas.vacuna}
          valores={{ vacuna: "", dosis: "", fecha: hoy(), lote: "", proximaDosis: "" }}
          etiqueta="Registrar vacuna"
          exito="Vacuna registrada"
          alCancelar={cerrar}
          accion={(v) => api("/vacunas", { json: { ...v, pacienteId } }).then(recargar).then(cerrar)}
        >
          <Rejilla>
            <CampoCatalogo etiqueta="Vacuna" name="vacuna" tipo="VACUNA" required />
            <Campo etiqueta="Dosis" name="dosis" placeholder="1.ª, refuerzo…" />
            <CampoFecha etiqueta="Fecha" name="fecha" required sinFuturo />
            <Campo etiqueta="Lote" name="lote" />
            <CampoFecha etiqueta="Próxima dosis" name="proximaDosis" />
          </Rejilla>
        </Formulario>
      </Modal>
      {barra}
      <Tabla cargando={cargando && "Cargando vacunas…"} cabeceras={["Vacuna", "Dosis", "Fecha", "Lote", "Próxima dosis", "Acciones"]} vacio={datos && filtradas.length === 0 && (activos ? "Nada coincide con los filtros." : "Sin vacunas registradas.")}>
        {filtradas.map((v) => (
          <TableRow key={v.id} hover>
            <TableCell sx={{ fontWeight: 600 }}>{v.vacuna}</TableCell>
            <TableCell>{v.dosis ?? "—"}</TableCell>
            <TableCell>{fecha(v.fecha)}</TableCell>
            <TableCell>{v.lote ?? "—"}</TableCell>
            <TableCell>{v.proximaDosis ? fecha(v.proximaDosis) : "—"}</TableCell>
            <AccionesFila eliminando={enCurso === `/vacunas/${v.id}`} alEliminar={() => eliminar(`/vacunas/${v.id}`, PREGUNTA)} />
          </TableRow>
        ))}
      </Tabla>
    </Stack>
  );
}

export function MedicacionPaciente({ pacienteId }: Props) {
  const { datos, recargar, cargando } = useDatos<Medicacion[]>(`/medicacion?pacienteId=${pacienteId}`);
  const { filtradas, barra, activos } = useFiltros(datos, { buscar: "Buscar medicamento", texto: (m) => `${m.medicamento} ${m.dosis ?? ""}`,
    filtros: [
      {
        clave: "vigencia",
        etiqueta: "Vigencia",
        opciones: [{ valor: "actual", texto: "En curso" }, { valor: "terminada", texto: "Terminada" }],
        coincide: (m, v) => (!m.hasta || m.hasta >= hoy()) === (v === "actual"),
      },
    ] });
  const { ejecutar: eliminar, enCurso } = useAccionConfirmada(recargar);
  const [nuevo, setNuevo] = useState(false);
  const cerrar = () => setNuevo(false);
  return (
    <Stack spacing={3}>
      <Box>
        <BotonNuevo onClick={() => setNuevo(true)}>Registrar medicación</BotonNuevo>
      </Box>
      <Modal abierto={nuevo} titulo="Registrar medicación" cerrar={cerrar}>
        <Formulario
          esquema={esquemas.medicacion}
          valores={{ medicamento: "", dosis: "", frecuencia: "", desde: "", hasta: "" }}
          etiqueta="Registrar medicación"
          exito="Medicación registrada"
          alCancelar={cerrar}
          accion={(v) => api("/medicacion", { json: { ...v, pacienteId } }).then(recargar).then(cerrar)}
        >
          <CampoCatalogo etiqueta="Medicamento" name="medicamento" tipo="MEDICAMENTO" required />
          <Rejilla>
            <Campo etiqueta="Dosis" name="dosis" />
            <Campo etiqueta="Frecuencia" name="frecuencia" />
            <CampoFecha etiqueta="Desde" name="desde" />
            <CampoFecha etiqueta="Hasta" name="hasta" />
          </Rejilla>
        </Formulario>
      </Modal>
      {barra}
      <Tabla cargando={cargando && "Cargando medicación…"} cabeceras={["Medicamento", "Dosis", "Frecuencia", "Periodo", "Acciones"]} vacio={datos && filtradas.length === 0 && (activos ? "Nada coincide con los filtros." : "Sin medicación registrada.")}>
        {filtradas.map((m) => (
          <TableRow key={m.id} hover>
            <TableCell sx={{ fontWeight: 600 }}>{m.medicamento}</TableCell>
            <TableCell>{m.dosis ?? "—"}</TableCell>
            <TableCell>{m.frecuencia ?? "—"}</TableCell>
            <TableCell>
              {m.desde ? fecha(m.desde) : "—"} {m.hasta ? `– ${fecha(m.hasta)}` : m.desde && "– actual"}
            </TableCell>
            <AccionesFila eliminando={enCurso === `/medicacion/${m.id}`} alEliminar={() => eliminar(`/medicacion/${m.id}`, PREGUNTA)} />
          </TableRow>
        ))}
      </Tabla>
    </Stack>
  );
}

export function Adjuntos({ pacienteId }: Props) {
  const { datos, recargar, cargando } = useDatos<Adjunto[]>(`/adjuntos?pacienteId=${pacienteId}`);
  const { ejecutar: eliminar, enCurso } = useAccionConfirmada(recargar);
  const [viendo, setViendo] = useState<Adjunto>();
  const [clasificando, setClasificando] = useState<Adjunto>();
  // Kind applied to the files uploaded next.
  const [tipo, setTipo] = useState("");
  const tipos = [...new Set((datos ?? []).map((a) => a.tipo).filter((t): t is string => !!t))].sort();
  const { filtradas, barra, activos } = useFiltros(datos, {
    buscar: "Buscar archivo",
    texto: (a) => `${a.nombre} ${a.tipo ?? ""}`,
    filtros: [
      {
        clave: "tipo",
        etiqueta: "Tipo",
        opciones: [...tipos.map((t) => ({ valor: t, texto: t })), { valor: "-", texto: "Sin clasificar" }],
        coincide: (a, v) => (v === "-" ? !a.tipo : a.tipo === v),
      },
    ],
  });
  return (
    <Stack spacing={3}>
      <Box sx={{ maxWidth: 420 }}>
        <SelectorCatalogo etiqueta="Tipo de los archivos que vas a subir" tipo="TIPO_ADJUNTO" valor={tipo} alCambiar={setTipo} />
      </Box>
      <ZonaArchivos
        etiqueta="Arrastra archivos aquí o haz clic para elegirlos (PDF, PNG, JPEG o WebP; máx. 10 MB cada uno)"
        tipos={["application/pdf", "image/png", "image/jpeg", "image/webp"]}
        maximo={10 * 1024 * 1024}
        accion={(a, alProgresar) => subir("/adjuntos", a, { pacienteId: String(pacienteId), ...(tipo.trim() && { tipo: tipo.trim() }) }, alProgresar).then(recargar)}
      />
      {viendo && <VisorArchivo url={`/api/adjuntos/${viendo.id}`} nombre={viendo.nombre} tipo={viendo.contentType} cerrar={() => setViendo(undefined)} />}
      <Modal abierto={!!clasificando} titulo={`Clasificar «${clasificando?.nombre ?? ""}»`} cerrar={() => setClasificando(undefined)}>
        {clasificando && (
          <Formulario
            esquema={esquemas.adjuntoTipo}
            valores={{ tipo: clasificando.tipo ?? "" }}
            exito="Adjunto clasificado"
            alCancelar={() => setClasificando(undefined)}
            accion={(v) => api(`/adjuntos/${clasificando.id}`, { method: "PUT", json: v }).then(recargar).then(() => setClasificando(undefined))}
          >
            <CampoCatalogo etiqueta="Tipo de adjunto" name="tipo" tipo="TIPO_ADJUNTO" />
          </Formulario>
        )}
      </Modal>
      {barra}
      <Tabla
        cargando={cargando && "Cargando adjuntos…"}
        cabeceras={["Archivo", "Tipo", "Tamaño", "Subido", "Acciones"]}
        vacio={datos && filtradas.length === 0 && (activos ? "Nada coincide con los filtros." : "Sin adjuntos.")}
      >
        {filtradas.map((a) => (
          <TableRow key={a.id} hover>
            <TableCell sx={{ fontWeight: 600 }}>{a.nombre}</TableCell>
            <TableCell>{a.tipo ? <Chip size="small" variant="outlined" label={a.tipo} /> : "Sin clasificar"}</TableCell>
            <TableCell>{Math.max(1, Math.round(a.tamano / 1024))} KB</TableCell>
            <TableCell>{fechaHora(a.creado)}</TableCell>
            <AccionesFila
              alEditar={() => setClasificando(a)}
              eliminando={enCurso === `/adjuntos/${a.id}`}
              alEliminar={() => eliminar(`/adjuntos/${a.id}`, `¿Eliminar «${a.nombre}»?`)}
            >
              <Accion titulo="Ver" onClick={() => setViendo(a)}>
                <VisibilityIcon fontSize="small" />
              </Accion>
              <Accion titulo="Descargar" href={`/api/adjuntos/${a.id}`} externo>
                <DownloadIcon fontSize="small" />
              </Accion>
            </AccionesFila>
          </TableRow>
        ))}
      </Tabla>
    </Stack>
  );
}

export function CitasPaciente({ pacienteId }: Props) {
  const { datos, cargando } = useDatos<CitaVista[]>(`/citas?pacienteId=${pacienteId}`);
  return (
    <Tabla
      cargando={cargando && "Cargando citas…"}
      cabeceras={["Fecha", "Médico", "Consultorio", "Motivo", "Asistencia", "Resumen", "Acciones"]}
      vacio={datos?.length === 0 && "Sin citas. Se programan desde la Agenda."}
    >
      {datos?.map(({ cita, medico, consultorio }) => (
        <TableRow key={cita.id} hover>
          <TableCell>{fechaHora(cita.inicio)}</TableCell>
          <TableCell>{medico}</TableCell>
          <TableCell>{consultorio}</TableCell>
          <TableCell>{cita.motivo ?? "—"}</TableCell>
          <TableCell>
            <Chip label={ESTADO_CITA[cita.estado].texto} color={ESTADO_CITA[cita.estado].color} size="small" variant="outlined" />
          </TableCell>
          <TableCell sx={{ whiteSpace: "pre-wrap" }}>{cita.resumen ?? "—"}</TableCell>
          <AccionesFila>
            <Accion titulo="Ver en la agenda" href={`/agenda?vista=dia&dia=${dayjs(cita.inicio).format("YYYY-MM-DD")}`}>
              <EventIcon fontSize="small" />
            </Accion>
          </AccionesFila>
        </TableRow>
      ))}
    </Tabla>
  );
}

const PARENTESCOS = ["Madre", "Padre", "Cónyuge", "Hijo/a", "Hermano/a", "Abuelo/a", "Tío/a", "Amigo/a", "Otro"];

export function Contactos({ pacienteId }: Props) {
  const { datos, recargar, cargando } = useDatos<Contacto[]>(`/contactos?pacienteId=${pacienteId}`);
  const { ejecutar: eliminar, enCurso } = useAccionConfirmada(recargar);
  const { nuevo, editado, abrirNuevo, editar, cerrar } = useModal<Contacto>();
  const campos = (
    <>
      <Campo etiqueta="Nombre" name="nombre" required />
      <Rejilla>
        <Selector etiqueta="Parentesco" name="parentesco">
          <option value="">Sin especificar</option>
          {PARENTESCOS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Selector>
        <CampoTelefono etiqueta="Teléfono" name="telefono" />
      </Rejilla>
      <Area etiqueta="Notas" name="notas" helperText="Por ejemplo: llamar solo por la tarde, vive con el paciente." />
    </>
  );
  return (
    <Stack spacing={3}>
      <Box>
        <BotonNuevo onClick={abrirNuevo}>Nuevo contacto</BotonNuevo>
      </Box>
      <Modal abierto={nuevo} titulo="Nuevo contacto de emergencia" cerrar={cerrar}>
        <Formulario
          esquema={esquemas.contacto}
          valores={{ nombre: "", parentesco: "", telefono: "", notas: "" }}
          etiqueta="Añadir contacto"
          exito="Contacto añadido"
          alCancelar={cerrar}
          accion={(v) => api("/contactos", { json: { ...v, pacienteId } }).then(recargar).then(cerrar)}
        >
          {campos}
        </Formulario>
      </Modal>
      <Modal abierto={!!editado} titulo="Editar contacto de emergencia" cerrar={cerrar}>
        {editado && (
          <Formulario
            esquema={esquemas.contacto}
            valores={{ nombre: editado.nombre, parentesco: editado.parentesco ?? "", telefono: editado.telefono ?? "", notas: editado.notas ?? "" }}
            exito="Contacto guardado"
            alCancelar={cerrar}
            accion={(v) => api(`/contactos/${editado.id}`, { method: "PUT", json: { ...v, pacienteId } }).then(recargar).then(cerrar)}
          >
            {campos}
          </Formulario>
        )}
      </Modal>
      <Tabla
        cargando={cargando && "Cargando contactos…"}
        cabeceras={["Nombre", "Parentesco", "Teléfono", "Notas", "Acciones"]}
        vacio={datos?.length === 0 && "Sin contactos de emergencia. Añade al menos uno con «Nuevo contacto»."}
      >
        {datos?.map((c) => (
          <TableRow key={c.id} hover>
            <TableCell sx={{ fontWeight: 600 }}>{c.nombre}</TableCell>
            <TableCell>{c.parentesco ?? "—"}</TableCell>
            <TableCell>{c.telefono ? <MuiLink href={`tel:${c.telefono.replace(/\s/g, "")}`}>{c.telefono}</MuiLink> : "—"}</TableCell>
            <TableCell sx={{ whiteSpace: "pre-wrap" }}>{c.notas ?? "—"}</TableCell>
            <AccionesFila
              alEditar={() => editar(c)}
              eliminando={enCurso === `/contactos/${c.id}`}
              alEliminar={() => eliminar(`/contactos/${c.id}`, `¿Eliminar a ${c.nombre} de los contactos de emergencia?`)}
            />
          </TableRow>
        ))}
      </Tabla>
    </Stack>
  );
}
