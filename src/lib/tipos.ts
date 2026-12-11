export type Colores = {
  color: string | null;
  colorSecundario: string | null;
  colorOscuro: string | null;
  colorSecundarioOscuro: string | null;
};
export type Opcion = {
  franquiciaId: number;
  franquicia: string;
  rol: Rol;
  consultorioId: number | null;
  consultorio: string | null;
};
export type Rol = "ADMIN" | "MEDICO" | "RECEPCION";
export type Me = {
  id: string;
  email: string;
  nombre: string;
  superAdmin: boolean;
  franquiciaId: number | null;
  consultorioId: number | null;
  rol: Rol | null;
  colores: Colores | null;
  opciones: Opcion[];
  // Days until `vence`; negative once expired. Null when no franquicia is active.
  plan: { nombre: string; vence: string; dias: number } | null;
};
export type Paciente = {
  id: number;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string | null;
  sexo: "F" | "M" | null;
  documento: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  tipoSangre: string | null;
  alergias: string | null;
  antecedentes: string | null;
  fotoKey: string | null;
};
export type Cita = {
  id: number;
  pacienteId: number;
  medicoId: string;
  inicio: string;
  fin: string;
  estado: "PROGRAMADA" | "ATENDIDA" | "NO_ASISTIO" | "CANCELADA";
  motivo: string | null;
  resumen: string | null;
  correoEnviado: string | null;
};
export type CitaVista = { cita: Cita; paciente: string; medico: string; consultorio: string };
export type Consulta = {
  id: number;
  medicoId: string;
  fecha: string;
  motivo: string;
  pesoKg: number | null;
  tallaCm: number | null;
  temperaturaC: number | null;
  presion: string | null;
  frecuenciaCardiaca: number | null;
  diagnostico: string | null;
  notas: string | null;
};
export type ConsultaVista = { consulta: Consulta; medico: string; consultorio: string };
export type RecetaItem = { medicamento: string; dosis: string | null; frecuencia: string | null; duracion: string | null };
export type Receta = {
  id: number;
  consultaId: number;
  fecha: string;
  indicaciones: string | null;
  estado: "EMITIDA" | "ANULADA";
  tokenPublico: string | null;
  tokenExpira: string | null;
  items: RecetaItem[];
};
export type Vacuna = {
  id: number;
  vacuna: string;
  dosis: string | null;
  fecha: string;
  lote: string | null;
  proximaDosis: string | null;
};
export type Medicacion = {
  id: number;
  medicamento: string;
  dosis: string | null;
  frecuencia: string | null;
  desde: string | null;
  hasta: string | null;
  notas: string | null;
};
export type Contacto = { id: number; nombre: string; parentesco: string | null; telefono: string | null; notas: string | null };
export type Adjunto = { id: number; nombre: string; tipo: string | null; contentType: string; tamano: number; creado: string };
export type Consultorio = Colores & {
  id: number;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  mapsUrl: string | null;
  wazeUrl: string | null;
  whatsapp: string | null;
  logoKey: string | null;
  activo: boolean;
};
export type Franquicia = Colores & {
  id: number;
  nombre: string;
  logoKey: string | null;
  activo: boolean;
  admins?: string;
  consultorios?: number;
  planId: number;
  plan: string;
  vence: string;
};
// A null limit means unlimited.
export type Plan = {
  id: number;
  nombre: string;
  precioUsd: number;
  maxPacientes: number | null;
  maxUsuarios: number | null;
  maxConsultorios: number | null;
  maxMb: number | null;
  exclusivo: boolean;
};
export type Miembro = {
  id: string;
  email: string;
  nombre: string;
  especialidad: string | null;
  rol: Rol;
  activo: boolean;
  tieneFirma: boolean;
  tieneSello: boolean;
  consultorioIds: number[];
};
export type Medico = { id: string; nombre: string; especialidad: string | null };
