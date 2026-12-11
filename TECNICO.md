# Guía técnica

Todo lo necesario para entender, mejorar o replicar el mapa en otra ciudad. Para la presentación general, ver el [README](README.md).

## Cómo está armado

| Parte | Servicio | Costo aproximado |
|---|---|---|
| Página | Archivos estáticos (HTML + JS, sin frameworks) en Cloudflare, con dominio propio. También funciona en Netlify o GitHub Pages | Gratis (dominio ~10 USD/año) |
| Base de datos | Supabase (Postgres), región São Paulo | Gratis para empezar; con tráfico alto, plan Pro (25 USD/mes por organización + ~10 a 15 USD por proyecto) |
| Mapa base | OpenStreetMap, con respaldo de OSM Humanitario (HOT) | Gratis |
| Barrios | 68 polígonos del INE (Censo 2022), simplificados | — |

### Archivos

- `index.html` y `app.js`: la app completa.
- `config.js`: lo único que hay que editar (claves, textos, teléfonos, operadoras, hora del corte, avisos).
- `barrios.js`: los barrios de Asunción (43 KB). Para otra ciudad, reemplazalo por sus polígonos con propiedades `id`, `nombre`, `pob` y `viv`.
- `terminos.html`: términos y privacidad.
- `supabase.sql`: base de datos completa (tablas, permisos, antiabuso y vistas). Los archivos `supabase-parche-*.sql` son solo para actualizar instalaciones viejas (`supabase-parche-4.sql` agrega los árboles caídos).
- `vendor/`: Leaflet 1.9.4 y supabase-js 2.45.4, incluidos para no depender de otros servidores.
- Íconos y `og.png`: favicon y vista previa al compartir.

## Probar sin instalar nada

Abrí `index.html` con doble clic. Con `SUPABASE_URL` vacío arranca en **modo prueba**: los reportes quedan solo en ese navegador. "Datos de ejemplo" carga datos inventados y "Ver aviso" muestra el aviso de cambios.

## Instalar desde cero (~30 min)

1. **Supabase:** creá un proyecto en São Paulo. En **SQL Editor**, pegá todo `supabase.sql` y tocá **Run**.
2. **Claves:** en **Project Settings → API Keys**, copiá la *Project URL* y la clave **anon** (legacy, empieza con `eyJ…`) en `config.js`. La clave anon es pública por diseño: la seguridad está en las reglas de `supabase.sql`.
3. **Publicar:** en Cloudflare, **Workers & Pages → Create application → Upload your static files**, y arrastrá la carpeta. Conectá tu dominio en **Settings → Domains & Routes → Custom domain**.
4. **Ajustar** en `config.js`: hora de inicio del corte, teléfonos útiles, operadoras, colores y enlace al repo.

## Datos abiertos y API

Descargas desde la app (Barrios → Datos abiertos): resumen por barrio (CSV/GeoJSON), todos los reportes (CSV/GeoJSON) y cambios de estado de las últimas 24 h (CSV). Los CSV usan `;` y UTF-8, para Excel en español.

API REST (Power BI, Python, R, Excel → Datos → Desde web), con el encabezado `apikey: <SUPABASE_ANON_KEY de config.js>`:

```
GET https://whllvpsufbhwyethggkf.supabase.co/rest/v1/reportes?select=id,created_at,device_id,lat,lng,barrio_id,luz,agua,senal,senal_nivel,operadora,sin_luz_desde,recorte&order=created_at.desc
GET https://whllvpsufbhwyethggkf.supabase.co/rest/v1/ultimos?select=*
GET https://whllvpsufbhwyethggkf.supabase.co/rest/v1/cambios?select=*
GET https://whllvpsufbhwyethggkf.supabase.co/rest/v1/estadisticas
GET https://whllvpsufbhwyethggkf.supabase.co/rest/v1/arboles?select=id,created_at,lat,lng,barrio_id,bloquea,cables
GET https://whllvpsufbhwyethggkf.supabase.co/rest/v1/arboles_votos?select=arbol_id,sigue,created_at
```

