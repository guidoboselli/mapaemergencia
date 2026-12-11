# Mapa de emergencia · Asunción

**🌐 Sitio en vivo: https://mapaemergencia.org**

> Iniciativa ciudadana independiente. No es un sitio oficial del gobierno, la Municipalidad, ANDE ni ESSAP.
> Código: https://github.com/guidoboselli/mapaemergencia

Mapa colaborativo en tiempo real. Los vecinos marcan su ubicación y responden si tienen **luz** y **agua**, y cómo está su **señal de celular** (buena, va y viene, o sin señal) con su operadora: Tigo, Personal o Claro. Cada uno de los 316 barrios de Asunción y Gran Asunción (los 68 de Asunción más los de Lambaré, Fernando de la Mora, San Lorenzo, Luque, Mariano Roque Alonso, Villa Elisa, Ñemby, San Antonio, Limpio y Capiatá) se pinta como un semáforo:

- **Rojo:** crítico.
- **Amarillo:** complicado.
- **Verde:** mayormente bien.
- **Gris:** todavía hay menos de 3 reportes.

Los datos son abiertos y se pueden descargar.

## Qué incluye

- **Reporte en un minuto:** ubicación (GPS o tocando el mapa), luz, desde cuándo sin luz, agua, señal (buena / va y viene / sin señal), operadora y un comentario opcional.
- **Actualización rápida:** con un toque se avisa "volvió la luz", "se cortó el agua", "volvió la señal" o "sigo igual". Cuenta solo el último estado de cada vecino.
- **Funciona con señal intermitente:** si no hay conexión, el reporte se guarda en el teléfono y se envía solo cuando vuelve la señal.
- **Semáforo por barrio:** estado general o un servicio a la vez, con filtro por operadora y cuántos siguen sin luz desde el corte general o tuvieron cortes de nuevo.
- **Contador:** horas desde el inicio del corte general (se configura en `config.js`).
- **Puntos de ayuda (desactivado por ahora, se activa con `PUNTOS_AYUDA: true` en `config.js`):** locales y vecinos cargan lo que ofrecen (internet/Starlink, carga de celulares, agua, comida, baño, refugio). Los demás confirman "sigue activo" o "ya no está"; un punto sin confirmar en 48 h desaparece del mapa.
- **Contadores en vivo:** vecinos que reportaron y reportes de la última hora, para mostrar tracción.
- **Info útil:** teléfonos de emergencia, ANDE, ESSAP y Municipalidad, más consejos de seguridad. Todo se edita en `config.js`.
- **Datos abiertos:** descargas en CSV y GeoJSON, más API pública.

## Dónde se aloja

| Parte | Servicio | Costo |
|---|---|---|
| Página web | Cloudflare (Workers, archivos estáticos) con el dominio mapaemergencia.org. También funciona en Netlify o GitHub Pages | Gratis (dominio ~10 USD/año) |
| Base de datos y tiempo real | Supabase (São Paulo) | Gratis (200 conexiones en vivo); en plan Pro, ~10 USD/mes por proyecto y 500 conexiones |
| Código | Repositorio público en GitHub | Gratis |

## 1. Probar (sin publicar nada)

Abrí `index.html` con doble clic en la computadora. Arranca en **modo prueba**: los reportes se guardan solo en ese navegador. Tocá **"Datos de ejemplo"** para ver el semáforo con datos inventados, y **"Borrar"** para limpiarlos.

Para probarlo en el celular con GPS real, el GPS exige HTTPS. Lo más rápido es arrastrar la carpeta a **https://app.netlify.com/drop**. Te da un link aleatorio que nadie conoce y que sigue en modo prueba.

## 2. Activar la base de datos (Supabase, gratis, ~5 min)

