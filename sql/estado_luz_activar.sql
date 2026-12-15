-- Después de estado_luz.sql. pg_cron ya es un requisito de instalar.sql.
-- Primera carga: solo usa la evidencia de las últimas 2 h. Para importar un
-- estado anterior, ver la reconstrucción opcional en TECNICO.md.
select public.estado_luz_refrescar();
select cron.schedule('estado-luz-barrio', '*/2 * * * *', 'select public.estado_luz_refrescar()');
