-- App United — migración 37: «Bicapa Planta 0» en Planificación. Idempotente.
--
-- Brayan, 09-12-2026: «súbelo al link de la app united y le pones bicapa planta 0»;
-- antes: «hacer click en una válvula … agregar imagen real de la válvula … si se cambió
-- la válvula poner cuándo se cambió y realizar un seguimiento». Primero planificadores.
--
--   planta0_valvula_eventos  el seguimiento de cada válvula de cada bicapa (10 al 21):
--                            qué se hizo, fecha, OT, quién y detalle.
-- Las fotos van a `adjuntos` con ambito 'planta0_valvula' y objeto_id '<bicapa>-<válvula>'.
-- Las dos pantallas (2D y 3D) van al bucket privado `adjuntos` en planta0/: el repositorio
-- de la app es público, así que las láminas y los datos de las válvulas no van en /public.

create table if not exists public.planta0_valvula_eventos (
  id          text primary key,
  bicapa      integer not null check (bicapa between 10 and 21),
  rom         text not null check (rom in ('I','II','III','IV','V','VI','VII','VIII','IX','X','XI')),
  tipo        text not null,
  fecha       date,
  ot          text default '',
  quien       text default '',
  nota        text default '',
  creado_por  text,
  creado_en   timestamptz default now()
);
create index if not exists planta0_eventos_valvula_idx on public.planta0_valvula_eventos (bicapa, rom, fecha desc);

alter table public.planta0_valvula_eventos enable row level security;
drop policy if exists planta0_eventos_editores on public.planta0_valvula_eventos;
create policy planta0_eventos_editores on public.planta0_valvula_eventos
  for all to authenticated using (public.es_editor_plan()) with check (public.es_editor_plan());

insert into public.plan_secciones (id, nombre, bajada, icono, tipo, campos, orden, activa)
values ('bicapas', 'Bicapa Planta 0', 'Filtros 10 al 21: válvulas, fotos, seguimiento y modelo 3D', '🛢️', 'fija', '[]'::jsonb, 36, true)
on conflict (id) do nothing;