En `reportes`, pedí las columnas por nombre: `select=*` falla porque incluye la columna privada de comentarios. Admite filtros (`&barrio_id=eq.0000067`, `&created_at=gte.2026-12-11T00:00:00Z`) y devuelve 1000 filas por pedido. Para más, usá el encabezado `Range: 1000-1999`.

**Campos de `reportes`:** `created_at` (UTC), `lat` y `lng` (redondeados a ~100 m), `barrio_id` (código INE), `luz`, `agua`, `senal` (tiene algo de señal), `senal_nivel` (0 sin · 1 va y viene · 2 buena), `operadora`, `sin_luz_desde` (inicio del corte general, si sigue sin luz desde entonces), `recorte` (volvió la luz y se cortó otra vez) y `device_id` (identificador aleatorio del navegador). Los comentarios **no son públicos**.

**Campos de `arboles`:** `lat` y `lng` exactos (5 decimales, ~1 m: un árbol no es una vivienda y hace falta precisión para esquivarlo o retirarlo), `barrio_id`, `bloquea` (0 no corta el paso · 1 corta parte · 2 corta toda la calle) y `cables` (hay cables caídos o tocados). **`arboles_votos`:** confirmaciones de vecinos (`sigue` = sigue ahí / ya lo retiraron). En estas dos tablas el `device_id` **no es público**, para que la ubicación exacta de un árbol no se pueda cruzar con los reportes de una casa. La app oculta un árbol si la última novedad es «ya lo retiraron» o si nadie lo confirmó en 7 días.

**`ultimos`:** el último reporte de cada dispositivo en 24 h. **`cambios`:** transiciones entre reportes del mismo dispositivo (volvió o se cortó la luz y el agua; mejoró o empeoró la señal), de las últimas 48 h.

## Cómo se calcula el semáforo

- Cuenta solo el **último reporte de cada dispositivo** dentro del período elegido: 30 min, 1 h, 3 h (por defecto), 6 h, 12 h o 24 h.
- Problemas de señal = (sin señal + ½ × va y viene) / reportes.
- Índice crítico = 50% × sin luz + 35% × sin agua + 15% × problemas de señal.
- Umbrales: 60% o más es rojo, de 30% a 59% es amarillo, menos de 30% es verde. Con menos de 3 reportes, el barrio queda gris.

## Privacidad y antiabuso

- Sin registro, sin nombre ni teléfono. La ubicación se redondea en la base y la hora la pone el servidor.
- Comentarios privados: solo los ven los organizadores.
- Árboles: 1 cada 30 s por dispositivo (se pueden marcar varios en una cuadra), freno general de 300 por minuto y 1 confirmación por árbol cada 10 min. Al marcar, la app avisa si ya hay otro árbol a menos de 25 m para confirmarlo en vez de duplicarlo.
- Límite de 1 reporte por minuto por dispositivo (la app encola los toques rápidos) y un freno general si entran más de 400 reportes por minuto.
- Desde la web nadie puede editar ni borrar. La moderación se hace en Supabase → Table Editor.

## Lecciones de escala (aprendidas en vivo)

Con unas 2000 personas en una tarde, la base se cayó. Lo que lo resolvió:

- **No usar el canal "en tiempo real" de Supabase con miles de usuarios.** Por cada reporte que entra, la base hace un chequeo por cada persona conectada. La app usa **modo liviano** (`TIEMPO_REAL: false`): cada navegador pide solo los reportes nuevos una vez por minuto.
- **No quedarse en la máquina más chica:** un proyecto que viene del plan gratis queda en Nano. Para este tráfico conviene, como mínimo, Small.
- **Aviso automático** si la base no responde, con reintentos escalonados para no golpearla todos a la vez al volver.
- La página (archivos estáticos en Cloudflare) nunca fue el problema: las visitas a archivos estáticos son gratis e ilimitadas.

## Contribuir

No hay que compilar nada: son archivos planos. Abrí un *issue* o mandá un *pull request*. Si cambiás la base, actualizá `supabase.sql` y agregá un `supabase-parche-N.sql` para quienes ya la tienen instalada.

Licencias: código MIT · datos CC BY 4.0 · barrios INE, Censo 2022 · mapa © OpenStreetMap.
