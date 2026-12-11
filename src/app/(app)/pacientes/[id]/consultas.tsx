"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useRef, useState } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import { useReactToPrint } from "react-to-print";
import { CampoCatalogo } from "@/components/catalogo";
import { BotonNuevo } from "@/components/crud";
import { Area, Campo, CampoNumero, Formulario, Modal } from "@/components/formulario";
import { CampoTextoRico, TextoRico } from "@/components/texto-rico";
import { Cargando, Dato, Datos, Fallo, Rejilla, Seccion, Vacio } from "@/components/ui";
import { api, fechaHora, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";
import { useSesion } from "@/lib/tienda";
import type { ConsultaVista } from "@/lib/tipos";
import { Evolucion } from "./evolucion";

const CONSULTA_VACIA = { motivo: "", pesoKg: "", tallaCm: "", temperaturaC: "", presion: "", frecuenciaCardiaca: "", diagnostico: "", notas: "" };
const ITEM_VACIO = { medicamento: "", dosis: "", frecuencia: "", duracion: "" };

export function Consultas({ pacienteId }: { pacienteId: number }) {
  const { me } = useSesion();
  const { datos, error, recargar, cargando } = useDatos<ConsultaVista[]>(`/consultas?pacienteId=${pacienteId}`);
  const [nueva, setNueva] = useState(false);
  const [recetando, setRecetando] = useState<number>();
  const cerrar = () => setNueva(false);
  return (
    <Stack spacing={2}>
      <Box>
        <BotonNuevo onClick={() => setNueva(true)}>Nueva consulta</BotonNuevo>
      </Box>
      <Modal abierto={nueva} titulo="Nueva consulta" cerrar={cerrar}>
        <Formulario
          esquema={esquemas.consulta}
          valores={CONSULTA_VACIA}
          etiqueta="Guardar consulta"
          exito="Consulta guardada"
          alCancelar={cerrar}
          accion={async (v) => {
            await api("/consultas", { json: { ...v, pacienteId } });
            cerrar();
            recargar();
          }}
        >
          <Campo etiqueta="Motivo" name="motivo" required />
          <Rejilla columnas={3}>
            <CampoNumero etiqueta="Peso" name="pesoKg" decimales={2} sufijo="kg" />
            <CampoNumero etiqueta="Talla" name="tallaCm" decimales={1} sufijo="cm" />
            <CampoNumero etiqueta="Temperatura" name="temperaturaC" decimales={1} sufijo="°C" />
            <Campo etiqueta="Presión arterial" name="presion" placeholder="120/80" />
            <CampoNumero etiqueta="Frecuencia cardíaca" name="frecuenciaCardiaca" sufijo="lpm" />
          </Rejilla>
          <CampoCatalogo etiqueta="Diagnóstico" name="diagnostico" tipo="ENFERMEDAD" />
          <CampoTextoRico etiqueta="Notas" name="notas" />
        </Formulario>
      </Modal>
      <Fallo>{error}</Fallo>
      {cargando && <Cargando mensaje="Cargando consultas…" />}
      {datos && <Evolucion consultas={datos} />}
      {datos?.length === 0 && <Vacio>Sin consultas registradas. Empieza con «Nueva consulta».</Vacio>}
      {datos?.map(({ consulta: c, medico, consultorio }) => (
        <Seccion key={c.id} titulo={c.motivo} descripcion={`${fechaHora(c.fecha)} · ${medico} · ${consultorio}`}>
          <Datos>
            <Dato etiqueta="Peso">{c.pesoKg && `${c.pesoKg} kg`}</Dato>
            <Dato etiqueta="Talla">{c.tallaCm && `${c.tallaCm} cm`}</Dato>
            <Dato etiqueta="Temperatura">{c.temperaturaC && `${c.temperaturaC} °C`}</Dato>
            <Dato etiqueta="Presión arterial">{c.presion}</Dato>
            <Dato etiqueta="Frecuencia cardíaca">{c.frecuenciaCardiaca && `${c.frecuenciaCardiaca} lpm`}</Dato>
          </Datos>
          {c.diagnostico && (
            <Typography variant="body2">
              <strong>Diagnóstico:</strong> {c.diagnostico}
            </Typography>
          )}
          {c.notas && <TextoRico html={c.notas} />}
          {c.medicoId === me.id &&
            (recetando === c.id ? (
              <NuevaReceta consultaId={c.id} cerrar={() => setRecetando(undefined)} />
            ) : (
              <Box>
                <Button variant="outlined" size="small" onClick={() => setRecetando(c.id)}>
                  Emitir receta
                </Button>
              </Box>
            ))}
        </Seccion>
      ))}
    </Stack>
  );
}

function NuevaReceta({ consultaId, cerrar }: { consultaId: number; cerrar: () => void }) {
  const [emitida, setEmitida] = useState(false);
  if (emitida) {
    return (
      <Alert severity="success" action={<Button color="inherit" size="small" onClick={cerrar}>Cerrar</Button>}>
        Receta emitida. Está en la pestaña Recetas.
      </Alert>
    );
  }
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Formulario
        esquema={esquemas.receta}
        valores={{ indicaciones: "", items: [ITEM_VACIO] }}
        etiqueta="Emitir receta"
        alCancelar={cerrar}
        accion={async (v) => {
          await api("/recetas", { json: { consultaId, ...v } });
          setEmitida(true);
        }}
      >
        <Typography variant="caption" color="text.secondary">
          Una receta emitida no se puede editar; para corregirla se anula y se emite otra.
        </Typography>
        <Medicamentos />
        <Area etiqueta="Indicaciones" name="indicaciones" />
        <Borrador />
      </Formulario>
    </Paper>
  );
}

