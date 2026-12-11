-- MiPaciente en Supabase: esquema consolidado (V1..V12 del backend Spring, ya con borrado lógico).
-- Cambios respecto al original: `usuario` pasa a `profiles` (id uuid = auth.users.id) y los ids de
-- usuario son uuid; el resto mantiene ids bigint para no tocar el frontend.
create extension if not exists btree_gist with schema extensions;

create table public.plan (
    id               bigint generated always as identity primary key,
    nombre           text           not null unique,
    precio_usd       numeric(10, 2) not null default 0,
    max_pacientes    int,
    max_usuarios     int,
    max_consultorios int,
    max_mb           int,
    exclusivo        boolean        not null default false
);

create table public.franquicia (
    id                      bigint generated always as identity primary key,
    nombre                  text    not null,
    logo_key                text,
    activo                  boolean not null default true,
    color                   text check (color ~ '^#[0-9a-f]{6}$'),
    color_secundario        text check (color_secundario ~ '^#[0-9a-f]{6}$'),
    color_oscuro            text check (color_oscuro ~ '^#[0-9a-f]{6}$'),
    color_secundario_oscuro text check (color_secundario_oscuro ~ '^#[0-9a-f]{6}$'),
    plan_id                 bigint  not null references public.plan,
    vence                   date    not null,
    eliminado               timestamptz
);

create table public.consultorio (
    id                      bigint generated always as identity primary key,
    franquicia_id           bigint  not null references public.franquicia,
    nombre                  text    not null,
    direccion               text,
    telefono                text,
    logo_key                text,
    activo                  boolean not null default true,
    color                   text check (color ~ '^#[0-9a-f]{6}$'),
    color_secundario        text check (color_secundario ~ '^#[0-9a-f]{6}$'),
    color_oscuro            text check (color_oscuro ~ '^#[0-9a-f]{6}$'),
    color_secundario_oscuro text check (color_secundario_oscuro ~ '^#[0-9a-f]{6}$'),
    maps_url                text check (maps_url ~ '^https://'),
    waze_url                text check (waze_url ~ '^https://'),
    whatsapp                text check (whatsapp ~ '^\+?[0-9]{8,15}$'),
    eliminado               timestamptz
);
create index on public.consultorio (franquicia_id);

-- Reemplaza a `usuario`: la contraseña y el login con Google los maneja Supabase Auth.
create table public.profiles (
    id              uuid primary key references auth.users on delete cascade,
    email           text    not null unique check (email = lower(email)),
    nombre          text    not null,
    especialidad    text,
    numero_registro text,
    firma_key       text,
    sello_key       text,
    super_admin     boolean not null default false,
    activo          boolean not null default true
);

create table public.membresia (
    usuario_id    uuid    not null references public.profiles on delete cascade,
    franquicia_id bigint  not null references public.franquicia,
    rol           text    not null check (rol in ('ADMIN', 'MEDICO', 'RECEPCION')),
    activo        boolean not null default true,
    firma_key     text,
    sello_key     text,
    eliminado     timestamptz,
    primary key (usuario_id, franquicia_id)
);
create index on public.membresia (franquicia_id);

create table public.usuario_consultorio (
    usuario_id     uuid   not null references public.profiles on delete cascade,
    consultorio_id bigint not null references public.consultorio,
    eliminado      timestamptz,
    primary key (usuario_id, consultorio_id)
);

create table public.paciente (
    id               bigint generated always as identity primary key,
    franquicia_id    bigint not null references public.franquicia,
    nombres          text   not null,
    apellidos        text   not null,
    fecha_nacimiento date,
    sexo             text check (sexo in ('F', 'M')),
    documento        text,
    telefono         text,
    email            text,
    direccion        text,
    tipo_sangre      text,
    alergias         text,
    antecedentes     text,
    foto_key         text,
    creado           timestamptz not null default now(),
    eliminado        timestamptz
);
create index on public.paciente (franquicia_id, apellidos, nombres);
create unique index paciente_franquicia_id_documento_key on public.paciente (franquicia_id, documento) where eliminado is null;

create table public.contacto_emergencia (
    id            bigint generated always as identity primary key,
    franquicia_id bigint not null references public.franquicia,
    paciente_id   bigint not null references public.paciente,
    nombre        text   not null,
    parentesco    text,
    telefono      text,
    notas         text,
    eliminado     timestamptz
);
create index on public.contacto_emergencia (franquicia_id, paciente_id);

