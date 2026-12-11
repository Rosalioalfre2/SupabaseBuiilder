-- RPC: la lógica de los controladores Spring que no cabe en una tabla con RLS.
-- Los nombres de columna salen en snake_case; el cliente los convierte a camelCase.

-- Una fila por consultorio donde el usuario puede trabajar (Tokens.opciones).
create function public.mis_opciones() returns table (
    franquicia_id bigint, franquicia text, rol text, consultorio_id bigint, consultorio text)
language sql stable security definer set search_path = '' as $$
    select f.id, f.nombre, 'ADMIN'::text, c.id, c.nombre
    from public.franquicia f
    left join public.consultorio c on c.franquicia_id = f.id and c.activo and c.eliminado is null
    where public.es_super() and f.activo and f.eliminado is null
    union all
    select f.id, f.nombre, m.rol, c.id, c.nombre
    from public.membresia m
    join public.franquicia f on f.id = m.franquicia_id and f.activo and f.eliminado is null
    left join public.consultorio c on c.franquicia_id = f.id and c.activo and c.eliminado is null
        and (m.rol = 'ADMIN' or exists (select 1 from public.usuario_consultorio uc
             where uc.usuario_id = m.usuario_id and uc.consultorio_id = c.id and uc.eliminado is null))
    where not public.es_super() and m.usuario_id = (select auth.uid()) and m.activo and m.eliminado is null
    order by 1, 4
$$;

