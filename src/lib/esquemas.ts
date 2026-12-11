import dayjs from "dayjs";
import { z } from "zod";

// Form values are strings as typed; each schema validates them and outputs what the API expects
// (empty optional fields become null, numeric fields become numbers).
const texto = z.string().trim();
const requerido = texto.min(1, "Obligatorio");
const opcional = texto.transform((v) => v || null);
const correo = requerido.pipe(z.email("Correo no válido"));
const correoOpcional = texto
  .refine((v) => v === "" || z.email().safeParse(v).success, "Correo no válido")
  .transform((v) => v || null);
const passwordOpcional = z
  .string()
  .refine((v) => v === "" || v.length >= 8, "Mínimo 8 caracteres")
  .transform((v) => v || null);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color no válido");
const colores = { color, colorSecundario: color, colorOscuro: color, colorSecundarioOscuro: color };
const enlaceOpcional = texto
  .refine((v) => v === "" || /^https:\/\/\S+$/.test(v), "Debe empezar por https://")
  .transform((v) => v || null);
const whatsappOpcional = texto
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .refine((v) => v === "" || /^\+?\d{8,15}$/.test(v), "Número con código de país, por ejemplo +50370001234")
  .transform((v) => v || null);
const id = z.string().min(1, "Elige una opción").transform(Number);
const uuid = z.string().min(1, "Elige una opción");
const numero = (max: number) =>
  texto
    .refine((v) => v === "" || (Number(v) > 0 && Number(v) <= max), `Debe ser mayor que 0 y hasta ${max}`)
    .transform((v) => (v === "" ? null : Number(v)));
const noFutura = (v: string) => v === "" || !dayjs(v).isAfter(dayjs(), "day");
const fechaPasada = texto.refine(noFutura, "No puede ser una fecha futura");
const rol = z.enum(["ADMIN", "MEDICO", "RECEPCION"]);

export const esquemas = {
  login: z.object({ email: correo, password: z.string().min(1, "Obligatorio") }),
  paciente: z.object({
    nombres: requerido,
    apellidos: requerido,
    documento: opcional,
    fechaNacimiento: fechaPasada.transform((v) => v || null),
    sexo: opcional,
    tipoSangre: opcional,
    telefono: opcional,
    email: correoOpcional,
    direccion: opcional,
    alergias: opcional,
    antecedentes: opcional,
  }),
  franquiciaNueva: z.object({
    nombre: requerido,
    ...colores,
    adminEmail: correo,
    adminNombre: opcional,
    adminPassword: passwordOpcional,
    planId: id,
    vence: requerido,
  }),
  franquiciaEditada: z.object({
    nombre: requerido,
    ...colores,
    activo: z.boolean(),
    adminEmail: correoOpcional,
    adminNombre: opcional,
    adminPassword: passwordOpcional,
    planId: id,
    vence: requerido,
  }),
  plan: z.object({
    nombre: requerido,
    precioUsd: texto.refine((v) => v !== "" && Number(v) >= 0, "Obligatorio").transform(Number),
    // Empty = unlimited.
    maxPacientes: numero(10_000_000),
    maxUsuarios: numero(10_000_000),
    maxConsultorios: numero(10_000_000),
    maxMb: numero(10_000_000),
    exclusivo: z.boolean(),
  }),
  marca: z.object({ nombre: requerido, ...colores }),
  consultorio: z
    .object({
      nombre: requerido,
      direccion: opcional,
      telefono: opcional,
      mapsUrl: enlaceOpcional,
      wazeUrl: enlaceOpcional,
      whatsapp: whatsappOpcional,
      ...colores,
      heredarColor: z.boolean(),
      activo: z.boolean(),
    })
    .transform(({ heredarColor, ...c }) => ({
      ...c,
      color: heredarColor ? null : c.color,
      colorSecundario: heredarColor ? null : c.colorSecundario,
      colorOscuro: heredarColor ? null : c.colorOscuro,
      colorSecundarioOscuro: heredarColor ? null : c.colorSecundarioOscuro,
    })),
  miembroNuevo: z.object({ email: correo, nombre: opcional, rol, password: passwordOpcional, consultorioIds: z.array(z.number()) }),
  miembroEditado: z.object({ rol, activo: z.boolean(), consultorioIds: z.array(z.number()) }),
  cita: z.object({
    pacienteId: id,
    medicoId: uuid,
    fecha: requerido,
    hora: requerido,
    duracion: texto.refine((v) => Number(v) >= 5 && Number(v) <= 480, "Entre 5 y 480 minutos").transform(Number),
    motivo: opcional,
  }),
  catalogoNuevo: z.object({ tipo: z.enum(["VACUNA", "MEDICAMENTO", "ENFERMEDAD", "TIPO_SANGRE", "TIPO_ADJUNTO"]), nombre: requerido.max(200, "Máximo 200 caracteres") }),
  catalogoEditado: z.object({ nombre: requerido.max(200, "Máximo 200 caracteres") }),
  plantillaCorreo: z.object({ asunto: requerido.max(200, "Máximo 200 caracteres"), cuerpo: z.string().min(1, "Obligatorio").max(5000, "Máximo 5000 caracteres") }),
  correoDestino: z.object({ email: correo }),
  adjuntoTipo: z.object({ tipo: opcional }),
  contacto: z.object({ nombre: requerido, parentesco: opcional, telefono: requerido, notas: opcional }),
  citaResultado: z.object({
    estado: z.enum(["PROGRAMADA", "ATENDIDA", "NO_ASISTIO", "CANCELADA"]),
    resumen: texto.max(4000, "Máximo 4000 caracteres").transform((v) => v || null),
  }),
  consulta: z.object({
    motivo: requerido,
    pesoKg: numero(999.99),
    tallaCm: numero(300),
    temperaturaC: numero(50),
    presion: opcional,
    frecuenciaCardiaca: numero(400).refine((v) => v === null || Number.isInteger(v), "Debe ser un número entero"),
    diagnostico: opcional,
    notas: opcional,
  }),
  receta: z.object({
    indicaciones: opcional,
    items: z.array(z.object({ medicamento: requerido, dosis: opcional, frecuencia: opcional, duracion: opcional })).min(1),
  }),
  vacuna: z.object({
    vacuna: requerido,
    dosis: opcional,
    fecha: requerido.refine(noFutura, "No puede ser una fecha futura"),
    lote: opcional,
    proximaDosis: opcional,
  }),
  medicacion: z.object({ medicamento: requerido, dosis: opcional, frecuencia: opcional, desde: opcional, hasta: opcional }),
  perfil: z.object({ nombre: requerido, especialidad: opcional, numeroRegistro: opcional }),
  password: z.object({ actual: z.string(), nueva: z.string().min(8, "Mínimo 8 caracteres") }),
};
