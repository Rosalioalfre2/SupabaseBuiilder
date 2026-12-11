import { CampoCatalogo } from "@/components/catalogo";
import { Area, Campo, CampoFecha, CampoTelefono, Selector } from "@/components/formulario";
import { Rejilla } from "@/components/ui";
import type { Paciente } from "@/lib/tipos";

/** Form values for a new patient, or an existing one's. */
export const valoresPaciente = (p?: Paciente) => ({
  nombres: p?.nombres ?? "",
  apellidos: p?.apellidos ?? "",
  documento: p?.documento ?? "",
  fechaNacimiento: p?.fechaNacimiento ?? "",
  sexo: p?.sexo ?? "",
  tipoSangre: p?.tipoSangre ?? "",
  telefono: p?.telefono ?? "",
  email: p?.email ?? "",
  direccion: p?.direccion ?? "",
  alergias: p?.alergias ?? "",
  antecedentes: p?.antecedentes ?? "",
});

export function CamposPaciente() {
  return (
    <>
      <Rejilla columnas={2}>
        <Campo etiqueta="Nombres" name="nombres" required />
        <Campo etiqueta="Apellidos" name="apellidos" required />
        <Campo etiqueta="Documento" name="documento" />
        <CampoFecha etiqueta="Fecha de nacimiento" name="fechaNacimiento" sinFuturo />
        <Selector etiqueta="Sexo" name="sexo">
          <option value="">Sin especificar</option>
          <option value="F">Femenino</option>
          <option value="M">Masculino</option>
        </Selector>
        <CampoCatalogo etiqueta="Tipo de sangre" name="tipoSangre" tipo="TIPO_SANGRE" />
        <CampoTelefono etiqueta="Teléfono" name="telefono" />
        <Campo etiqueta="Correo" name="email" type="email" />
      </Rejilla>
      <Campo etiqueta="Dirección" name="direccion" />
      <Area etiqueta="Alergias" name="alergias" />
      <Area etiqueta="Antecedentes" name="antecedentes" />
    </>
  );
}
