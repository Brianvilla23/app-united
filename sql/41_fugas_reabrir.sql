-- Inspección de fugas: reabrir una semana ya cerrada (Brayan, 22-12-2026: «el
-- punto está bloqueado, ahora no se puede hacer modificaciones»).
--
-- El supervisor o Planificación la reabre para corregir puntos. La fila no se
-- borra: guarda la OT, los avisos y el trabajo adicional, y quién la reabrió.
-- Mientras `reabierta` sea true la pauta firmada antes NO vale; al firmar de
-- nuevo vuelve a false (reabierta_por / reabierta_en quedan de constancia).
-- Los permisos no cambian: escribe solo supervisión o Planificación (sql/37).
alter table public.fuga_verificaciones
  add column if not exists reabierta     boolean not null default false,
  add column if not exists reabierta_por text,
  add column if not exists reabierta_en  timestamptz;