1. Creá una cuenta en https://supabase.com y hacé clic en **New project**. Elegí la región **São Paulo**, que es la más cercana.
2. Entrá en **SQL Editor → New query**, pegá todo el contenido de `supabase.sql` y tocá **Run**.
3. En **Project Settings → API**, copiá la **Project URL** y la clave **anon public**.
4. Pegá esos dos valores en `config.js`.
5. Publicá la carpeta: en Cloudflare, **Workers & Pages → Create application → Upload your static files** (o en Netlify Drop). Listo: está en vivo.

> **¿Ya tenías la base creada?** Volvé a correr todo `supabase.sql`: se puede correr más de una vez, y así la base acepta los barrios de Gran Asunción. Mientras no lo corras, la app igual funciona: guarda esos reportes sin barrio y los ubica por sus coordenadas.

> La clave `anon` es pública por diseño. La seguridad está en `supabase.sql`: cualquiera puede **leer** y **agregar** reportes, pero nadie puede editar ni borrar desde la web.

## Lanzamiento: que arranque con datos reales

Un mapa vacío no convence a nadie. Antes de difundirlo:

1. **Sembrar con gente real:** 20 o 30 conocidos de distintos barrios reportan su situación el mismo día. Con 3 reportes, un barrio ya toma color.
2. **Cargar 5 a 10 puntos de ayuda verificados:** locales con Starlink, parroquias, clubes. Llamalos antes para confirmar.
3. **Difundir barrio por barrio:** grupos de WhatsApp vecinales, comisiones vecinales y parroquias. Ayudan el botón **Compartir** de arriba a la derecha y el de WhatsApp que aparece después de cada reporte.
4. **Mostrarlo a quienes deciden:** prensa local, Municipalidad y SEN. El resumen por barrio en CSV es lo que más les sirve.

Mientras haya menos de 25 vecinos, el contador dice "¡Sumate!" en lugar de mostrar números chicos.

## 3. Datos abiertos

**Desde la web:** abrí **Barrios** (pantalla Resumen) y bajá hasta **Datos abiertos**. Ahí se descargan:

| Archivo | Contenido |
|---|---|
| Resumen por barrio (CSV) | Una fila por barrio con estos datos: ciudad, población (Censo 2022; por ahora solo en Asunción), reportes, % sin luz, % sin agua, % sin señal, señal por operadora, índice crítico y estado |
| Barrios con estado (GeoJSON) | Lo mismo, con los polígonos, para QGIS o ArcGIS |
| Todos los reportes (CSV / GeoJSON) | El historial completo, un reporte por fila |
| Puntos de ayuda (CSV / GeoJSON) | Cada punto con lo que ofrece, su estado actual y sus confirmaciones |

Los CSV usan `;` y UTF-8, así que se abren directo en Excel en español.

**Por API (Power BI, Python, R, Excel → Datos → Desde web):**

```
GET https://whllvpsufbhwyethggkf.supabase.co/rest/v1/reportes?select=*&order=created_at.desc
GET https://whllvpsufbhwyethggkf.supabase.co/rest/v1/puntos?select=*
GET https://whllvpsufbhwyethggkf.supabase.co/rest/v1/estadisticas
Header: apikey: (la clave SUPABASE_ANON_KEY que está en config.js; es pública)
```

Admite filtros, por ejemplo `&barrio_id=eq.0000067` o `&created_at=gte.2026-12-11T00:00:00Z`. Devuelve 1000 filas por pedido: para más, usá el encabezado `Range: 1000-1999`.

**Campos:** `created_at` (UTC), `lat` / `lng` (redondeados a ~100 m), `barrio_id` (código INE de 7 dígitos: departamento, distrito y barrio; Asunción empieza con `00` y Central con `11`. Los reportes de fuera de Asunción anteriores a sumar Gran Asunción lo tienen vacío: ubicalos por `lat` / `lng`, o usá las descargas de la web, que ya lo completan), `luz`, `agua`, `senal` (tiene algo de señal), `senal_nivel` (0 sin · 1 va y viene · 2 buena), `operadora`, `sin_luz_desde` (inicio del corte general, si sigue sin luz desde entonces), `recorte` (volvió la luz y se cortó otra vez), `nota`, `device_id` (identificador aleatorio y anónimo del navegador).