-- /auth/me y /auth/contexto: valida el contexto pedido y devuelve la sesión efectiva.
create function public.me(p_franquicia bigint default null, p_consultorio bigint default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
    u public.profiles; super boolean; f bigint; k bigint; r text; marca jsonb; plan jsonb; opc jsonb; n int;
begin
    select * into u from public.profiles where id = (select auth.uid()) and activo;
    if not found then raise exception 'No autenticado' using errcode = 'P0401'; end if;
    super := u.super_admin;
    select coalesce(jsonb_agg(to_jsonb(o)), '[]') into opc from public.mis_opciones() o;

    f := p_franquicia;
    if f is null and not super then
        select o.franquicia_id into f from public.mis_opciones() o limit 1;
    end if;
    if f is not null then
        select count(*), min(o.rol) into n, r from public.mis_opciones() o where o.franquicia_id = f;
        if n = 0 then raise exception 'Sin acceso a esa franquicia' using errcode = 'P0403'; end if;
        if p_consultorio is not null then
            select o.consultorio_id into k from public.mis_opciones() o
            where o.franquicia_id = f and o.consultorio_id = p_consultorio;
            if k is null then raise exception 'Sin acceso a ese consultorio' using errcode = 'P0403'; end if;
        elsif n = 1 then
            select o.consultorio_id into k from public.mis_opciones() o where o.franquicia_id = f;
        end if;
        select jsonb_build_object(
                   'color', coalesce(c.color, fr.color), 'color_secundario', coalesce(c.color_secundario, fr.color_secundario),
                   'color_oscuro', coalesce(c.color_oscuro, fr.color_oscuro),
                   'color_secundario_oscuro', coalesce(c.color_secundario_oscuro, fr.color_secundario_oscuro)),
               jsonb_build_object('nombre', p.nombre, 'vence', fr.vence, 'dias', fr.vence - current_date)
        into marca, plan
        from public.franquicia fr join public.plan p on p.id = fr.plan_id
        left join public.consultorio c on c.id = k where fr.id = f;
    end if;
    return jsonb_build_object('id', u.id, 'email', u.email, 'nombre', u.nombre, 'super_admin', super,
        'franquicia_id', f, 'consultorio_id', k, 'rol', r, 'colores', marca, 'opciones', opc, 'plan', plan);
end $$;

-- ---- franquicias (solo super admin) ----
create function public.listar_franquicias() returns table (
    id bigint, nombre text, color text, color_secundario text, color_oscuro text, color_secundario_oscuro text,
    logo_key text, activo boolean, plan_id bigint, plan text, vence date, admins text, consultorios bigint)
language sql stable security definer set search_path = '' as $$
    select f.id, f.nombre, f.color, f.color_secundario, f.color_oscuro, f.color_secundario_oscuro, f.logo_key, f.activo,
           f.plan_id, p.nombre, f.vence,
           coalesce((select string_agg(u.email, ', ' order by u.email) from public.membresia m
                     join public.profiles u on u.id = m.usuario_id
                     where m.franquicia_id = f.id and m.rol = 'ADMIN' and m.activo and m.eliminado is null), ''),
           (select count(*) from public.consultorio c where c.franquicia_id = f.id and c.eliminado is null)
    from public.franquicia f join public.plan p on p.id = f.plan_id
    where public.es_super() and f.eliminado is null order by f.nombre
$$;

-- Crea la franquicia con su copia del catálogo base. El admin se autoriza con la función `usuarios`.
create function public.crear_franquicia(p_nombre text, p_color text default null, p_color_secundario text default null,
    p_color_oscuro text default null, p_color_secundario_oscuro text default null, p_plan_id bigint default null,
    p_vence date default null) returns public.franquicia
language plpgsql security definer set search_path = '' as $$
declare f public.franquicia;
begin
    if not public.es_super() then raise exception 'Sin permiso' using errcode = 'P0403'; end if;
    insert into public.franquicia (nombre, color, color_secundario, color_oscuro, color_secundario_oscuro, plan_id, vence)
    values (btrim(p_nombre), p_color, p_color_secundario, p_color_oscuro, p_color_secundario_oscuro,
            coalesce(p_plan_id, (select id from public.plan where nombre = 'Prueba')),
            coalesce(p_vence, current_date + 30))
    returning * into f;
    perform set_config('app.sin_auditoria', '1', true);
    insert into public.catalogo (franquicia_id, tipo, nombre) select f.id, tipo, nombre from public.catalogo_base;
    perform set_config('app.sin_auditoria', '0', true);
    return f;
end $$;

-- ---- catálogo: idempotente, ignora mayúsculas ----
create function public.catalogo_agregar(p_franquicia bigint, p_tipo text, p_nombre text) returns public.catalogo
language plpgsql security definer set search_path = '' as $$
declare c public.catalogo; n text := regexp_replace(btrim(p_nombre), '\s+', ' ', 'g');
begin
    if not public.escribe_clinico(p_franquicia) then raise exception 'Sin permiso' using errcode = 'P0403'; end if;
    select * into c from public.catalogo
    where franquicia_id = p_franquicia and tipo = p_tipo and lower(nombre) = lower(n) and eliminado is null;
    if not found then
        insert into public.catalogo (franquicia_id, tipo, nombre) values (p_franquicia, p_tipo, n) returning * into c;
    end if;
    return c;
end $$;

-- ---- recetas: inmutables; solo el médico de la consulta emite ----
create function public.emitir_receta(p_consulta bigint, p_indicaciones text, p_items jsonb) returns public.receta
language plpgsql security definer set search_path = '' as $$
declare c public.consulta; r public.receta;
begin
    select * into c from public.consulta where id = p_consulta;
    if not found or not public.es_clinico(c.franquicia_id) then raise exception 'Consulta no encontrada' using errcode = 'P0404'; end if;
    if not public.vigente(c.franquicia_id) then raise exception 'Suscripción vencida: solo lectura. Contacta para renovar tu plan.' using errcode = 'P0402'; end if;
    if c.medico_id <> (select auth.uid()) then raise exception 'Solo el médico que atendió la consulta puede recetar' using errcode = 'P0403'; end if;
    if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'La receta necesita al menos un medicamento' using errcode = 'P0400'; end if;
    insert into public.receta (franquicia_id, consulta_id, indicaciones) values (c.franquicia_id, c.id, p_indicaciones) returning * into r;
    insert into public.receta_item (receta_id, medicamento, dosis, frecuencia, duracion)
    select r.id, i ->> 'medicamento', i ->> 'dosis', i ->> 'frecuencia', i ->> 'duracion' from jsonb_array_elements(p_items) i;
    return r;
end $$;

-- fuente de verdad para listar: receta + items + médico
create function public.recetas_de_paciente(p_paciente bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object(
        'receta', to_jsonb(r) || jsonb_build_object('items', (select coalesce(jsonb_agg(to_jsonb(i) order by i.id), '[]') from public.receta_item i where i.receta_id = r.id)),
        'medico', u.nombre) order by r.id desc), '[]')
    from public.receta r
    join public.consulta c on c.id = r.consulta_id
    join public.profiles u on u.id = c.medico_id
    where c.paciente_id = p_paciente and public.es_clinico(r.franquicia_id)
$$;

