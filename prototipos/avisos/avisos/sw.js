"use strict";
self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("push", (event) => {
  let p;
  try { p = event.data?.json(); } catch { return; }
  // Copia de prueba: nunca reproduce avisos reales.
  if (p?.type !== "mapa-test" || typeof p.body !== "string") return;
  event.waitUntil(self.registration.showNotification("PRUEBA · Mapa de emergencia", {
    body:p.body.slice(0,240), icon:"/icon-192.png", tag:"mapa-avisos-prueba"
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = new URL("/#avisos",self.location.origin);
    const pages = await self.clients.matchAll({type:"window", includeUncontrolled:true});
    const map = pages.find(c => new URL(c.url).pathname === "/");
    if (map) { await map.navigate(url.href); return map.focus(); }
    return self.clients.openWindow(url.href);
  })());
});
