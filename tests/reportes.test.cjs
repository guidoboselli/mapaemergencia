// Desde la raíz del proyecto, ejecutar node --test tests/*.test.cjs en Linux
// o node --test tests/reportes.test.cjs en cualquier sistema con Node.js 22+.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const fuente = readFileSync(join(__dirname, "..", "app.js"), "utf8");
const ahora = Date.parse("2026-01-20T15:00:00Z");
const hora = 3600_000;

function appLocal() {
  // Salir del cierre en memoria antes de iniciar Leaflet o conectar la interfaz.
  // Las declaraciones de función posteriores ya están disponibles en este punto.
  const inicio = /^var CAPAS =/m;
  assert.match(fuente, inicio, "Actualizar el punto de entrada de las pruebas");
  const codigo = fuente.replace(inicio, "return { current, upsert, view, computeCambios, diffCambios };\n$&");
  return runInNewContext(codigo, {
    window: {
      CONFIG: { DEMO: true },
      L: { map() { throw Error("La prueba no debe iniciar el mapa"); } },
      BARRIOS: { features: [{
        properties: { id: "barrio" },
        geometry: { type: "Polygon", coordinates: [[[0, 0], [0, 0.01], [0.01, 0], [0, 0]]] }
      }] }
    },
    location: { hostname: "localhost" },
    crypto: { randomUUID: () => "prueba" },
    Date: class extends Date { static now() { return ahora; } },
  }, { filename: "app.js", timeout: 2000 });
}

function aviso(device_id, horas, luz, datos = {}) {
  return {
    device_id, barrio_id: "barrio", created_at: new Date(ahora - horas * hora).toISOString(),
    luz, agua: true, senal_nivel: 2, arbol: 0, ...datos
  };
}

test("el filtro de 6 h incluye el límite y deja fuera avisos anteriores", () => {
  const { current, upsert, view } = appLocal();
  for (const h of [1, 6, 8, 10]) upsert(aviso(String(h), h, true));
  view.hours = 6;
  assert.deepEqual(Array.from(current(), r => r.device_id), ["1", "6"]);
  view.hours = 24;
  assert.equal(current().length, 4);
});

test("un aviso más antiguo o sin fecha válida no reemplaza al último del dispositivo", () => {
  const { current, upsert } = appLocal();
  upsert(aviso("a", 1, true));
  upsert(aviso("a", 2, false));
  upsert(aviso("b", 1, false, { created_at: "inválida" }));
  assert.deepEqual(Array.from(current(), r => r.luz), [true]);
});

test("las reposiciones son eventos por dispositivo y se ordenan por fecha", () => {
  const { computeCambios } = appLocal();
  const cambios = computeCambios([
    aviso("a", 1, true), aviso("a", 4, false), aviso("b", 3, true),
    aviso("a", 2, false), aviso("a", 3, true)
  ]);
  assert.deepEqual(Array.from(cambios, c => [c.servicio, c.cambio]), [
    ["luz", "volvio"], ["luz", "se_corto"], ["luz", "volvio"]
  ]);
});

test("dos avisos simultáneos del mismo dispositivo no suman una reposición", () => {
  const { diffCambios } = appLocal();
  assert.equal(diffCambios(aviso("a", 1, false), aviso("a", 1, true)).length, 0);
});

test("los cambios de agua y señal conservan el barrio y la fecha del último aviso", () => {
  const { diffCambios } = appLocal();
  const anterior = aviso("a", 2, true, { agua: false, barrio_id: "anterior" });
  const ultimo = aviso("a", 1, true, { senal_nivel: 1 });
  const cambios = diffCambios(anterior, ultimo);
  assert.deepEqual(Array.from(cambios, c => [c.servicio, c.cambio]), [
    ["agua", "volvio"], ["senal", "empeoro"]
  ]);
  for (const c of cambios) {
    assert.equal(c.barrio_id, ultimo.barrio_id);
    assert.equal(c.created_at, ultimo.created_at);
  }
});
