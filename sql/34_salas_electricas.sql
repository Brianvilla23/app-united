-- App United — migración 34: Salas eléctricas (EWS y PO) en Planificación.
-- Correr en Supabase → SQL Editor → Run. Idempotente.
--
-- Brayan, 30-11-2026: «crear una base para agregar en un trabajo de la sala
-- eléctrica, cada uno agregar imágenes y trabajos pendientes, materiales
-- necesarios por cada sala» + «que se pueda cargar más salas eléctricas».
-- Parte con su planilla «Trabajos salas electricas EWS - PO.xlsx».
--
--   salas_electricas   una fila por sala (se agregan desde la app)
--   sala_trabajos      cada trabajo de una sala: puerta/equipo, qué se hace,
--                      pendiente o realizado, y los materiales que lleva
--                      (jsonb {material_id: cantidad})
--   sala_materiales    el catálogo con lo que hay en stock y en Sercabol
-- Las fotos van a `adjuntos` con ambito 'sala' (de la sala) o 'sala_trabajo'.
-- Solo editores de planificación, igual que el resto de Planificación.

create table if not exists public.salas_electricas (
  id          text primary key,
  nombre      text not null,
  nota        text default '',
  orden       integer default 100,
  activa      boolean default true,
  creado_por  text,
  actualizado_en timestamptz default now()
);

create table if not exists public.sala_trabajos (
  id          text primary key,
  sala_id     text not null references public.salas_electricas(id) on delete cascade,
  puerta      text default '',
  trabajo     text not null,
  estado      text not null default 'pendiente' check (estado in ('pendiente', 'realizado')),
  materiales  jsonb not null default '{}'::jsonb,
  nota        text default '',
  orden       integer default 100,
  creado_por  text,
  actualizado_en timestamptz default now()
);
create index if not exists sala_trabajos_sala_idx on public.sala_trabajos (sala_id, orden);

create table if not exists public.sala_materiales (
  id          text primary key,
  nombre      text not null,
  unidad      text default 'un',
  stock       numeric default 0,
  en_sercabol numeric default 0,
  comentario  text default '',
  orden       integer default 100,
  actualizado_en timestamptz default now()
);

alter table public.salas_electricas enable row level security;
alter table public.sala_trabajos    enable row level security;
alter table public.sala_materiales  enable row level security;

drop policy if exists salas_editores on public.salas_electricas;
create policy salas_editores on public.salas_electricas
  for all to authenticated using (public.es_editor_plan()) with check (public.es_editor_plan());
drop policy if exists sala_trabajos_editores on public.sala_trabajos;
create policy sala_trabajos_editores on public.sala_trabajos
  for all to authenticated using (public.es_editor_plan()) with check (public.es_editor_plan());
drop policy if exists sala_materiales_editores on public.sala_materiales;
create policy sala_materiales_editores on public.sala_materiales
  for all to authenticated using (public.es_editor_plan()) with check (public.es_editor_plan());

-- la tarjeta en el inicio de Planificación
insert into public.plan_secciones (id, nombre, bajada, icono, tipo, campos, orden, activa)
values ('salas', 'Salas eléctricas', 'Trabajos, fotos y materiales por sala (EWS y PO)', '⚡', 'fija', '[]'::jsonb, 35, true)
on conflict (id) do nothing;

-- ---------------------------------------------------------------- datos de la planilla
insert into public.sala_materiales (id, nombre, unidad, stock, en_sercabol, comentario, orden) values
  ('chapa_ext',  'Chapa exterior',          'un',    0, 4, 'Pedir en OT (se solicitaron 5 por OT; 4 en Sercabol)', 10),
  ('chapa_anti', 'Chapa antipánico',        'un',    0, 0, 'Sin stock: pedir en OT', 20),
  ('barra',      'Barra antipánico',        'un',    9, 0, 'Pedir en OT lo que falte (0 en Sercabol)', 30),
  ('manilla',    'Manilla acero',           'un',   20, 0, '', 40),
  ('vastago',    'Vástago interior chapa',  'un',   15, 0, 'Compra reembolsable', 50),
  ('pomel',      'Pomeles 7/8',             'pares', 22, 0, '', 60),
  ('brazo',      'Brazo hidráulico',        'un',    0, 0, '', 70)
on conflict (id) do nothing;

insert into public.salas_electricas (id, nombre, nota, orden) values
  ('sala-ro1',   'Sala RO1',            'Pendientes programados para semana +2 (W49).', 10),
  ('sala-ro2',   'Sala RO2',            '', 20),
  ('sala-ro3',   'Sala eléctrica RO3',  '', 30),
  ('sala-5po',   'Sala eléctrica 5 PO', '', 40),
  ('sala-16000', 'Sala 16000',          '', 50),
  ('sala-13kva', 'Sala 13 KVA',         '', 60),
  ('sala-sw',    'Sala eléctrica SW',   '', 70)
on conflict (id) do nothing;