create table public.cita (
    id             bigint generated always as identity primary key,
    franquicia_id  bigint      not null references public.franquicia,
    consultorio_id bigint      not null references public.consultorio,
    paciente_id    bigint      not null references public.paciente,
    medico_id      uuid        not null references public.profiles,
    inicio         timestamptz not null,
    fin            timestamptz not null check (fin > inicio),
    estado         text        not null default 'PROGRAMADA' check (estado in ('PROGRAMADA', 'ATENDIDA', 'NO_ASISTIO', 'CANCELADA')),
    motivo         text,
    resumen        text,
    correo_enviado timestamptz,
    -- un médico no puede tener dos citas activas que se traslapen (409 en el original)
    constraint cita_traslape exclude using gist (medico_id with =, tstzrange(inicio, fin) with &&) where (estado <> 'CANCELADA')
);
create index on public.cita (franquicia_id, consultorio_id, inicio);
create index on public.cita (paciente_id);

create table public.consulta (
    id                  bigint generated always as identity primary key,
    franquicia_id       bigint      not null references public.franquicia,
    consultorio_id      bigint      not null references public.consultorio,
    paciente_id         bigint      not null references public.paciente,
    medico_id           uuid        not null references public.profiles,
    cita_id             bigint references public.cita,
    fecha               timestamptz not null default now(),
    motivo              text        not null,
    peso_kg             numeric(5, 2),
    talla_cm            numeric(5, 1),
    temperatura_c       numeric(4, 1),
    presion             text,
    frecuencia_cardiaca int,
    diagnostico         text,
    notas               text
);
create index on public.consulta (franquicia_id, paciente_id, fecha desc);

create table public.receta (
    id            bigint generated always as identity primary key,
    franquicia_id bigint      not null references public.franquicia,
    consulta_id   bigint      not null references public.consulta,
    fecha         timestamptz not null default now(),
    indicaciones  text,
    estado        text        not null default 'EMITIDA' check (estado in ('EMITIDA', 'ANULADA')),
    pdf_key       text,
    token_publico text unique,
    token_expira  timestamptz
);
create index on public.receta (franquicia_id, consulta_id);

create table public.receta_item (
    id          bigint generated always as identity primary key,
    receta_id   bigint not null references public.receta,
    medicamento text   not null,
    dosis       text,
    frecuencia  text,
    duracion    text
);
create index on public.receta_item (receta_id);

create table public.vacuna_aplicada (
    id             bigint generated always as identity primary key,
    franquicia_id  bigint not null references public.franquicia,
    paciente_id    bigint not null references public.paciente,
    consultorio_id bigint references public.consultorio,
    vacuna         text   not null,
    dosis          text,
    fecha          date   not null,
    lote           text,
    proxima_dosis  date,
    aplicada_por   uuid references public.profiles,
    eliminado      timestamptz
);
create index on public.vacuna_aplicada (franquicia_id, paciente_id);

create table public.medicacion (
    id            bigint generated always as identity primary key,
    franquicia_id bigint not null references public.franquicia,
    paciente_id   bigint not null references public.paciente,
    medicamento   text   not null,
    dosis         text,
    frecuencia    text,
    desde         date,
    hasta         date,
    notas         text,
    eliminado     timestamptz
);
create index on public.medicacion (franquicia_id, paciente_id);

create table public.adjunto (
    id            bigint generated always as identity primary key,
    franquicia_id bigint      not null references public.franquicia,
    paciente_id   bigint      not null references public.paciente,
    consulta_id   bigint references public.consulta,
    nombre        text        not null,
    content_type  text        not null,
    tamano        bigint      not null,
    key           text        not null,
    tipo          text,
    subido_por    uuid        not null references public.profiles,
    creado        timestamptz not null default now(),
    eliminado     timestamptz
);
create index on public.adjunto (franquicia_id, paciente_id);

create table public.catalogo (
    id            bigint generated always as identity primary key,
    franquicia_id bigint not null references public.franquicia,
    tipo          text   not null check (tipo in ('VACUNA', 'MEDICAMENTO', 'ENFERMEDAD', 'TIPO_SANGRE', 'TIPO_ADJUNTO')),
    nombre        text   not null check (nombre = btrim(nombre) and nombre <> ''),
    eliminado     timestamptz
);
create unique index catalogo_unico on public.catalogo (franquicia_id, tipo, lower(nombre)) where eliminado is null;

