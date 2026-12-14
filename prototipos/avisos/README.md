# Avisos meteorológicos en el Mapa de emergencia · prototipo local

Esta copia usa avisos ficticios y no se conecta a Supabase. La web pública y sus archivos no cambian. Esta vista muestra únicamente el panel de avisos, sin cargar el mapa de producción. Por defecto, «Simular notificación» muestra un mensaje dentro del mapa, no una notificación del sistema.

## Probar en el entorno local

1. Desde el repositorio, entrá a `prototipos/avisos`. Necesitás Node.js 22 o superior.
2. Ejecutá:
   ```powershell
   npm ci --ignore-scripts
   npm start
   ```
3. Abrí **http://127.0.0.1:8080/**. Tocá **Abrir avisos del tiempo**.
4. Verificá que cada ejemplo muestra el fenómeno, la zona, la hora de vencimiento y la etiqueta **PRUEBA**. Hay ejemplos de más de un departamento porque la suscripción es nacional.
5. Tocá **Activar avisos → Simular notificación**. Recargá: la simulación se conserva en ese navegador. Tocá **Desactivar avisos** y confirmá que se puede volver a activar.
6. **Cómo instalar el mapa** abre la ayuda de tu dispositivo. En Chrome, cuando el navegador habilita el diálogo, ese botón puede abrirlo. En iPhone, abrí el mapa en Safari: **Compartir → Agregar a la pantalla de inicio → Agregar**; si aparece **Abrir como app web**, dejalo activado. Para probar push, después abrí el mapa desde el ícono.

Para ejecutar las pruebas del lector CAP, del servidor y del service worker: `npm test`. Para las pruebas de navegador, instalá Playwright y Chromium en un entorno de prueba y ejecutá `node avisos-local/prueba-navegador.cjs` con el módulo `playwright` disponible; se puede indicar `CHROMIUM_PATH` para usar un Chromium ya instalado. El prototipo no toca las tablas actuales del mapa ni requiere credenciales de Supabase.

## Prueba opcional de push en el sistema

En PowerShell, antes de iniciar el servidor, ejecutá:

```powershell
$env:AVISOS_PUSH_PRUEBA = '1'
npm start
```

En un navegador compatible, abrí **Avisos → Activar avisos → Permitir → Enviar push ficticio a este dispositivo**. El envío requiere acceso a Internet desde el servidor para llegar al proveedor de notificaciones. Esperá 15 segundos entre pruebas. Un «aceptado» del proveedor no garantiza que el dispositivo lo muestre; revisá la pantalla de notificaciones.

La copia guarda las suscripciones y claves de prueba solo en memoria. Reiniciar el servidor las descarta y puede requerir volver a activar. La demo no tiene ruta para difundir a todos: solo permite un push ficticio, iniciado a mano, a la suscripción de esa sesión. No compartas este servidor fuera de una red de prueba.

### Probar desde un teléfono real

La dirección `127.0.0.1` del PC no funciona desde el teléfono. Hace falta una dirección HTTPS que el teléfono pueda alcanzar y cuyo certificado ya confíe. Si ya tenés un certificado para ese nombre o IP, podés iniciar la copia en tu red privada:

```powershell
$env:AVISOS_HOST = '0.0.0.0'
$env:AVISOS_TLS_CERT = 'C:\certs\mapa.pem'
$env:AVISOS_TLS_KEY = 'C:\certs\mapa-key.pem'
$env:AVISOS_PUSH_PRUEBA = '1'
npm start
```

Abrí en el teléfono la dirección que coincide con el certificado, con puerto **8080**. No uses un certificado sin confianza ni desactives protecciones. En iPhone, el push web necesita iOS 16.4 o posterior y abrir la app desde su ícono. En Android, el navegador compatible puede permitir Web Push sin instalar; la instalación queda disponible como atajo. No se necesita App Store ni Play Store.

## Qué está probado y qué falta

- El prototipo usa un lector del formato CAP con avisos, actualizaciones, cancelaciones, vencimientos y duplicados. Los mensajes de prueba se generan en local.
- Se probaron el panel, el guiado móvil, el flujo con consentimiento, el aviso ficticio y la baja. El transporte push se simuló en las pruebas automatizadas; aún queda probar la entrega real en iPhone y Android.
- Antes de habilitar avisos reales: comparar la fuente CAP de DINAC-DMH con la página oficial durante varios eventos, validar autenticidad, zonas, vigencia, cancelaciones, frecuencia y demora. Si la fuente falla o no se puede validar, mostrar indisponibilidad y no generar avisos.
- La versión pública necesitará almacenamiento propio para suscripciones y control de duplicados, un proceso de ingesta, claves VAPID protegidas, reintentos y monitoreo. Puede hacerse en un servicio separado o con tablas nuevas y aisladas. No requiere editar las tablas actuales del mapa.
- La vista se sirve únicamente con el servidor local incluido. `preview.html.in` no reemplaza el `index.html` público.
