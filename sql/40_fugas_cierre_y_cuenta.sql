-- Inspección de fugas: cierre de la semana y cuenta que firma (Brayan, 21-12-2026).
--
-- · anulada: una inspección que quedó a medias y no se va a terminar (no se
--   hizo) la cierra el supervisor o Planificación SIN pauta, para que no quede
--   «dando vuelta». La fila de verificación cierra la semana igual que la firma.
-- · cuenta: con qué cuenta se firmó. La pone la base sola desde la sesión (no la
--   manda el celular, así que no se puede escribir otra). Va SOLO en
--   fuga_firmas, que leen únicamente supervisión y Planificación: la tabla de
--   verificaciones se puede leer sin cuenta y no lleva correos. Los
--   mantenedores firman sin cuenta: queda vacía.
alter table public.fuga_verificaciones
  add column if not exists anulada boolean not null default false;
alter table public.fuga_firmas
  add column if not exists cuenta  text;

create or replace function public.fuga_poner_cuenta()
returns trigger language plpgsql set search_path = public as $$
begin
  new.cuenta := nullif(coalesce(auth.jwt() ->> 'email', ''), '');
  return new;
end $$;

drop trigger if exists fuga_firmas_cuenta on public.fuga_firmas;
create trigger fuga_firmas_cuenta before insert or update on public.fuga_firmas
  for each row execute function public.fuga_poner_cuenta();
