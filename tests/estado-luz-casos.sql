do $$
declare
  t timestamptz := '2026-12-15 10:00+00';
  r public.estado_luz_barrio%rowtype;
begin
  perform public.estado_luz_refrescar(t);
  assert not exists (select 1 from public.estado_luz_barrio), 'sin datos no hay estado';

  insert into public.reportes (created_at, device_id, barrio_id, luz)
    select t, 'luz-' || n, 'a', true from generate_series(1, 5) n;
  insert into public.reportes (created_at, device_id, barrio_id, luz)
    values (t, 'luz-1', 'a', true);
  perform public.estado_luz_refrescar(t);
  assert not exists (select 1 from public.estado_luz_barrio), 'duplicados no suman';
  insert into public.reportes (created_at, device_id, barrio_id, luz)
    values (t, 'luz-6', 'a', true);
  perform public.estado_luz_refrescar(t);
  select * into strict r from public.estado_luz_barrio where barrio_id = 'a';
  assert r.luz and r.apoyos = 6 and r.confirmado_en = t, 'primer verde';

  perform public.estado_luz_refrescar(t + interval '7 days');
  assert (select luz from public.estado_luz_barrio where barrio_id = 'a'), 'verde persiste';
  t := t + interval '7 days';
  insert into public.reportes (created_at, device_id, barrio_id, luz) values
    (t, 'corte-a', 'a', false), (t, 'corte-a', 'a', false),
    (t, 'corte-b', 'b', false), (t - interval '3 hours', 'corte-lejano', 'a', false);
  perform public.estado_luz_refrescar(t);
  assert (select luz from public.estado_luz_barrio where barrio_id = 'a'), 'un aviso no cambia';
  insert into public.reportes (created_at, device_id, barrio_id, luz) values
    (t, 'corte-b', 'a', false), (t, 'corte-c', 'a', false),
    (t, 'empate-1', 'a', true), (t, 'empate-2', 'a', true), (t, 'empate-3', 'a', true);
  perform public.estado_luz_refrescar(t);
  assert (select luz from public.estado_luz_barrio where barrio_id = 'a'), 'empate no cambia';
  insert into public.reportes (created_at, device_id, barrio_id, luz)
    values (t + interval '1 minute', 'empate-3', 'b', true);
  perform public.estado_luz_refrescar(t + interval '1 minute');
  select * into strict r from public.estado_luz_barrio where barrio_id = 'a';
  assert not r.luz and r.apoyos = 3, 'tres avisos y mayoría cambian a rojo';
  perform public.estado_luz_refrescar(t + interval '3 hours');
  assert not (select luz from public.estado_luz_barrio where barrio_id = 'a'), 'rojo persiste';

  t := t + interval '4 hours';
  insert into public.reportes (created_at, device_id, barrio_id, luz)
    select t, 'recupero-' || n, 'a', true from generate_series(1, 3) n;
  perform public.estado_luz_refrescar(t);
  select * into strict r from public.estado_luz_barrio where barrio_id = 'a';
  assert r.luz and r.apoyos = 3 and r.confirmado_en = t, 'recuperación simétrica';
  perform public.estado_luz_refrescar(t - interval '3 hours');
  assert (select confirmado_en = t from public.estado_luz_barrio where barrio_id = 'a'), 'sin vuelta atrás';
  assert not exists (select 1 from public.estado_luz_barrio where barrio_id = 'b'), 'independiente por barrio';
  assert has_table_privilege('anon','public.estado_luz_barrio','SELECT'), 'lectura pública';
  assert not has_table_privilege('anon','public.estado_luz_barrio','INSERT'), 'sin escrituras públicas';
  assert not has_function_privilege('anon','public.estado_luz_refrescar(timestamptz)','EXECUTE'), 'sin ejecución pública';
end $$;