function Medicamentos() {
  const { fields, append, remove } = useFieldArray({ name: "items" });
  return (
    <>
      {fields.map((f, i) => (
        <Box key={f.id} component="fieldset" aria-label={`Medicamento ${i + 1}`} sx={{ border: 0, p: 0, m: 0 }}>
          <Rejilla columnas={4}>
            <CampoCatalogo etiqueta="Medicamento" name={`items.${i}.medicamento`} tipo="MEDICAMENTO" required />
            <Campo etiqueta="Dosis" name={`items.${i}.dosis`} />
            <Campo etiqueta="Frecuencia" name={`items.${i}.frecuencia`} />
            <Campo etiqueta="Duración" name={`items.${i}.duracion`} />
          </Rejilla>
        </Box>
      ))}
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
        <Button variant="outlined" size="small" onClick={() => append(ITEM_VACIO)}>
          Añadir medicamento
        </Button>
        {fields.length > 1 && (
          <Button variant="outlined" size="small" onClick={() => remove(fields.length - 1)}>
            Quitar último
          </Button>
        )}
      </Stack>
    </>
  );
}

/** What is about to be issued, as the patient will read it. Printable as a draft to check before issuing. */
function Borrador() {
  const { items, indicaciones } = useWatch() as { items: { medicamento: string; dosis: string; frecuencia: string; duracion: string }[]; indicaciones: string };
  const hoja = useRef<HTMLDivElement>(null);
  const imprimir = useReactToPrint({ contentRef: hoja, documentTitle: "Borrador de receta" });
  const [visible, setVisible] = useState(false);
  if (!visible) {
    return (
      <Box>
        <Button variant="outlined" size="small" onClick={() => setVisible(true)}>
          Vista previa
        </Button>
      </Box>
    );
  }
  return (
    <Paper variant="outlined" sx={{ p: 2, display: "grid", gap: 1.5 }}>
      <Box ref={hoja} sx={{ color: "text.primary", "@media print": { p: 4, color: "#000" } }}>
        <Typography variant="overline" color="text.secondary">
          Borrador, no válido como receta
        </Typography>
        <Typography variant="h6" component="p">
          Rp.
        </Typography>
        <Box component="ol" sx={{ pl: 2.5, my: 1 }}>
          {items.filter((i) => i.medicamento.trim()).map((i, n) => (
            <li key={n}>
              <strong>{i.medicamento}</strong> {[i.dosis, i.frecuencia, i.duracion].filter((x) => x?.trim()).join(" · ")}
            </li>
          ))}
        </Box>
        {indicaciones?.trim() && (
          <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
            {indicaciones}
          </Typography>
        )}
      </Box>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" size="small" onClick={() => imprimir()}>
          Imprimir borrador
        </Button>
        <Button size="small" color="inherit" onClick={() => setVisible(false)}>
          Ocultar
        </Button>
      </Stack>
    </Paper>
  );
}
