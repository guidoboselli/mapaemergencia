-- Estado de luz compartido. Ejecutar primero en una base de prueba.
-- No cambia la tabla de reportes ni los porcentajes del mapa.
begin;

create table if not exists public.estado_luz_barrio (
  barrio_id text primary key,
  luz boolean not null,
  apoyos integer not null check (apoyos >= 3),
  confirmado_en timestamptz not null
);
alter table public.estado_luz_barrio enable row level security;
revoke all on public.estado_luz_barrio from public, anon, authenticated;
grant select on public.estado_luz_barrio to anon, authenticated;
drop policy if exists estado_luz_lectura on public.estado_luz_barrio;
create policy estado_luz_lectura on public.estado_luz_barrio
  for select to anon, authenticated using (true);

-- Solo para el mantenedor y pg_cron. El corte como parámetro permite pruebas
-- controladas y reconstruir una historia inicial sin tocar los reportes.
create or replace function public.estado_luz_refrescar(corte timestamptz default now())
returns void language plpgsql set search_path = '' as $$
begin
  if not pg_try_advisory_xact_lock(7342023) then return; end if;
  with ultimos as (
    select distinct on (r.device_id) r.barrio_id, r.luz, r.created_at
    from public.reportes r
    where r.created_at > corte - interval '2 hours' and r.created_at <= corte
    order by r.device_id, r.created_at desc, r.id desc
  ), votos as (
    select u.barrio_id,
      count(*) filter (where u.luz)::int as con_luz,
      count(*) filter (where not u.luz)::int as sin_luz,
      max(u.created_at) filter (where u.luz) as ultima_luz,
      max(u.created_at) filter (where not u.luz) as ultimo_corte,
      case when e.barrio_id is null then 6 else 3 end as minimo
    from ultimos u
    left join public.estado_luz_barrio e using (barrio_id)
    where u.barrio_id is not null
      and (e.confirmado_en is null or u.created_at > e.confirmado_en)
    group by u.barrio_id, e.barrio_id
  )
  insert into public.estado_luz_barrio as e (barrio_id, luz, apoyos, confirmado_en)
  select barrio_id, con_luz > sin_luz,
    greatest(con_luz, sin_luz),
    case when con_luz > sin_luz then ultima_luz else ultimo_corte end
  from votos
  where con_luz <> sin_luz and greatest(con_luz, sin_luz) >= minimo
  on conflict (barrio_id) do update set
    luz = excluded.luz, apoyos = excluded.apoyos, confirmado_en = excluded.confirmado_en
  where e.confirmado_en < excluded.confirmado_en;
end $$;
revoke all on function public.estado_luz_refrescar(timestamptz) from public, anon, authenticated;

commit;