create table public.catalogo_base (
    tipo   text not null check (tipo in ('VACUNA', 'MEDICAMENTO', 'ENFERMEDAD', 'TIPO_SANGRE', 'TIPO_ADJUNTO')),
    nombre text not null,
    primary key (tipo, nombre)
);

create table public.plantilla_correo (
    franquicia_id bigint not null references public.franquicia,
    tipo          text   not null check (tipo in ('CITA', 'RECETA')),
    asunto        text   not null,
    cuerpo        text   not null,
    primary key (franquicia_id, tipo)
);

create table public.bitacora (
    id             bigint generated always as identity primary key,
    fecha          timestamptz not null default now(),
    usuario_id     uuid references public.profiles,
    franquicia_id  bigint references public.franquicia,
    consultorio_id bigint references public.consultorio,
    accion         text        not null,
    entidad        text,
    entidad_id     bigint,
    detalle        text,
    estado_http    int,
    ip             text
);
create index on public.bitacora (franquicia_id, fecha desc);
create index on public.bitacora (entidad, entidad_id);

create table public.correo_enviado (
    id             bigint generated always as identity primary key,
    fecha          timestamptz not null default now(),
    franquicia_id  bigint      not null references public.franquicia,
    consultorio_id bigint references public.consultorio,
    usuario_id     uuid references public.profiles,
    tipo           text        not null,
    para           text        not null,
    asunto         text        not null,
    cuerpo         text        not null,
    adjunto        text,
    estado         text        not null check (estado in ('ENVIADO', 'FALLIDO')),
    error          text,
    cita_id        bigint references public.cita,
    receta_id      bigint references public.receta
);
create index on public.correo_enviado (franquicia_id, fecha desc);

-- bitacora y correo_enviado son de solo inserción
create function public.solo_insercion() returns trigger language plpgsql as
$$ begin raise exception 'tabla de solo insercion'; end $$;
create trigger bitacora_sin_cambios before update or delete on public.bitacora
    for each row execute function public.solo_insercion();
create trigger bitacora_sin_truncate before truncate on public.bitacora
    for each statement execute function public.solo_insercion();
create trigger correo_enviado_sin_cambios before update or delete on public.correo_enviado
    for each row execute function public.solo_insercion();
create trigger correo_enviado_sin_truncate before truncate on public.correo_enviado
    for each statement execute function public.solo_insercion();

-- ---- datos semilla ----
insert into public.plan (nombre, precio_usd, max_pacientes, max_usuarios, max_consultorios, max_mb) values
    ('Prueba', 0, 200, 3, 1, 200),
    ('Básico', 19, 500, 2, 1, 1024),
    ('Profesional', 39, 3000, 6, 3, 5120),
    ('Clínica', 79, null, 20, 10, 20480);

