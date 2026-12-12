"""Integración en navegador sin Supabase: python pruebas/estado-temporal-navegador.py."""
from base64 import b64decode
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json, os, re
from playwright.sync_api import sync_playwright, expect

RAIZ = Path(__file__).resolve().parents[1]
CONFIG = (RAIZ / "config.js").read_text()
for clave in ("SUPABASE_URL", "SUPABASE_ANON_KEY"):
    CONFIG, n = re.subn(r'(?m)^(\s*' + clave + r'\s*:\s*)"[^"]*"', r'\1""', CONFIG)
    assert n == 1

PUENTE = r"""
window.prueba = {
  cargar(lotes) {
    const f = FEATS[0], ahora = Date.now();
    reports.clear();
    for (const [n, edad, luz, agua, senal_nivel, operadora, prefijo] of lotes) {
      const created_at = new Date(ahora - edad * 60000).toISOString();
      for (let i = 0; i < n; i++) upsert({
        device_id: prefijo + i, barrio_id: f.properties.id,
        luz, agua, senal_nivel, operadora, created_at
      });
    }
    render();
  },
  abrir() { openPopup(FEATS[0]); },
  valor() { return value(AGG[FEATS[0].properties.id]); },
  color() { return layer.getLayers()[0].options.fillColor; },
  id() { return FEATS[0].properties.id; },
  banco(n) {
    const ahora = Date.now();
    reports.clear(); view.hours = 24;
    for (let i = 0; i < n; i++) {
      const id = "b" + i;
      reports.set(id, {
        device_id: id, barrio_id: FEATS[i % FEATS.length].properties.id,
        luz: i % 3 === 0, agua: i % 4 === 0, senal_nivel: i % 3,
        operadora: OPS[i % OPS.length],
        created_at: new Date(ahora - i % 720 * 60000).toISOString()
      });
    }
    for (let i = 0; i < 4; i++) aggregate(ahora);
    const medidas = [];
    for (let i = 0; i < 16; i++) {
      const inicio = performance.now();
      const datos = aggregate(ahora);
      if (Object.values(datos).reduce((s,a) => s + a.n, 0) !== n) throw Error("Recuento incorrecto");
      medidas.push(performance.now() - inicio);
    }
    medidas.sort((a,b) => a-b);
    return { reportes:n, mediana:medidas[8], p95:medidas[15] };
  }
};
"""

class Servidor(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path == "/config.js":
            contenido = CONFIG
        elif self.path == "/app.js":
            codigo, cierre = (RAIZ / "app.js").read_text().rsplit("})();", 1)
            contenido = codigo + PUENTE + "})();" + cierre
        else:
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript; charset=utf-8")
        self.end_headers()
        self.wfile.write(contenido.encode())

PNG = b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=")
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Servidor, directory=str(RAIZ)))
Thread(target=server.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{server.server_port}"

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        context = browser.new_context(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True, accept_downloads=True)
        rechazadas, errores = [], []
        def route(r):
            if r.request.url.startswith(URL + "/"):
                return r.continue_()
            if "tile.openstreetmap.org/" in r.request.url:
                return r.fulfill(body=PNG, content_type="image/png")
            rechazadas.append(r.request.url)
            return r.abort()
        context.route("**/*", route)
        page = context.new_page()
        page.on("pageerror", lambda error: errores.append(str(error)))
        page.clock.install(time=datetime(2026, 12, 12, 12, tzinfo=timezone.utc))
        page.goto(URL, wait_until="networkidle")
        expect(page.locator("#legend")).to_contain_text("estimado")

        tigo, claro = page.locator("[data-op]").nth(1).get_attribute("data-op"), page.locator("[data-op]").nth(2).get_attribute("data-op")
        page.locator("[data-mode=luz]").click()
        page.evaluate("lotes => prueba.cargar(lotes)", [[20,120-0.05,False,True,2,tigo,"viejo"], [5,0,True,False,1,tigo,"nuevo"]])
        assert page.evaluate("prueba.color()") == "#1f9d55"
        page.evaluate("prueba.abrir()")
        expect(page.locator(".leaflet-popup")).to_contain_text("≈ 20%")
        expect(page.locator(".leaflet-popup")).to_contain_text("80% (20/25)")
        print("OK: recuperación verde y recuentos sin ponderar en el mapa")

        page.locator(".leaflet-popup-close-button").click()
        page.locator("#openList").click()
        with page.expect_download() as download:
            page.locator('[data-dl="barrios-geojson"]').click()
        props = next(f["properties"] for f in json.loads(Path(download.value.path()).read_text())["features"] if f["properties"]["barrio_codigo"] == page.evaluate("prueba.id()"))
        assert props["pct_sin_luz"] == 80 and props["reportes"] == 25
        page.keyboard.press("Escape")
        print("OK: exportación GeoJSON conserva el 80% original")

        page.evaluate("lotes => prueba.cargar(lotes)", [[20,119.95,True,True,2,tigo,"viejo"], [5,0,False,False,1,tigo,"nuevo"]])
        assert page.evaluate("prueba.color()") == "#d7263d"
        page.locator("[data-mode=agua]").click()
        assert page.evaluate("prueba.color()") == "#d7263d"
        page.locator("[data-mode=senal]").click()
        page.locator("[data-op]").nth(1).click()
        assert abs(page.evaluate("prueba.valor()") - .4) < .005
        page.locator("[data-op]").nth(2).click()
        assert page.evaluate("prueba.color()") == "#9aa3ad"
        print("OK: nuevo corte en luz y agua, señal intermitente y filtro por operadora")

        page.locator("[data-mode=luz]").click()
        page.evaluate("lotes => prueba.cargar(lotes)", [
            [20,90,False,True,2,tigo,"viejo"],
            [2,0,True,True,2,tigo,"nuevo"],
            [3,40,True,True,2,claro,"otro"],
            [2,35,False,True,2,tigo,"nuevo"],
        ])
        # La actualización anterior no cuenta dos veces ni reemplaza a la más nueva.
        assert abs(page.evaluate("prueba.valor()") - .44) < .03
        page.locator("#win").select_option("0.5")
        assert page.evaluate("prueba.color()") == "#9aa3ad"
        page.locator("#win").select_option("2")
        page.evaluate("lotes => prueba.cargar(lotes)", [[200,100,False,True,2,tigo,"viejo"], [1,0,True,True,2,tigo,"nuevo"]])
        assert page.evaluate("prueba.color()") == "#9aa3ad"
        print("OK: ventana seleccionada, un reporte por dispositivo y gris con uno reciente")

        page.evaluate("lotes => prueba.cargar(lotes)", [[3,47,True,True,2,tigo,"cerca"]])
        assert page.evaluate("prueba.color()") == "#1f9d55"
        page.evaluate("prueba.abrir()")
        page.clock.fast_forward(60_000)
        assert page.evaluate("prueba.color()") == "#9aa3ad"
        expect(page.locator(".leaflet-popup")).to_contain_text("sin evidencia reciente suficiente")
        assert not rechazadas and not errores, (rechazadas, errores)
        print("OK: el reloj deja el barrio gris sin nuevos reportes ni consultas externas")

        # Restaurar el reloj real para medir el tiempo de CPU en Chromium.
        context2 = browser.new_context()
        context2.route("**/*", route)
        bench = context2.new_page()
        bench.goto(URL, wait_until="networkidle")
        cdp = context2.new_cdp_session(bench)
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        for cantidad in (30_000, 80_000):
            print("CPU 4× más lenta:", bench.evaluate("n => prueba.banco(n)", cantidad))
        browser.close()
finally:
    server.shutdown()
