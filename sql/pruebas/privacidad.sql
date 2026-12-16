-- Prueba de regresión después de instalar.sql en una base local de pruebas.
-- Ejecutar con psql -X -v ON_ERROR_STOP=1 -f sql/pruebas/privacidad.sql
-- Consulta solo el catálogo. No lee filas de usuarios ni modifica permisos.
-- Si cambia el contrato de lectura, revisar también las consultas del cliente.
do $prueba$
declare
  contrato record;
  rol name;
  visibles text[];
begin
  for contrato in
    select * from (values
      ('public.reportes'::regclass, array[
        'id', 'created_at', 'device_id', 'lat', 'lng', 'barrio_id', 'luz', 'agua',
        'senal', 'senal_nivel', 'operadora', 'sin_luz_desde', 'recorte', 'arbol',
        'foto', 'arbol_lat', 'arbol_lng'
      ]),
      ('public.visitas'::regclass, array[]::text[]),
      ('public.arboles'::regclass, array[
        'id', 'created_at', 'device_id', 'lat', 'lng', 'nivel', 'levantado', 'foto', 'barrio_id'
      ]),
      ('public.arboles_votos'::regclass, array['zona', 'sigue', 'device_id', 'created_at', 'foto'])
    ) as lista(tabla, permitidas)
  loop
    if not exists (
      select 1 from pg_catalog.pg_class where oid = contrato.tabla and relrowsecurity
    ) then
      raise exception 'Falta seguridad por filas en %', contrato.tabla;
    end if;

    foreach rol in array array['anon', 'authenticated'] loop
      -- Incluye permisos de tabla, de columna y heredados por cada rol.
      select coalesce(array_agg(a.attname::text order by a.attnum), array[]::text[])
        into visibles
        from pg_catalog.pg_attribute a
       where a.attrelid = contrato.tabla and a.attnum > 0 and not a.attisdropped
         and pg_catalog.has_column_privilege(rol, a.attrelid, a.attnum, 'SELECT');

      if not (visibles <@ contrato.permitidas and contrato.permitidas <@ visibles) then
        raise exception 'Revisar columnas de lectura de % en %', rol, contrato.tabla
          using detail = format('Esperadas %s. Habilitadas %s.', contrato.permitidas, visibles);
      end if;
    end loop;
  end loop;
end
$prueba$;
