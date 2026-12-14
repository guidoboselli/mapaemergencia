# Probar reportes de inundación

Esta rama incluye el borrador de formularios por pestaña (#21). Solo se activa con el modo prueba del proyecto.

1. Ejecutar `node pruebas/servir-demo.mjs`. Abrir http://127.0.0.1:8080/ y elegir **Inundación → Reportar**.
2. Elegir **Barrio inundado**, usar el GPS como referencia o tocar dentro del barrio, confirmar y guardar. El sombreado azul es una referencia del barrio, no un perímetro de inundación verificado.
3. Elegir **Calle inundada** o **Paso bloqueado por inundación**. Marcar A y B en el mapa, o mover el mapa bajo el pin y confirmar cada extremo. Mientras se elige B sigue visible el trazo provisional. Revisar la línea y confirmar el tramo antes de guardar.
4. Ambos tramos aparecen en azul. La calle lleva una onda y el paso bloqueado, un triángulo rojo. Ocultar los ejemplos permite observar solo los reportes locales.

No se suben reportes, ni la ubicación GPS, ni se notifica a terceros. La demostración guarda únicamente el ID del barrio elegido o los extremos señalados, en el navegador. Los ejemplos no representan calles bloqueadas reales. Una calle sin marcas no se considera habilitada.

Antes de activar en producción: acordar almacenamiento, visibilidad y expiración; validar el dato de dónde empieza/termina el tramo; distinguir reportes vecinales, verificados y oficiales. Este prototipo no genera cierres de tránsito ni se conecta a Waze.