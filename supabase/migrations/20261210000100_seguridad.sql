-- Seguridad: reemplaza JWT propio, TenantId de Hibernate, @PreAuthorize, Suscripcion y Limites del backend Java.

-- ---- perfiles: se crean solos al registrarse en Supabase Auth ----
create function public.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    insert into public.profiles (id, email, nombre)
    values (new.id, lower(new.email), coalesce(nullif(new.raw_user_meta_data ->> 'nombre', ''),
            new.raw_user_meta_data ->> 'full_name', new.email));
    return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
    for each row execute function public.nuevo_usuario();

-- ---- helpers (security definer: evitan recursión de RLS) ----
create function public.es_super() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce((select super_admin and activo from public.profiles where id = (select auth.uid())), false) $$;

-- Rol efectivo en la franquicia. El super admin entra a cualquiera como ADMIN.
create function public.rol_en(f bigint) returns text
language sql stable security definer set search_path = '' as $$
    select case when public.es_super() then 'ADMIN' else (
        select m.rol from public.membresia m
        join public.franquicia fr on fr.id = m.franquicia_id and fr.activo and fr.eliminado is null
        where m.usuario_id = (select auth.uid()) and m.franquicia_id = f and m.activo and m.eliminado is null
          and exists (select 1 from public.profiles p where p.id = m.usuario_id and p.activo)
    ) end
$$;

create function public.es_miembro(f bigint) returns boolean
language sql stable security definer set search_path = '' as $$ select public.rol_en(f) is not null $$;

create function public.es_clinico(f bigint) returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce(public.rol_en(f) in ('ADMIN', 'MEDICO'), false) $$;

create function public.es_admin(f bigint) returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce(public.rol_en(f) = 'ADMIN', false) $$;

-- Pasada la fecha `vence` la franquicia queda de solo lectura (402 en el original).
create function public.vigente(f bigint) returns boolean
language sql stable security definer set search_path = '' as $$
    select public.es_super() or coalesce((select vence >= current_date from public.franquicia where id = f), false)
$$;

create function public.escribe(f bigint) returns boolean
language sql stable security definer set search_path = '' as $$ select public.es_miembro(f) and public.vigente(f) $$;

create function public.escribe_clinico(f bigint) returns boolean
language sql stable security definer set search_path = '' as $$ select public.es_clinico(f) and public.vigente(f) $$;

-- El recurso apunta a un paciente de la misma franquicia (equivale a PacienteRepository.exigir).
create function public.paciente_de(p bigint, f bigint) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.paciente where id = p and franquicia_id = f and eliminado is null) $$;

create function public.consultorio_de(c bigint, f bigint) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.consultorio where id = c and franquicia_id = f and eliminado is null) $$;

-- Franquicias donde el usuario actual tiene algún rol.
create function public.mis_franquicias() returns setof bigint
language sql stable security definer set search_path = '' as $$
    select f.id from public.franquicia f where public.es_miembro(f.id) and f.eliminado is null
$$;

-- ---- límites del plan (Limites.java): 402 con mensaje legible ----
create function public.revisar_limite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
    t record; maximo int; actual bigint; que text;
begin
    if public.es_super() then return new; end if;
    select p.nombre, p.max_pacientes, p.max_usuarios, p.max_consultorios, p.max_mb into t
    from public.franquicia f join public.plan p on p.id = f.plan_id where f.id = new.franquicia_id;

    if tg_table_name = 'paciente' then
        maximo := t.max_pacientes; que := 'pacientes';
        select count(*) into actual from public.paciente where franquicia_id = new.franquicia_id and eliminado is null;
    elsif tg_table_name = 'consultorio' then
        maximo := t.max_consultorios; que := 'consultorios';
        select count(*) into actual from public.consultorio where franquicia_id = new.franquicia_id and eliminado is null;
    elsif tg_table_name = 'membresia' then
        if tg_op = 'UPDATE' and old.activo and old.eliminado is null then return new; end if;
        maximo := t.max_usuarios; que := 'usuarios';
        select count(*) into actual from public.membresia where franquicia_id = new.franquicia_id and activo and eliminado is null;
    elsif tg_table_name = 'adjunto' then
        if t.max_mb is null then return new; end if;
        select coalesce(sum(tamano), 0) into actual from public.adjunto where franquicia_id = new.franquicia_id and eliminado is null;
        if actual + new.tamano > t.max_mb::bigint * 1048576 then
            raise exception 'Tu plan % permite almacenamiento de % MB. Contacta para ampliarlo.', t.nombre, t.max_mb
                using errcode = 'P0402';
        end if;
        return new;
    end if;

    if maximo is not null and actual + 1 > maximo then
        raise exception 'Tu plan % permite % %. Contacta para ampliarlo.', t.nombre, maximo, que using errcode = 'P0402';
    end if;
    return new;
