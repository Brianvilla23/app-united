-- App United — migración 35: la «Información» de cada actividad es un REGISTRO.
-- Correr en Supabase → SQL Editor → Run. Idempotente.
--
-- Brayan, 07-12-2026: «lo que ya se escribió no se pueda borrar, así nos queda
-- como un registro». La app ya no deja editar el historial (src/Bitacora.tsx);
-- esto lo asegura en la base: un cambio a `nota` que no conserve ENTERO el
-- texto anterior se rechaza. Agregar arriba (avance nuevo) o abajo (al juntar
-- una actividad repetida) sí se puede.
--
-- Para corregir algo a mano con el OK de Brayan, en la misma transacción:
--   set local app.editar_nota = 'si';  update ... ;
create or replace function public.nota_solo_suma() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  if coalesce(current_setting('app.editar_nota', true), '') = 'si' then
    return new;
  end if;
  if btrim(coalesce(old.nota, '')) = '' then
    return new;
  end if;
  if strpos(coalesce(new.nota, ''), btrim(old.nota)) > 0 then
    return new;
  end if;
  raise exception 'La información ya escrita no se puede borrar ni cambiar: solo se agregan avances nuevos.'
    using errcode = 'P0001';
end $$;

drop trigger if exists minuta_nota_solo_suma on public.minuta_tareas;
create trigger minuta_nota_solo_suma
  before update of nota on public.minuta_tareas
  for each row execute function public.nota_solo_suma();

drop trigger if exists items_nota_solo_suma on public.plan_seccion_items;
create trigger items_nota_solo_suma
  before update of nota on public.plan_seccion_items
  for each row execute function public.nota_solo_suma();
