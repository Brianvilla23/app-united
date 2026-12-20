-- App United — migración 37: inspección de fugas digital (pauta BHP 10001171346).
-- Correr en Supabase → SQL Editor → Run. Idempotente.
--
-- Brayan, 20-12-2026: registran los mecánicos (sin cuenta), verifica el
-- supervisor, firman todos con el dedo y sale la pauta en PDF.
-- Los hallazgos van en `avance_item` (actividad `inspfuga:<semana>`), que ya
-- viaja sin señal. Acá va lo que NO puede quedar abierto a cualquiera:
--   fuga_firmas          la imagen de la firma de cada persona. Cualquiera puede
--                        dejar la suya de mantenedor; leerlas, solo supervisión
--                        y planificación. La del supervisor exige su cuenta.
--   fuga_verificaciones  el cierre de la semana por el supervisor (OT y N° de
--                        aviso). Se puede leer sin cuenta para saber que ya
--                        está verificada; no trae datos personales.
--   fuga_plantillas      el PDF en blanco de la pauta (documento controlado de
--                        BHP): no va dentro de la app publicada.
create table if not exists public.fuga_firmas (
  id          text primary key,
  semana      text not null,
  rol         text not null check (rol in ('mantenedor', 'supervisor')),
  puesto      integer not null check (puesto between 1 and 4),
  nombre      text not null,
  inicial     text default '',
  firma       text not null check (length(firma) < 300000),
  firmado_en  timestamptz default now()
);
create index if not exists fuga_firmas_semana_idx on public.fuga_firmas (semana, firmado_en);

create table if not exists public.fuga_verificaciones (
  semana         text primary key,
  ot             text default '',
  notificaciones jsonb not null default '{}'::jsonb,
  verificado_por text,
  verificado_en  timestamptz default now()
);

create table if not exists public.fuga_plantillas (
  id          text primary key,
  pdf_base64  text not null,
  subido_por  text,
  subido_en   timestamptz default now()
);

alter table public.fuga_firmas         enable row level security;
alter table public.fuga_verificaciones enable row level security;
alter table public.fuga_plantillas     enable row level security;

drop policy if exists fuga_firmas_mantenedor on public.fuga_firmas;
create policy fuga_firmas_mantenedor on public.fuga_firmas
  for insert to anon, authenticated with check (rol = 'mantenedor');
drop policy if exists fuga_firmas_supervisor on public.fuga_firmas;
create policy fuga_firmas_supervisor on public.fuga_firmas
  for insert to authenticated with check (rol = 'supervisor' and (public.es_supervisor() or public.es_editor_plan()));
drop policy if exists fuga_firmas_leer on public.fuga_firmas;
create policy fuga_firmas_leer on public.fuga_firmas
  for select to authenticated using (public.es_supervisor() or public.es_editor_plan());
drop policy if exists fuga_firmas_borrar on public.fuga_firmas;
create policy fuga_firmas_borrar on public.fuga_firmas
  for delete to authenticated using (public.es_editor_plan());

drop policy if exists fuga_verif_leer on public.fuga_verificaciones;
create policy fuga_verif_leer on public.fuga_verificaciones
  for select to anon, authenticated using (true);
drop policy if exists fuga_verif_escribir on public.fuga_verificaciones;
create policy fuga_verif_escribir on public.fuga_verificaciones
  for all to authenticated
  using (public.es_supervisor() or public.es_editor_plan())
  with check (public.es_supervisor() or public.es_editor_plan());

drop policy if exists fuga_plantillas_leer on public.fuga_plantillas;
create policy fuga_plantillas_leer on public.fuga_plantillas
  for select to authenticated using (public.es_supervisor() or public.es_editor_plan());
drop policy if exists fuga_plantillas_escribir on public.fuga_plantillas;
create policy fuga_plantillas_escribir on public.fuga_plantillas
  for all to authenticated using (public.es_editor_plan()) with check (public.es_editor_plan());

-- sin cuenta solo se puede DEJAR una firma, no leerlas
revoke all on public.fuga_firmas, public.fuga_plantillas from anon;
grant insert on public.fuga_firmas to anon;
grant select on public.fuga_verificaciones to anon;
