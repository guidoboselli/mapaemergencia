-- Ejecutar únicamente en una base de pruebas vacía. Fixture mínimo del esquema.
create role anon;
create role authenticated;
create table public.reportes (
  id bigint generated always as identity primary key,
  created_at timestamptz not null,
  device_id text not null,
  barrio_id text,
  luz boolean not null
);