insert into public.sala_trabajos (id, sala_id, puerta, trabajo, estado, materiales, nota, orden) values
  -- RO1
  ('st-ro1-01', 'sala-ro1', 'Puerta 1 sur',   'Cambio de 8 pomeles; instalación de barra antipánico', 'realizado', '{}', '', 10),
  ('st-ro1-02', 'sala-ro1', 'Puerta 1 sur',   'Cambio de chapa exterior y manilla acero', 'pendiente', '{"chapa_ext":1,"manilla":1}', '', 11),
  ('st-ro1-03', 'sala-ro1', 'Puerta 3 sur',   'Cambio de 8 pomeles; instalación de barra antipánico', 'realizado', '{}', '', 20),
  ('st-ro1-04', 'sala-ro1', 'Puerta 3 sur',   'Cambio de chapa exterior y manilla acero', 'pendiente', '{"chapa_ext":1,"manilla":1}', '', 21),
  ('st-ro1-05', 'sala-ro1', 'Puerta 5 sur',   'Cambio de 7 pomeles; instalación de barra antipánico', 'realizado', '{}', '', 30),
  ('st-ro1-06', 'sala-ro1', 'Puerta 5 sur',   'Cambio de chapa exterior y manilla acero', 'pendiente', '{"chapa_ext":1,"manilla":1}', '', 31),
  ('st-ro1-07', 'sala-ro1', 'Puerta 2 norte', 'Cambio de chapa, barra antipánico y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', '', 40),
  ('st-ro1-08', 'sala-ro1', 'Puerta 4 norte', 'Cambio de chapa, barra antipánico y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', '', 50),
  -- RO2
  ('st-ro2-01', 'sala-ro2', 'Puerta 1 sur',   'Cambio de 4 pomeles, chapa, barra antipánico y manilla acero', 'realizado', '{}', '', 10),
  ('st-ro2-02', 'sala-ro2', 'Puerta 3 sur',   'Instalación de chapa, barra antipánico y manilla de acero', 'realizado', '{}', '', 20),
  ('st-ro2-03', 'sala-ro2', 'Puerta 5 sur',   'Cambio de chapa, barra antipánico y manilla de acero', 'realizado', '{}', '', 30),
  ('st-ro2-04', 'sala-ro2', 'Puerta 2 norte', 'Cambio de chapa, barra antipánico y manilla de acero', 'realizado', '{}', '', 40),
  ('st-ro2-05', 'sala-ro2', 'Puerta 4 norte', 'Cambio de chapa, barra antipánico y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', 'Chapa exterior: solicitar por OT', 50),
  -- RO3
  ('st-ro3-01', 'sala-ro3', 'Puerta 1 sur',   'Instalación de chapa, barra antipánico y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', '', 10),
  ('st-ro3-02', 'sala-ro3', 'Puerta 2 sur',   'Instalación de chapa, barra antipánico y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', '', 20),
  ('st-ro3-03', 'sala-ro3', 'Puerta 3 sur',   'Instalación de chapa, barra antipánico y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', '', 30),
  ('st-ro3-04', 'sala-ro3', 'Puerta 4 norte', 'Instalación de chapa, barra antipánico y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', '', 40),
  -- 5 PO
  ('st-5po-01', 'sala-5po', 'Puerta 5 norte', 'Instalación de chapa antipánico y brazo hidráulico', 'realizado', '{}', '', 10),
  ('st-5po-02', 'sala-5po', 'Puerta 5 norte', 'Instalación de manilla de acero', 'pendiente', '{"manilla":1}', '', 11),
  -- 16000 y 13 KVA (en la planilla salían dos veces: dentro de 5 PO y sueltas; van una vez)
  ('st-16000-01', 'sala-16000', 'Puertas', 'Instalación de 2 chapas antipánico y 2 manillas acero', 'pendiente', '{"chapa_anti":2,"manilla":2}', '', 10),
  ('st-13kva-01', 'sala-13kva', 'Puertas', 'Instalación de 3 chapas antipánico y 3 manillas acero', 'pendiente', '{"chapa_anti":3,"manilla":3}', '', 10),
  -- SW
  ('st-sw-01', 'sala-sw', 'Puerta 1', 'Cambio de barra antipánico, chapa exterior y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', '', 10),
  ('st-sw-02', 'sala-sw', 'Puerta 2', 'Cambio de barra antipánico, chapa exterior y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', '', 20),
  ('st-sw-03', 'sala-sw', 'Puerta 3', 'Soldadura de 8 pomeles de 7/8', 'realizado', '{}', '', 30),
  ('st-sw-04', 'sala-sw', 'Puerta 3', 'Cambio de barra antipánico, chapa exterior y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', '', 31),
  ('st-sw-05', 'sala-sw', 'Puerta 4', 'Soldadura de 3 pomeles de 7/8', 'realizado', '{}', '', 40),
  ('st-sw-06', 'sala-sw', 'Puerta 4', 'Cambio de barra antipánico, chapa exterior y manilla acero', 'pendiente', '{"chapa_ext":1,"barra":1,"manilla":1}', 'Barra antipánico: solicitar en OT', 41)
on conflict (id) do nothing;
