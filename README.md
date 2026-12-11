# Mapa de emergencia · Asunción

**👉 https://mapaemergencia.org**

Un mapa para saber, entre todos, qué barrios de Asunción siguen sin luz, sin agua o sin señal. Cada vecino cuenta cómo está en su casa y el mapa arma una foto en tiempo real de la ciudad: qué barrios están peor, cuáles se van recuperando y cuánta gente sigue esperando.

Es una **iniciativa ciudadana**: no es un sitio oficial, no tiene fines de lucro y todo lo que hay acá, el código y los datos, es abierto.

---

## Cómo se usa

1. Entrá a **mapaemergencia.org** desde el celular.
2. Tocá **Reportar**, marcá dónde estás y contá si tenés **luz**, **agua** y **señal**. Tarda menos de un minuto y no hace falta registrarse.
3. ¿Ves un **árbol caído**? Tocá **🌳 Árbol caído**, poné el pin justo sobre el árbol y contá si corta la calle o si hay cables. Aparece en el mapa para todos y, si querés, avisás a la Municipalidad por WhatsApp con la ubicación exacta. Cuando lo retiren, abrilo y tocá **Ya lo retiraron**.
4. Cuando algo cambie, por ejemplo que volvió la luz, tocá **Actualizar** y avisalo con un toque. Si tus vecinos reportan cambios, la app te va a preguntar si a vos también te pasó.

Cada barrio se pinta como un semáforo:

- 🔴 **Rojo:** la mayoría de los vecinos no tiene los servicios.
- 🟡 **Amarillo:** situación complicada o mezclada.
- 🟢 **Verde:** la mayoría está bien.
- ⚪ **Gris:** todavía hay pocos reportes. ¡Sumá el tuyo!

Con **Ver todo ▾** (arriba a la izquierda) elegís qué se ve: las zonas pintadas, los reportes de vecinos, los árboles caídos, o nada para ver solo las calles.

En **Barrios** vas a ver el resumen de la ciudad, los barrios más críticos y el **progreso**: cuántos vecinos avisaron que volvió la luz o el agua, hora por hora.

> ⚠️ **Esto no es un servicio de emergencias.** Reportar acá no avisa a nadie. Ante una emergencia, llamá al **911**. Para reclamos de luz, ANDE atiende en el **160**.

## Los datos son de todos

Los reportes son **anónimos**: no pedimos nombre ni teléfono, y la ubicación se guarda aproximada. Los árboles caídos, en cambio, se guardan con ubicación exacta (no son viviendas) y sin ningún dato de quién los marcó. Se publican como **datos abiertos** (licencia CC BY 4.0) para que cualquiera pueda usarlos: vecinos, periodistas, investigadores, ANDE, ESSAP o la Municipalidad.

Desde el mapa, en **Barrios → Datos abiertos**, se descargan en planillas (CSV, se abren en Excel) o en formato de mapa (GeoJSON, para QGIS). También hay una API pública: los detalles están en [TECNICO.md](TECNICO.md).

Son reportes de vecinos, **sin verificar**. Sirven para ver tendencias y ayudar a priorizar, no reemplazan la información oficial.

## Cómo ayudar

- **Reportá y compartí el link** en el grupo de WhatsApp de tu barrio. Un barrio necesita al menos 3 reportes para tomar color.
- **Actualizá tu estado** cuando algo cambie: así sabemos cómo avanza la reposición.
- **¿Sabés programar?** El código es libre (MIT). Proponé mejoras con un *issue* o un *pull request*. Empezá por [TECNICO.md](TECNICO.md).
- **¿Querés hacerlo en otra ciudad?** Está pensado para copiarse: [TECNICO.md](TECNICO.md) explica cómo armarlo en una tarde.

## Contacto

¿Viste un error o tenés una sugerencia? Escribinos en [Issues](https://github.com/guidoboselli/mapaemergencia/issues).
