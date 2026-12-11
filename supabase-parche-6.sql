-- =====================================================================
--  PARCHE 6 · Árboles marcados en la calle (aparte del reporte de casa)
--  Correr UNA vez en SQL Editor, DESPUÉS del parche 5. Si la app se sube
--  antes, todo funciona igual: solo no aparecen los árboles marcados.
--
--  El reporte de casa pregunta por un árbol "en tu cuadra" (~100 m).
--  Esto permite marcar cualquier árbol que veas en tu barrio o trayecto,
--  con ubicación EXACTA (~1 m): no es una vivienda y la precisión sirve
--  para esquivarlo y para que la cuadrilla lo encuentre.
--  El device_id NO se publica: así no se puede cruzar la ubicación exacta
--  de un árbol con los reportes de casa del mismo navegador.
-- =====================================================================
begin;

create table if not exists public.arboles (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  device_id   text not null check (char_length(device_id) between 8 and 64),
  lat         double precision not null check (lat between -25.60 and -25.05),
  lng         double precision not null check (lng between -57.85 and -57.35),
  barrio_id   text check (barrio_id is null or barrio_id ~ '^00[0-9]{5}$'),
  arbol       smallint not null check (arbol between 1 and 4),  -- misma escala que reportes.arbol: 1 vereda · 2 un carril · 3 corta el paso · 4 sobre cables
  foto        text check (foto is null or foto ~ '^[0-9a-z/_.-]{10,120}$')  -- mismo bucket "arboles" del parche 5
);
create index if not exists arboles_created_idx on public.arboles (created_at desc);
create index if not exists arboles_device_idx  on public.arboles (device_id, created_at desc);

-- confirmaciones: "sigue ahí" / "ya lo retiraron"
create table if not exists public.arboles_votos (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  arbol_id    bigint not null references public.arboles(id) on delete cascade,
  device_id   text not null check (char_length(device_id) between 8 and 64),
  sigue       boolean not null
);
create index if not exists arboles_votos_idx on public.arboles_votos (arbol_id, created_at desc);
create index if not exists arboles_votos_device_idx on public.arboles_votos (device_id, arbol_id, created_at desc);

-- antiabuso: 1 árbol cada 30 s por dispositivo (se pueden marcar varios en un trayecto),
-- freno general de 300 por minuto, hora del servidor y coordenadas a 5 decimales (~1 m)
create or replace function public.arboles_antes_de_insertar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.arboles where created_at > now() - interval '1 minute') > 300 then
    raise exception 'Demasiados árboles en este momento, probá en un minuto';
  end if;
  if exists (select 1 from public.arboles where device_id = new.device_id and created_at > now() - interval '30 seconds') then
    raise exception 'Esperá medio minuto antes de marcar otro árbol';
  end if;
  new.created_at := now();
  new.lat := round(new.lat::numeric, 5);
  new.lng := round(new.lng::numeric, 5);
  return new;
end $$;
drop trigger if exists arboles_bi on public.arboles;
create trigger arboles_bi before insert on public.arboles for each row execute function public.arboles_antes_de_insertar();

create or replace function public.arboles_votos_antes_de_insertar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.arboles_votos where device_id = new.device_id and arbol_id = new.arbol_id
             and created_at > now() - interval '10 minutes') then
    raise exception 'Ya confirmaste este árbol hace poco';
  end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists arboles_votos_bi on public.arboles_votos;
create trigger arboles_votos_bi before insert on public.arboles_votos for each row execute function public.arboles_votos_antes_de_insertar();

-- permisos: cualquiera lee y agrega; nadie edita ni borra desde la web; lectura sin device_id
alter table public.arboles enable row level security;
alter table public.arboles_votos enable row level security;
drop policy if exists "leer publico" on public.arboles;
create policy "leer publico" on public.arboles for select to anon, authenticated using (true);
drop policy if exists "insertar publico" on public.arboles;
create policy "insertar publico" on public.arboles for insert to anon, authenticated with check (true);
drop policy if exists "leer publico" on public.arboles_votos;
create policy "leer publico" on public.arboles_votos for select to anon, authenticated using (true);
drop policy if exists "insertar publico" on public.arboles_votos;
create policy "insertar publico" on public.arboles_votos for insert to anon, authenticated with check (true);
revoke all on public.arboles, public.arboles_votos from anon, authenticated;
grant insert on public.arboles, public.arboles_votos to anon, authenticated;
grant select (id, created_at, lat, lng, barrio_id, arbol, foto) on public.arboles to anon, authenticated;
grant select (id, created_at, arbol_id, sigue) on public.arboles_votos to anon, authenticated;

commit;