insert into public.catalogo_base (tipo, nombre) values
    ('VACUNA', 'BCG'),
    ('VACUNA', 'Hepatitis B'),
    ('VACUNA', 'Hepatitis A'),
    ('VACUNA', 'Pentavalente'),
    ('VACUNA', 'Hexavalente'),
    ('VACUNA', 'Polio inactivada (IPV)'),
    ('VACUNA', 'Polio oral (OPV)'),
    ('VACUNA', 'Rotavirus'),
    ('VACUNA', 'Neumococo conjugada'),
    ('VACUNA', 'Neumococo polisacárida'),
    ('VACUNA', 'SPR (sarampión, paperas y rubéola)'),
    ('VACUNA', 'Varicela'),
    ('VACUNA', 'DPT'),
    ('VACUNA', 'Td (tétanos y difteria)'),
    ('VACUNA', 'Tdap'),
    ('VACUNA', 'Influenza'),
    ('VACUNA', 'VPH'),
    ('VACUNA', 'COVID-19'),
    ('VACUNA', 'Fiebre amarilla'),
    ('VACUNA', 'Antirrábica'),
    ('MEDICAMENTO', 'Paracetamol'),
    ('MEDICAMENTO', 'Ibuprofeno'),
    ('MEDICAMENTO', 'Diclofenaco'),
    ('MEDICAMENTO', 'Naproxeno'),
    ('MEDICAMENTO', 'Amoxicilina'),
    ('MEDICAMENTO', 'Amoxicilina con ácido clavulánico'),
    ('MEDICAMENTO', 'Azitromicina'),
    ('MEDICAMENTO', 'Ciprofloxacina'),
    ('MEDICAMENTO', 'Cefalexina'),
    ('MEDICAMENTO', 'Metronidazol'),
    ('MEDICAMENTO', 'Loratadina'),
    ('MEDICAMENTO', 'Cetirizina'),
    ('MEDICAMENTO', 'Salbutamol'),
    ('MEDICAMENTO', 'Prednisona'),
    ('MEDICAMENTO', 'Omeprazol'),
    ('MEDICAMENTO', 'Metformina'),
    ('MEDICAMENTO', 'Glibenclamida'),
    ('MEDICAMENTO', 'Insulina NPH'),
    ('MEDICAMENTO', 'Enalapril'),
    ('MEDICAMENTO', 'Losartán'),
    ('MEDICAMENTO', 'Amlodipino'),
    ('MEDICAMENTO', 'Hidroclorotiazida'),
    ('MEDICAMENTO', 'Atorvastatina'),
    ('MEDICAMENTO', 'Ácido acetilsalicílico'),
    ('MEDICAMENTO', 'Levotiroxina'),
    ('MEDICAMENTO', 'Sales de rehidratación oral'),
    ('MEDICAMENTO', 'Albendazol'),
    ('MEDICAMENTO', 'Ácido fólico'),
    ('MEDICAMENTO', 'Sulfato ferroso'),
    ('ENFERMEDAD', 'Hipertensión arterial'),
    ('ENFERMEDAD', 'Diabetes mellitus tipo 1'),
    ('ENFERMEDAD', 'Diabetes mellitus tipo 2'),
    ('ENFERMEDAD', 'Asma'),
    ('ENFERMEDAD', 'Rinitis alérgica'),
    ('ENFERMEDAD', 'Infección respiratoria aguda'),
    ('ENFERMEDAD', 'Faringoamigdalitis'),
    ('ENFERMEDAD', 'Bronquitis aguda'),
    ('ENFERMEDAD', 'Neumonía'),
    ('ENFERMEDAD', 'Gastroenteritis aguda'),
    ('ENFERMEDAD', 'Gastritis'),
    ('ENFERMEDAD', 'Infección de vías urinarias'),
    ('ENFERMEDAD', 'Dermatitis'),
    ('ENFERMEDAD', 'Conjuntivitis'),
    ('ENFERMEDAD', 'Otitis media'),
    ('ENFERMEDAD', 'Migraña'),
    ('ENFERMEDAD', 'Lumbalgia'),
    ('ENFERMEDAD', 'Anemia'),
    ('ENFERMEDAD', 'Dislipidemia'),
    ('ENFERMEDAD', 'Hipotiroidismo'),
    ('ENFERMEDAD', 'Obesidad'),
    ('ENFERMEDAD', 'Dengue'),
    ('ENFERMEDAD', 'Parasitosis intestinal'),
    ('ENFERMEDAD', 'Ansiedad'),
    ('ENFERMEDAD', 'Depresión');

insert into public.catalogo_base (tipo, nombre) values
    ('TIPO_SANGRE', 'O+'), ('TIPO_SANGRE', 'O-'), ('TIPO_SANGRE', 'A+'), ('TIPO_SANGRE', 'A-'),
    ('TIPO_SANGRE', 'B+'), ('TIPO_SANGRE', 'B-'), ('TIPO_SANGRE', 'AB+'), ('TIPO_SANGRE', 'AB-');

insert into public.catalogo_base (tipo, nombre) values
    ('TIPO_ADJUNTO', 'Laboratorio'), ('TIPO_ADJUNTO', 'Radiografía'), ('TIPO_ADJUNTO', 'Ultrasonido'),
    ('TIPO_ADJUNTO', 'Tomografía o resonancia'), ('TIPO_ADJUNTO', 'Electrocardiograma'),
    ('TIPO_ADJUNTO', 'Receta externa'), ('TIPO_ADJUNTO', 'Referencia médica'),
    ('TIPO_ADJUNTO', 'Consentimiento informado'), ('TIPO_ADJUNTO', 'Documento de identidad'), ('TIPO_ADJUNTO', 'Otro');

