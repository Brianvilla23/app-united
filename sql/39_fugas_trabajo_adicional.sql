-- Inspección de fugas: «Trabajo adicional identificado» de la pauta BHP
-- 10001171346 (Brayan, 21-12-2026). Lo llena el supervisor en el paso 3, con
-- todas las filas que necesite: las 4 primeras van en la tabla de la última
-- página y las demás siguen en el anexo. Sin filas, no se agrega nada.
-- Cada fila: { item, dano, prioridad, etiquetado ('S'|'N'|''), trabajo, notificacion }.
alter table public.fuga_verificaciones
  add column if not exists trabajos jsonb not null default '[]'::jsonb;