end $$;

create trigger limite before insert on public.paciente for each row execute function public.revisar_limite();
create trigger limite before insert on public.consultorio for each row execute function public.revisar_limite();
create trigger limite before insert on public.adjunto for each row execute function public.revisar_limite();
create trigger limite before insert or update on public.membresia
    for each row when (new.activo and new.eliminado is null) execute function public.revisar_limite();

-- ---- reglas de negocio que vivían en los controladores ----
-- Cita: el médico debe atender en el consultorio; el paciente y el consultorio son de la franquicia.
create function public.validar_cita() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if not public.paciente_de(new.paciente_id, new.franquicia_id) then
        raise exception 'Paciente no encontrado' using errcode = 'P0404';
    end if;
    if not public.consultorio_de(new.consultorio_id, new.franquicia_id) then
        raise exception 'Consultorio no encontrado' using errcode = 'P0404';
    end if;
    if tg_op = 'INSERT' or new.medico_id <> old.medico_id then
        if not exists (
            select 1 from public.usuario_consultorio uc
            join public.membresia m on m.usuario_id = uc.usuario_id and m.franquicia_id = new.franquicia_id
                 and m.activo and m.eliminado is null and m.rol in ('MEDICO', 'ADMIN')
            where uc.usuario_id = new.medico_id and uc.consultorio_id = new.consultorio_id and uc.eliminado is null
        ) then
            raise exception 'Ese médico no atiende en este consultorio' using errcode = 'P0400';
        end if;
    end if;
    return new;
end $$;
create trigger validar before insert or update on public.cita for each row execute function public.validar_cita();

-- Consulta: la cita (si hay) es del mismo paciente y pasa a ATENDIDA.
create function public.validar_consulta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if not public.paciente_de(new.paciente_id, new.franquicia_id) then
        raise exception 'Paciente no encontrado' using errcode = 'P0404';
    end if;
    if tg_op = 'INSERT' and new.cita_id is not null then
        update public.cita set estado = 'ATENDIDA'
        where id = new.cita_id and paciente_id = new.paciente_id and franquicia_id = new.franquicia_id;
        if not found then raise exception 'La cita no corresponde al paciente' using errcode = 'P0400'; end if;
    end if;
    return new;
end $$;
create trigger validar before insert or update on public.consulta for each row execute function public.validar_consulta();

-- Hijos de paciente: mismo tenant.
create function public.validar_hijo_paciente() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if not public.paciente_de(new.paciente_id, new.franquicia_id) then
        raise exception 'Paciente no encontrado' using errcode = 'P0404';
    end if;
    return new;
end $$;
create trigger validar before insert or update on public.contacto_emergencia for each row execute function public.validar_hijo_paciente();
create trigger validar before insert or update on public.vacuna_aplicada for each row execute function public.validar_hijo_paciente();
create trigger validar before insert or update on public.medicacion for each row execute function public.validar_hijo_paciente();
create trigger validar before insert or update on public.adjunto for each row execute function public.validar_hijo_paciente();

-- Solo personal clínico borra (borrado lógico = poner `eliminado`) pacientes y contactos.
create function public.proteger_borrado() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if new.eliminado is distinct from old.eliminado and not public.es_clinico(new.franquicia_id) then
        raise exception 'Sin permiso para eliminar' using errcode = 'P0403';
    end if;
    return new;
end $$;
create trigger proteger_borrado before update on public.paciente for each row execute function public.proteger_borrado();