**Importante:** son reportes de vecinos, anónimos y no verificados. Sirven para ver tendencias y priorizar, no reemplazan la información oficial de ANDE o ESSAP.

**Licencia de los datos:** CC BY 4.0. Límites de barrios: INE, Censo 2022.

## Cómo se calcula el semáforo

- Cuenta solo el **último reporte de cada dispositivo** dentro del período elegido: 3, 6, 12 o 24 horas.
- Problemas de señal = (sin señal + ½ × va y viene) / reportes.
- Índice crítico = 50% × (sin luz) + 35% × (sin agua) + 15% × (problemas de señal).
- Umbrales: 60% o más es rojo, de 30% a 59% es amarillo, menos de 30% es verde.
- Con menos de 3 reportes, el barrio queda en gris.
- Los filtros **Luz**, **Agua** y **Señal** (con filtro por operadora) pintan cada indicador por separado.

Podés ajustar el mínimo de reportes y las operadoras en `config.js`.

## Señal intermitente

Si al enviar no hay conexión, el reporte queda guardado en el teléfono. Se reenvía solo cuando vuelve la señal: cada 30 segundos y al reconectar.

La app pesa ~350 KB la primera vez. Después, el navegador la guarda en caché.

No se pregunta por 3G/4G ni por barritas, porque la gente no lo sabe con certeza y varía de un teléfono a otro. "Va y viene" capta lo que importa.

## Privacidad y antiabuso

- No se piden nombre ni teléfono, y la ubicación se guarda redondeada.
- Cada dispositivo puede reportar como máximo 1 vez por minuto (la app encola los toques rápidos y los manda juntos).
- La hora la pone el servidor.
- Los comentarios tienen un máximo de 140 caracteres y se muestran escapados (no se puede inyectar código).
- **Moderación:** si alguien carga basura, borrala en Supabase → Table Editor → `reportes`.

## Cómo contribuir

El proyecto es abierto: cualquiera puede proponer mejoras.

- Abrí un *issue* con la idea o el problema.
- Hacé un *fork*, cambiá lo que quieras y mandá un *pull request*.
- No hace falta compilar nada: son archivos HTML y JS planos. Para probar, abrí `index.html` en el navegador.
- Si cambiás la base de datos, actualizá `supabase.sql`.

## Archivos

- `index.html` y `app.js`: la app, sin frameworks y liviana para datos móviles.
- `config.js`: lo único que tenés que editar.
- `barrios.js`: los 316 barrios de Asunción y Gran Asunción, simplificados (210 KB, ~40 KB comprimido). Fuente: INE, cartografía censal 2022. Los vecinos comparten exactamente el mismo borde, sin huecos ni superposiciones. Los nombres de Central son los del INE, con tildes agregadas a las palabras en castellano más comunes.
- `herramientas/generar-barrios.js`: regenera `barrios.js` desde los GeoJSON del INE (cómo usarlo, al principio del archivo). Ahí se eligen las ciudades y cuánto se simplifica.
- `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-512.png`, `og.png`: ícono y vista previa al compartir el link.
- `vendor/`: Leaflet 1.9.4 y supabase-js 2.45.4, incluidos para no depender de otros servidores.
- `supabase.sql`: tablas de reportes y puntos de ayuda, permisos, antiabuso, vistas (`ultimos`, `estadisticas`) y tiempo real.

El fondo del mapa usa teselas de © OpenStreetMap, con respaldo de OSM Humanitario (HOT). El código es libre (MIT).

## Contacto

¿Encontraste un error, un dato equivocado o tenés una idea? Abrí un *issue* en https://github.com/guidoboselli/mapaemergencia/issues.
