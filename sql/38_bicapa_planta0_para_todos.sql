-- App United — migración 38: «Bicapa Planta 0» se puede VER sin sesión. Idempotente.
--
-- Brayan, 09-12-2026: «que se pueda ver cualquier persona». Hay link propio (…/#bicapas)
-- que abre sin iniciar sesión. Ver: sí, para todos. Registrar cambios y subir fotos:
-- sigue siendo solo de planificación (las políticas de escritura no cambian).
--
--   · bucket `planta0` (público para leer): las dos pantallas bicapas.html y bicapa3d.html.
--     No van al repositorio de GitHub; solo editores de planificación las suben o borran.
--   · planta0_valvula_eventos: cualquiera puede leer el seguimiento.
--   · fotos de las válvulas (adjuntos ambito 'planta0_valvula'): cualquiera puede verlas.

insert into storage.buckets (id, name, public, file_size_limit)
values ('planta0', 'planta0', true, 10485760)
on conflict (id) do update set public = true;

drop policy if exists planta0_subir on storage.objects;
drop policy if exists planta0_borrar on storage.objects;
create policy planta0_subir on storage.objects
  for insert to authenticated with check (bucket_id = 'planta0' and public.es_editor_plan());
create policy planta0_borrar on storage.objects
  for delete to authenticated using (bucket_id = 'planta0' and public.es_editor_plan());

drop policy if exists planta0_eventos_leer_todos on public.planta0_valvula_eventos;
create policy planta0_eventos_leer_todos on public.planta0_valvula_eventos
  for select to anon, authenticated using (true);

drop policy if exists adjuntos_planta0_leer_todos on public.adjuntos;
create policy adjuntos_planta0_leer_todos on public.adjuntos
  for select to anon, authenticated using (ambito = 'planta0_valvula');

drop policy if exists adjuntos_planta0_fotos_leer on storage.objects;
create policy adjuntos_planta0_fotos_leer on storage.objects
  for select to anon, authenticated using (bucket_id = 'adjuntos' and name like 'planta0_valvula/%');

-- el bucket es público para leer; esta política además deja que el panel reemplace las
-- pantallas (borrar y subir devuelven la fila, y eso pide poder leerla).
drop policy if exists planta0_leer on storage.objects;
create policy planta0_leer on storage.objects
  for select to anon, authenticated using (bucket_id = 'planta0');
