# Probar el formulario por pestaña

1. Ejecutá `node pruebas/servir-demo.mjs` y abrí http://127.0.0.1:8080/.
2. Elegí **Luz → Reportar**. Confirmá que solo se pregunta por luz.
3. Tocá **Marcar en el mapa**: los filtros de servicios siguen bloqueados mientras ubicás el pin. Cancelar la selección vuelve al borrador. Cerrar el reporte desbloquea las pestañas.
4. Guardá un reporte de luz y luego uno de agua. Cada uno conserva su propio estado y hora. En **Señal** se exige el estado y la operadora.
5. En **General → Reportar** se mantienen las preguntas de la casa y el flujo separado ya existente para árboles.

Esta propuesta se habilita únicamente en modo prueba. El servidor de prueba fuerza ese modo sin editar `config.js`. Los reportes parciales se guardan en este navegador; se tienen en cuenta en su vista específica, pero no se mezclan con el resumen histórico ni con los porcentajes de General. Una actualización parcial no rellena campos en blanco ni cambia la fecha de otros servicios.

Antes de habilitarlo en producción, acordar cómo guardar y agregar el último estado de cada servicio por separado, validar compatibilidad con reportes completos y agregar pruebas de integración del almacenamiento. No hay cambios de Supabase ni de despliegue en este borrador.