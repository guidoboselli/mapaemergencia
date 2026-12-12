# Actualizaciones

Cambios del mapa, de lo más nuevo a lo más viejo.

## v2.0 · 12/12/2026
Primeras 24 horas después del lanzamiento. El repositorio pasa a mostrar el estado actual: la base completa está en `sql/instalar.sql` y las consultas en `sql/consultas/`. Los parches anteriores quedan en el historial.

- **Informe en vivo:** sección "Por ciudad" y rankings de barrios que incluyen el Gran Asunción. Los reportes que se habían guardado sin barrio quedaron ubicados en el suyo.
- Info: sin novedades (están en el Resumen) y con links al informe en vivo y al panel técnico.
- **Panel técnico** (`/panel.html`): uso del sitio y datos técnicos, separados del informe en vivo. El informe público queda enfocado en la situación de los vecinos.
- Resumen: una línea con el % sin señal de cada operadora.
- **Informe en vivo:** señal por operadora (Tigo, Personal, Claro): qué parte de cada una tiene señal buena, va y viene o no tiene.
- **Resumen renovado, más simple:** el período elegido se ve y se cambia desde ahí, gráficos de luz, agua y señal, cifras por ciudad con barras (al tocar una, el mapa va a esa ciudad), los 5 barrios más críticos y un buscador para encontrar el tuyo. Las descargas quedan plegadas al final. La evolución, las operadoras y el detalle de árboles quedaron en el informe en vivo.
- Info: se sacaron los links automáticos que algunos celulares agregaban a los nombres de ciudades.
- **Gran Asunción:** más de 4 de cada 10 reportes llegaban de fuera de Asunción, así que se sumaron 221 barrios de 9 ciudades (Lambaré, Fernando de la Mora, Villa Elisa, Luque, San Lorenzo, Ñemby, Mariano Roque Alonso, San Antonio y Capiatá), con los límites de cada ciudad. Los reportes que ya se habían hecho en esas zonas se ubican solos en su barrio.
- **Árboles caídos:** en todo el sitio se cuentan los puntos confirmados por 2 o más vecinos. Los reportes sin depurar quedan como dato secundario.
- **Más liviano:** el mapa carga y se actualiza más rápido, y le pide mucho menos a la base de datos.
- El botón "Barrios" pasó a llamarse "Resumen". Las actualizaciones de estado se cuentan aparte de los vecinos.

## v1.x · 11/12/2026
- **Informe en vivo** (`/informe.html`): cifras, evolución por hora, rankings de barrios y uso del sitio. Se actualiza solo cada 5 minutos.
- **Capas:** Barrios, Puntos, Árboles y Ayuda se prenden y apagan por separado.
- **Árboles caídos:** nivel de urgencia, foto opcional y ubicación propia del árbol (en tu cuadra o en otro lugar).
- **Aviso al volver:** si ya reportaste, el mapa te pregunta si cambió algo.
- Período por defecto: últimas 2 horas.

## Diciembre 2026
- Lanzamiento: reportes de luz, agua y señal por barrio de Asunción, semáforo por barrio, datos abiertos y código abierto.