create function public.receta_cambiar(p_id bigint, p_accion text) returns public.receta
language plpgsql security definer set search_path = '' as $$
declare r public.receta;
begin
    select * into r from public.receta where id = p_id;
    if not found or not public.es_clinico(r.franquicia_id) then raise exception 'No encontrada' using errcode = 'P0404'; end if;
    if not public.vigente(r.franquicia_id) then raise exception 'Suscripción vencida: solo lectura. Contacta para renovar tu plan.' using errcode = 'P0402'; end if;
    if p_accion = 'anular' then
        update public.receta set estado = 'ANULADA' where id = p_id returning * into r;
    elsif p_accion = 'enlace' then
        if r.estado <> 'EMITIDA' then raise exception 'La receta está anulada' using errcode = 'P0409'; end if;
        update public.receta set token_publico = translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_'),
                                 token_expira = now() + interval '30 days' where id = p_id returning * into r;
    elsif p_accion = 'revocar' then
        update public.receta set token_publico = null, token_expira = null where id = p_id returning * into r;
    else raise exception 'Acción inválida' using errcode = 'P0400'; end if;
    return r;
end $$;

-- Lo que el paciente muestra en la farmacia: sin sesión, el token es la credencial.
create function public.receta_publica(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb; rid bigint; fid bigint; cid bigint;
begin
    select jsonb_build_object(
        'consultorio_id', k.id, 'consultorio', k.nombre, 'direccion', k.direccion, 'telefono', k.telefono,
        'franquicia', f.nombre, 'tiene_logo', coalesce(k.logo_key, f.logo_key) is not null,
        'colores', jsonb_build_object('color', coalesce(k.color, f.color), 'color_secundario', coalesce(k.color_secundario, f.color_secundario),
                   'color_oscuro', coalesce(k.color_oscuro, f.color_oscuro), 'color_secundario_oscuro', coalesce(k.color_secundario_oscuro, f.color_secundario_oscuro)),
        'maps_url', k.maps_url, 'waze_url', k.waze_url, 'whatsapp', k.whatsapp,
        'medico', u.nombre, 'especialidad', u.especialidad, 'numero_registro', u.numero_registro,
        'paciente', p.nombres || ' ' || p.apellidos, 'fecha', r.fecha, 'estado', r.estado,
        'indicaciones', case when r.estado = 'EMITIDA' then r.indicaciones end,
        'items', case when r.estado = 'EMITIDA' then (select coalesce(jsonb_agg(to_jsonb(i) - 'id' - 'receta_id' order by i.id), '[]') from public.receta_item i where i.receta_id = r.id) else '[]'::jsonb end),
        r.id, r.franquicia_id, k.id
    into v, rid, fid, cid
    from public.receta r
    join public.consulta c on c.id = r.consulta_id
    join public.paciente p on p.id = c.paciente_id
    join public.profiles u on u.id = c.medico_id
    join public.consultorio k on k.id = c.consultorio_id
    join public.franquicia f on f.id = r.franquicia_id
    where r.token_publico = p_token and r.token_expira > now() and f.activo and f.eliminado is null;
    if v is null then return null; end if;
    insert into public.bitacora (franquicia_id, consultorio_id, accion, entidad, entidad_id, estado_http)
    values (fid, cid, 'Consultó receta por enlace público', 'receta', rid, 200);
    return v;
end $$;
grant execute on function public.receta_publica(text) to anon, authenticated;

-- ---- reportes: rango [desde, hasta] inclusive, consultorio activo; pacientes nuevos de toda la franquicia ----
create function public.reporte(p_franquicia bigint, p_consultorio bigint, p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d timestamptz := p_desde::timestamptz; h timestamptz := (p_hasta + 1)::timestamptz; v jsonb;
begin
    if not public.es_admin(p_franquicia) then raise exception 'Sin permiso' using errcode = 'P0403'; end if;
    if p_hasta < p_desde then raise exception 'El rango de fechas es inválido' using errcode = 'P0400'; end if;
    select jsonb_build_object(
        'citas', count(*) filter (where true), 'atendidas', count(*) filter (where estado = 'ATENDIDA'),
        'no_asistio', count(*) filter (where estado = 'NO_ASISTIO'), 'canceladas', count(*) filter (where estado = 'CANCELADA'))
    into v from public.cita where consultorio_id = p_consultorio and franquicia_id = p_franquicia and inicio >= d and inicio < h;
    return v || jsonb_build_object(
        'consultas', (select count(*) from public.consulta where consultorio_id = p_consultorio and franquicia_id = p_franquicia and fecha >= d and fecha < h),
        'recetas', (select count(*) from public.receta r join public.consulta c on c.id = r.consulta_id
                    where c.consultorio_id = p_consultorio and c.franquicia_id = p_franquicia and r.fecha >= d and r.fecha < h and r.estado = 'EMITIDA'),
        'pacientes_nuevos', (select count(*) from public.paciente where franquicia_id = p_franquicia and eliminado is null and creado >= d and creado < h),
        'medicos', (select coalesce(jsonb_agg(jsonb_build_object('medico', u.nombre,
            'citas', (select count(*) from public.cita c where c.medico_id = u.id and c.consultorio_id = p_consultorio and c.estado <> 'CANCELADA' and c.inicio >= d and c.inicio < h),
            'atendidas', (select count(*) from public.cita c where c.medico_id = u.id and c.consultorio_id = p_consultorio and c.estado = 'ATENDIDA' and c.inicio >= d and c.inicio < h),
            'consultas', (select count(*) from public.consulta q where q.medico_id = u.id and q.consultorio_id = p_consultorio and q.fecha >= d and q.fecha < h)) order by u.nombre), '[]')
            from public.profiles u
            join public.usuario_consultorio uc on uc.usuario_id = u.id and uc.consultorio_id = p_consultorio and uc.eliminado is null
            join public.membresia m on m.usuario_id = u.id and m.franquicia_id = p_franquicia and m.activo and m.eliminado is null and m.rol in ('MEDICO', 'ADMIN')));
end $$;

-- ---- usuarios de la franquicia ----
create function public.miembros(p_franquicia bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email, 'nombre', u.nombre, 'especialidad', u.especialidad,
        'rol', m.rol, 'activo', m.activo, 'tiene_firma', coalesce(m.firma_key, u.firma_key) is not null,
        'tiene_sello', coalesce(m.sello_key, u.sello_key) is not null,
        'consultorio_ids', (select coalesce(jsonb_agg(uc.consultorio_id), '[]') from public.usuario_consultorio uc
            join public.consultorio c on c.id = uc.consultorio_id
            where uc.usuario_id = u.id and c.franquicia_id = p_franquicia and c.eliminado is null and uc.eliminado is null)
        ) order by u.nombre), '[]')
    from public.membresia m join public.profiles u on u.id = m.usuario_id
    where public.es_admin(p_franquicia) and m.franquicia_id = p_franquicia and m.eliminado is null
