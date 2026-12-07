-- App United — migración 36: borrar UN avance de la «Información» si fue un error.
-- Correr en Supabase → SQL Editor → Run. Idempotente.
--
-- Brayan, 07-12-2026: «sí me gustaría que se pueda borrar, cosa de que si me
-- equivoco lo elimino». La migración 35 deja la información como registro (un
-- cambio que no conserve el texto anterior se rechaza). Esta función es la
-- única puerta para sacar un avance: saca SOLO un bloque con sello de fecha
-- («DD-MM HH:MM — …») completo y nada más. El texto antiguo, sin sello, sigue
-- sin poder borrarse. Corre con los permisos de quien la llama (RLS de
-- siempre: solo editores de planificación).
create or replace function public.borrar_avance(p_tabla text, p_id text, p_bloque text)
returns void
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v text;
  nuevo text;
  sep constant text := E'\n\n';
  pos int;
begin
  if p_tabla not in ('minuta_tareas', 'plan_seccion_items') then
    raise exception 'Tabla no permitida';
  end if;
  if p_bloque !~ '^\d{2}-\d{2} \d{2}:\d{2} — ' or strpos(p_bloque, sep) > 0 then
    raise exception 'Solo se puede borrar un avance con fecha';
  end if;

  execute format('select nota from public.%I where id = $1', p_tabla) into v using p_id;
  if v is null then
    raise exception 'No se encontró la actividad';
  end if;

  if v = p_bloque then
    nuevo := '';
  elsif left(v, length(p_bloque) + 2) = p_bloque || sep then
    nuevo := substr(v, length(p_bloque) + 3);
  elsif strpos(v, sep || p_bloque || sep) > 0 then
    pos := strpos(v, sep || p_bloque || sep);
    nuevo := overlay(v placing sep from pos for length(p_bloque) + 4);
  elsif right(v, length(p_bloque) + 2) = sep || p_bloque then
    nuevo := left(v, length(v) - length(p_bloque) - 2);
  else
    raise exception 'Ese avance ya no está (puede que otra persona lo haya borrado).';
  end if;

  perform set_config('app.editar_nota', 'si', true);
  execute format('update public.%I set nota = $1 where id = $2', p_tabla)
    using nuevo, p_id;
end $$;

revoke all on function public.borrar_avance(text, text, text) from public, anon;
grant execute on function public.borrar_avance(text, text, text) to authenticated;