-- Consulta: solo quien la atendió (o un ADMIN) la edita.
create function public.proteger_consulta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if old.medico_id <> (select auth.uid()) and not public.es_admin(old.franquicia_id) then
        raise exception 'Solo el médico que atendió puede editar la consulta' using errcode = 'P0403';
    end if;
    new.medico_id := old.medico_id; new.franquicia_id := old.franquicia_id; new.paciente_id := old.paciente_id;
    return new;
end $$;
create trigger proteger before update on public.consulta for each row execute function public.proteger_consulta();

-- Franquicia: el plan, la vigencia y el estado solo los toca el super admin.
create function public.proteger_franquicia() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if not public.es_super() then
        new.plan_id := old.plan_id; new.vence := old.vence; new.activo := old.activo; new.eliminado := old.eliminado;
    end if;
    return new;
end $$;
create trigger proteger before update on public.franquicia for each row execute function public.proteger_franquicia();

-- Perfil: nadie se vuelve super admin ni cambia su email desde el cliente.
create function public.proteger_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if (select auth.uid()) is not null then
        new.super_admin := old.super_admin; new.activo := old.activo; new.email := old.email;
    end if;
    return new;
end $$;
create trigger proteger before update on public.profiles for each row execute function public.proteger_perfil();

-- ---- bitácora automática (reemplaza @Bitacora) ----
create function public.auditar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
    r jsonb := to_jsonb(new); verbo text;
begin
    if current_setting('app.sin_auditoria', true) = '1' then return null; end if; -- carga masiva (catálogo inicial)
    if tg_op = 'INSERT' then verbo := 'Creó';
    elsif r ->> 'eliminado' is not null and (to_jsonb(old) ->> 'eliminado') is null then verbo := 'Eliminó';
    else verbo := 'Editó'; end if;
    insert into public.bitacora (usuario_id, franquicia_id, consultorio_id, accion, entidad, entidad_id, estado_http)
    values ((select auth.uid()),
            case when tg_table_name = 'franquicia' then (r ->> 'id')::bigint else (r ->> 'franquicia_id')::bigint end,
            (r ->> 'consultorio_id')::bigint, verbo || ' ' || tg_table_name, tg_table_name, (r ->> 'id')::bigint, 200);
    return null;
end $$;
create trigger auditar after insert or update on public.paciente for each row execute function public.auditar();
create trigger auditar after insert or update on public.cita for each row execute function public.auditar();
create trigger auditar after insert or update on public.consulta for each row execute function public.auditar();
create trigger auditar after insert or update on public.receta for each row execute function public.auditar();
create trigger auditar after insert or update on public.vacuna_aplicada for each row execute function public.auditar();
create trigger auditar after insert or update on public.medicacion for each row execute function public.auditar();
create trigger auditar after insert or update on public.contacto_emergencia for each row execute function public.auditar();
create trigger auditar after insert or update on public.adjunto for each row execute function public.auditar();
create trigger auditar after insert or update on public.catalogo for each row execute function public.auditar();
create trigger auditar after insert or update on public.consultorio for each row execute function public.auditar();
create trigger auditar after insert or update on public.franquicia for each row execute function public.auditar();