$$;

create function public.asignar_consultorios(p_usuario uuid, p_franquicia bigint, p_ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
    if not public.es_admin(p_franquicia) or not public.vigente(p_franquicia) then raise exception 'Sin permiso' using errcode = 'P0403'; end if;
    update public.usuario_consultorio set eliminado = now() where usuario_id = p_usuario and eliminado is null
        and consultorio_id in (select id from public.consultorio where franquicia_id = p_franquicia);
    insert into public.usuario_consultorio (usuario_id, consultorio_id)
    select p_usuario, id from public.consultorio where id = any(p_ids) and franquicia_id = p_franquicia and eliminado is null
    on conflict (usuario_id, consultorio_id) do update set eliminado = null;
end $$;

create function public.cambiar_miembro(p_usuario uuid, p_franquicia bigint, p_rol text, p_activo boolean, p_ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
    if not public.es_admin(p_franquicia) or not public.vigente(p_franquicia) then raise exception 'Sin permiso' using errcode = 'P0403'; end if;
    if p_usuario = (select auth.uid()) and (not p_activo or p_rol <> 'ADMIN') then
        raise exception 'No puedes quitarte tu propio acceso de administrador' using errcode = 'P0400';
    end if;
    update public.membresia set rol = p_rol, activo = p_activo where usuario_id = p_usuario and franquicia_id = p_franquicia;
    if not found then raise exception 'No encontrado' using errcode = 'P0404'; end if;
    perform public.asignar_consultorios(p_usuario, p_franquicia, p_ids);
end $$;

create function public.quitar_miembro(p_usuario uuid, p_franquicia bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
    if not public.es_admin(p_franquicia) or not public.vigente(p_franquicia) then raise exception 'Sin permiso' using errcode = 'P0403'; end if;
    if p_usuario = (select auth.uid()) then raise exception 'No puedes quitarte a ti mismo' using errcode = 'P0400'; end if;
    perform public.asignar_consultorios(p_usuario, p_franquicia, '{}');
    update public.membresia set eliminado = now(), activo = false
    where usuario_id = p_usuario and franquicia_id = p_franquicia and eliminado is null;
    if not found then raise exception 'No encontrado' using errcode = 'P0404'; end if;
end $$;

-- Solo la función Edge `usuarios` (service_role) da de alta: ya validó que quien llama es admin de la franquicia.
create function public.autorizar_membresia(p_usuario uuid, p_franquicia bigint, p_rol text, p_ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
    insert into public.membresia (usuario_id, franquicia_id, rol) values (p_usuario, p_franquicia, p_rol)
    on conflict (usuario_id, franquicia_id) do update set rol = excluded.rol, activo = true, eliminado = null;
    update public.usuario_consultorio set eliminado = now() where usuario_id = p_usuario and eliminado is null
        and consultorio_id in (select id from public.consultorio where franquicia_id = p_franquicia);
    insert into public.usuario_consultorio (usuario_id, consultorio_id)
    select p_usuario, id from public.consultorio where id = any(p_ids) and franquicia_id = p_franquicia and eliminado is null
    on conflict (usuario_id, consultorio_id) do update set eliminado = null;
end $$;
revoke execute on function public.autorizar_membresia(uuid, bigint, text, bigint[]) from public, anon, authenticated;
grant execute on function public.autorizar_membresia(uuid, bigint, text, bigint[]) to service_role;

-- ---- bitácora con filtros ----
create function public.listar_bitacora(p_franquicia bigint, p_usuario uuid default null, p_desde date default null,
    p_hasta date default null, p_accion text default null, p_entidad text default null, p_entidad_id bigint default null,
    p_texto text default null, p_rechazadas boolean default false, p_pagina int default 0) returns table (
    id bigint, fecha timestamptz, usuario text, email text, consultorio text, accion text, entidad text,
    entidad_id bigint, detalle text, estado_http int, ip text)
language sql stable security definer set search_path = '' as $$
    select b.id, b.fecha, u.nombre, u.email, c.nombre, b.accion, b.entidad, b.entidad_id, b.detalle, b.estado_http, b.ip
    from public.bitacora b
    left join public.profiles u on u.id = b.usuario_id
    left join public.consultorio c on c.id = b.consultorio_id
    where ((p_franquicia is null and public.es_super()) or (p_franquicia is not null and public.es_admin(p_franquicia) and b.franquicia_id = p_franquicia))
      and (p_usuario is null or b.usuario_id = p_usuario)
      and (p_desde is null or b.fecha >= p_desde) and (p_hasta is null or b.fecha < p_hasta + 1)
      and (p_accion is null or b.accion ilike '%' || p_accion || '%')
      and (p_entidad is null or b.entidad = p_entidad) and (p_entidad_id is null or b.entidad_id = p_entidad_id)
      and (p_texto is null or u.nombre ilike '%' || p_texto || '%' or u.email ilike '%' || p_texto || '%' or b.detalle ilike '%' || p_texto || '%')
      and (not p_rechazadas or b.estado_http >= 400)
    order by b.id desc limit 100 offset greatest(p_pagina, 0) * 100
$$;

-- Médicos que atienden en el consultorio activo (un ADMIN asignado cuenta: los dueños suelen atender).
create function public.medicos_de_consultorio(p_franquicia bigint, p_consultorio bigint)
returns table (id uuid, nombre text, especialidad text)
language sql stable security definer set search_path = '' as $$
    select u.id, u.nombre, u.especialidad
    from public.usuario_consultorio uc
    join public.profiles u on u.id = uc.usuario_id and u.activo
    join public.membresia m on m.usuario_id = u.id and m.franquicia_id = p_franquicia and m.activo and m.eliminado is null
         and m.rol in ('MEDICO', 'ADMIN')
    where public.es_miembro(p_franquicia) and uc.consultorio_id = p_consultorio and uc.eliminado is null
    order by u.nombre
$$;

create function public.correos_enviados(p_franquicia bigint, p_pagina int default 0) returns table (
    id bigint, fecha timestamptz, tipo text, para text, asunto text, cuerpo text, adjunto text, estado text,
    error text, usuario text, consultorio text)
language sql stable security definer set search_path = '' as $$
    select e.id, e.fecha, e.tipo, e.para, e.asunto, e.cuerpo, e.adjunto, e.estado, e.error, u.nombre, k.nombre
    from public.correo_enviado e
    left join public.profiles u on u.id = e.usuario_id
    left join public.consultorio k on k.id = e.consultorio_id
    where public.es_admin(p_franquicia) and e.franquicia_id = p_franquicia
    order by e.id desc limit 100 offset greatest(p_pagina, 0) * 100
$$;