-- Para lecturas que el original registraba ("Abrió expediente", "Consultó historial clínico").
create function public.registrar_bitacora(p_franquicia bigint, p_accion text, p_entidad text, p_id bigint, p_detalle text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
    if not public.es_miembro(p_franquicia) then raise exception 'Sin acceso' using errcode = 'P0403'; end if;
    insert into public.bitacora (usuario_id, franquicia_id, accion, entidad, entidad_id, detalle, estado_http)
    values ((select auth.uid()), p_franquicia, p_accion, p_entidad, p_id, p_detalle, 200);
end $$;

-- ---- RLS ----
alter table public.plan                enable row level security;
alter table public.franquicia          enable row level security;
alter table public.consultorio         enable row level security;
alter table public.profiles            enable row level security;
alter table public.membresia           enable row level security;
alter table public.usuario_consultorio enable row level security;
alter table public.paciente            enable row level security;
alter table public.contacto_emergencia enable row level security;
alter table public.cita                enable row level security;
alter table public.consulta            enable row level security;
alter table public.receta              enable row level security;
alter table public.receta_item         enable row level security;
alter table public.vacuna_aplicada     enable row level security;
alter table public.medicacion          enable row level security;
alter table public.adjunto             enable row level security;
alter table public.catalogo            enable row level security;
alter table public.catalogo_base       enable row level security;
alter table public.plantilla_correo    enable row level security;
alter table public.bitacora            enable row level security;
alter table public.correo_enviado      enable row level security;

-- plan / catálogo base: lectura para cualquier sesión; escritura solo super admin
create policy leer on public.plan for select to authenticated using (true);
create policy super on public.plan for all to authenticated using (public.es_super()) with check (public.es_super());
create policy leer on public.catalogo_base for select to authenticated using (true);
create policy super on public.catalogo_base for all to authenticated using (public.es_super()) with check (public.es_super());

-- franquicia: la ven sus miembros; el admin edita (marca); crear/borrar = RPC del super admin
create policy leer on public.franquicia for select to authenticated using (public.es_miembro(id) or public.es_super());
create policy editar on public.franquicia for update to authenticated
    using (public.es_admin(id) and public.vigente(id)) with check (public.es_admin(id));

create policy leer on public.consultorio for select to authenticated using (public.es_miembro(franquicia_id));
create policy crear on public.consultorio for insert to authenticated with check (public.es_admin(franquicia_id) and public.vigente(franquicia_id));
create policy editar on public.consultorio for update to authenticated
    using (public.es_admin(franquicia_id) and public.vigente(franquicia_id)) with check (public.es_admin(franquicia_id));

-- profiles: el propio y los compañeros de franquicia (para mostrar nombres de médicos)
create policy leer on public.profiles for select to authenticated using (
    id = (select auth.uid()) or public.es_super()
    or exists (select 1 from public.membresia m where m.usuario_id = profiles.id and public.es_miembro(m.franquicia_id)));
create policy editar on public.profiles for update to authenticated
    using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- membresía y consultorios del usuario: lectura para la franquicia; altas/bajas por la función `usuarios`
create policy leer on public.membresia for select to authenticated using (
    usuario_id = (select auth.uid()) or public.es_admin(franquicia_id) or public.es_miembro(franquicia_id));
create policy editar on public.membresia for update to authenticated
    using (public.es_admin(franquicia_id) and public.vigente(franquicia_id)) with check (public.es_admin(franquicia_id));
create policy leer on public.usuario_consultorio for select to authenticated using (
    usuario_id = (select auth.uid())
    or exists (select 1 from public.consultorio c where c.id = consultorio_id and public.es_miembro(c.franquicia_id)));
create policy escribir on public.usuario_consultorio for all to authenticated
    using (exists (select 1 from public.consultorio c where c.id = consultorio_id and public.es_admin(c.franquicia_id) and public.vigente(c.franquicia_id)))
    with check (exists (select 1 from public.consultorio c where c.id = consultorio_id and public.es_admin(c.franquicia_id) and public.vigente(c.franquicia_id)));

-- recepción también ve y edita pacientes, contactos y citas
create policy leer on public.paciente for select to authenticated using (public.es_miembro(franquicia_id));
create policy crear on public.paciente for insert to authenticated with check (public.escribe(franquicia_id));
create policy editar on public.paciente for update to authenticated using (public.escribe(franquicia_id)) with check (public.escribe(franquicia_id));

create policy leer on public.contacto_emergencia for select to authenticated using (public.es_miembro(franquicia_id));
create policy crear on public.contacto_emergencia for insert to authenticated with check (public.escribe(franquicia_id));
create policy editar on public.contacto_emergencia for update to authenticated using (public.escribe(franquicia_id)) with check (public.escribe(franquicia_id));

create policy leer on public.cita for select to authenticated using (public.es_miembro(franquicia_id));
create policy crear on public.cita for insert to authenticated with check (public.escribe(franquicia_id));
create policy editar on public.cita for update to authenticated using (public.escribe(franquicia_id)) with check (public.escribe(franquicia_id));

-- datos clínicos: ADMIN y MEDICO
create policy leer on public.consulta for select to authenticated using (public.es_clinico(franquicia_id));
create policy crear on public.consulta for insert to authenticated
    with check (public.escribe_clinico(franquicia_id) and medico_id = (select auth.uid()) and public.consultorio_de(consultorio_id, franquicia_id));
create policy editar on public.consulta for update to authenticated using (public.escribe_clinico(franquicia_id)) with check (public.escribe_clinico(franquicia_id));

-- recetas: inmutables; se emiten y cambian solo por RPC
create policy leer on public.receta for select to authenticated using (public.es_clinico(franquicia_id));
create policy leer on public.receta_item for select to authenticated using (
    exists (select 1 from public.receta r where r.id = receta_id and public.es_clinico(r.franquicia_id)));

create policy leer on public.vacuna_aplicada for select to authenticated using (public.es_clinico(franquicia_id));
create policy crear on public.vacuna_aplicada for insert to authenticated with check (public.escribe_clinico(franquicia_id));
create policy editar on public.vacuna_aplicada for update to authenticated using (public.escribe_clinico(franquicia_id)) with check (public.escribe_clinico(franquicia_id));

create policy leer on public.medicacion for select to authenticated using (public.es_clinico(franquicia_id));
create policy crear on public.medicacion for insert to authenticated with check (public.escribe_clinico(franquicia_id));
create policy editar on public.medicacion for update to authenticated using (public.escribe_clinico(franquicia_id)) with check (public.escribe_clinico(franquicia_id));

create policy leer on public.adjunto for select to authenticated using (public.es_clinico(franquicia_id));
create policy crear on public.adjunto for insert to authenticated
    with check (public.escribe_clinico(franquicia_id) and subido_por = (select auth.uid()));
create policy editar on public.adjunto for update to authenticated using (public.escribe_clinico(franquicia_id)) with check (public.escribe_clinico(franquicia_id));

-- catálogo: todos leen, clínicos agregan, admin renombra/elimina
create policy leer on public.catalogo for select to authenticated using (public.es_miembro(franquicia_id));
create policy crear on public.catalogo for insert to authenticated with check (public.escribe_clinico(franquicia_id));
create policy editar on public.catalogo for update to authenticated
    using (public.es_admin(franquicia_id) and public.vigente(franquicia_id)) with check (public.es_admin(franquicia_id));

create policy admin on public.plantilla_correo for all to authenticated
    using (public.es_admin(franquicia_id)) with check (public.es_admin(franquicia_id) and public.vigente(franquicia_id));
create policy leer on public.bitacora for select to authenticated using (public.es_admin(franquicia_id));
create policy leer on public.correo_enviado for select to authenticated using (public.es_admin(franquicia_id));

-- ---- Storage: un bucket privado; la ruta empieza por franquicias/{id}/ ----
insert into storage.buckets (id, name, public, file_size_limit)
values ('archivos', 'archivos', false, 10485760) on conflict (id) do nothing;

create function public.franquicia_de_ruta(ruta text) returns bigint
language sql immutable set search_path = '' as
$$ select case when (storage.foldername(ruta))[1] = 'franquicias' and (storage.foldername(ruta))[2] ~ '^[0-9]+$'
               then (storage.foldername(ruta))[2]::bigint end $$;

create policy "archivos leer" on storage.objects for select to authenticated
    using (bucket_id = 'archivos' and public.es_miembro(public.franquicia_de_ruta(name)));
create policy "archivos subir" on storage.objects for insert to authenticated
    with check (bucket_id = 'archivos' and public.escribe(public.franquicia_de_ruta(name)));
create policy "archivos reemplazar" on storage.objects for update to authenticated
    using (bucket_id = 'archivos' and public.escribe(public.franquicia_de_ruta(name)));
create policy "archivos borrar" on storage.objects for delete to authenticated
    using (bucket_id = 'archivos' and public.escribe(public.franquicia_de_ruta(name)));

-- Firma y sello propios del usuario: usuarios/{uid}/...
create policy "archivos propios" on storage.objects for all to authenticated
    using (bucket_id = 'archivos' and (storage.foldername(name))[1] = 'usuarios' and (storage.foldername(name))[2] = (select auth.uid())::text)
    with check (bucket_id = 'archivos' and (storage.foldername(name))[1] = 'usuarios' and (storage.foldername(name))[2] = (select auth.uid())::text);
