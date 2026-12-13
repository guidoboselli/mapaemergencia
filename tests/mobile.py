"""Con python -m http.server 3000 activo, ejecutar python tests/mobile.py.
Requiere pip install playwright y playwright install chromium o Chromium del sistema.
"""
import shutil
from datetime import datetime, timezone
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


def probar(browser, ancho, alto, red, oscuro=False):
    page = browser.new_page(
        viewport={"width": ancho, "height": alto},
        is_mobile=ancho < 900, has_touch=True,
        color_scheme="dark" if oscuro else "light",
        geolocation={"latitude": -25.314, "longitude": -57.551, "accuracy": 189},
        permissions=["geolocation"],
    )
    errores, calles, pendientes = [], [], []
    page.on("pageerror", lambda e: errores.append(str(e)))

    cambios = []
    ahora = datetime.now(timezone.utc).isoformat()

    def interceptar(route):
        url = urlparse(route.request.url)
        if url.hostname == "localhost":
            if url.path.endswith("/app.js"):
                original = route.fetch()
                return route.fulfill(response=original, body="L.Map.addInitHook(function(){window.testMap=this});\n" + original.text())
            return route.continue_()
        if url.hostname.endswith(".supabase.co"):
            if ancho == 360 and url.path.endswith("/reportes") and route.request.method == "GET":
                pendientes.append(route)
                return
            if ancho == 320 and url.path.endswith("/reportes"):
                reportes = [dict(device_id=str(i), barrio_id="11031018", lat=-25.314, lng=-57.551,
                                 luz=i >= 18, agua=i >= 8, senal_nivel=0 if i < 3 else 1 if i < 9 else 2,
                                 operadora=["Tigo", "Personal", "Claro"][i % 3], recorte=i < 5,
                                 arbol=4 if i < 2 else 0, created_at=ahora) for i in range(24)]
                return route.fulfill(json=reportes, headers={"Access-Control-Allow-Origin": "*"})
            if ancho == 320 and url.path.endswith("/cambios_rapidos") and route.request.method == "POST":
                cambios.append(route)
                return
            if ancho == 390 and url.path.endswith("/puntos"):
                puntos = [dict(id=i, nombre=f"Lugar {i}", lat=-25.30, lng=-57.60 + i * .003,
                               tipos=["agua"], created_at=datetime.now(timezone.utc).isoformat())
                          for i in range(3)]
                return route.fulfill(json=puntos, headers={"Access-Control-Allow-Origin": "*"})
            return route.fulfill(json={} if "estadisticas" in url.path else [],
                                 headers={"Access-Control-Allow-Origin": "*"})
        if "tile.openstreetmap" in url.hostname:
            calles.append(url.path)
            return route.fulfill(content_type="image/svg+xml",
                                 body='<svg xmlns="http://www.w3.org/2000/svg"/>')
        route.abort()

    page.route("**/*", interceptar)
    page.add_init_script(f"""Object.defineProperty(navigator, 'connection',
        {{value: {{effectiveType: '{red}'}}}})""")
    page.goto("http://localhost:3000/")
    buscar = page.locator
    capas = buscar("#openLayers")
    boton = buscar(".soloMovil" if ancho < 900 else ".calles")
    panel = buscar("#sheetLayers")
    if ancho < 900:
        expect(capas).to_be_visible()
        assert buscar("#top").bounding_box()["height"] <= 60
        assert page.evaluate("""() => {
            const map = window.testMap, b = L.geoJSON(window.BARRIOS).getBounds(), nw = map.latLngToContainerPoint(b.getNorthWest()),
                  se = map.latLngToContainerPoint(b.getSouthEast());
            return nw.x >= 0 && se.x <= innerWidth && se.x - nw.x > innerWidth * .85
                && nw.y > 110 && se.y < document.querySelector('#legend').getBoundingClientRect().top;
        }""")
    else:
        expect(capas).to_be_hidden()
        expect(buscar(".filters")).to_be_visible()
    if red == "3g":
        assert not calles
        capas.tap()
        expect(boton).to_have_attribute("aria-pressed", "false")
        boton.tap()
        expect(boton).to_have_attribute("aria-pressed", "true")
        page.reload()
        expect(boton).to_have_attribute("aria-pressed", "true")
    expect(buscar(".leaflet-tile-loaded").first).to_be_visible()
    assert len({path.split("/")[-3] for path in calles}) == 1, calles
    print(ancho, alto, red, "imágenes solicitadas en total, incluidas recargas", len(calles), flush=True)
    if ancho == 320:
        page.evaluate("testMap.setView([-25.314,-57.551], 15, {animate:false}); true")
        page.touchscreen.tap(ancho // 2, alto // 2)
        ficha = buscar(".barrio")
        expect(ficha.locator("h3")).to_have_text("Residentas")
        expect(ficha.locator(".b-servicio strong")).to_have_text(["75%", "33%", "13%", "25%"])
        expect(ficha.locator(".b-servicio small").first).to_have_text("18 de 24")
        expect(ficha.locator(".b-aviso")).to_contain_text("1 urgente")
        ficha.locator('[data-seccion="senal"] summary').tap()
        expect(ficha.locator("tbody tr")).to_have_count(3)
        for nombre, color in [("Tigo", "rgb(0, 51, 160)"), ("Personal", "rgb(0, 185, 238)"),
                              ("Claro", "rgb(218, 41, 28)")]:
            expect(ficha.locator("tbody tr", has_text=nombre).locator(".od")).to_have_css("background-color", color)
        cambios.pop().fulfill(json=[dict(barrio_id="11031018", servicio="luz", cambio="volvio",
                                         created_at=ahora)], headers={"Access-Control-Allow-Origin": "*"})
        ficha.locator('[data-seccion="luz"] summary').tap()
        expect(ficha).to_contain_text("Volvió la luz")
        expect(ficha.locator("details[open]")).to_have_count(2)
        expect(ficha.locator("header")).to_be_in_viewport()
        assert ficha.evaluate("el => el.scrollWidth <= el.clientWidth")
        buscar(".leaflet-popup-close-button").tap()
        expect(capas).to_be_visible()
    if ancho == 390:
        grupo = buscar(".ay-grupo")
        expect(grupo).to_have_text("3")
        grupo.tap()
        expect(buscar(".ay-m")).to_have_count(3)
        capas.tap()
        buscar("#ayChip").tap()
        expect(buscar(".ay-m")).to_have_count(0)
        buscar("#fitArea").tap()
        expect(capas).to_be_visible()
        capas.tap()
        buscar("#ayChip").tap()
        buscar('#sheetLayers .primary').tap()
        expect(grupo).to_have_text("3")
    if ancho == 360:
        ficha = buscar(".leaflet-popup")
        page.touchscreen.tap(150, 350)
        expect(ficha).to_be_visible()
        primera = ficha.locator("h3").inner_text()
        expect(ficha).to_contain_text("Cargando reportes")
        pendientes.pop().fulfill(json=[], headers={"Access-Control-Allow-Origin": "*"})
        expect(ficha).to_contain_text("Sin reportes")
        expect(buscar(".leaflet-control-zoom")).to_be_hidden()
        page.touchscreen.tap(130, 410)
        expect(ficha).to_have_count(0)
        expect(capas).to_be_visible()
        page.touchscreen.tap(130, 410)
        expect(ficha).to_be_visible()
        expect(ficha.locator("h3")).not_to_have_text(primera)
        buscar(".leaflet-popup-close-button").tap()
        expect(capas).to_be_visible()

        page.reload()
        page.touchscreen.tap(150, 350)
        expect(ficha).to_contain_text("Cargando reportes")
        pendientes.pop().abort()
        expect(ficha).to_contain_text("Reintentando")
        buscar(".leaflet-popup-close-button").tap()

    if ancho < 900:
        capas.tap()
        expect(panel).to_have_class("sheet show")
        buscar('[data-mode="senal"]').tap()
        expect(buscar("#ops")).to_be_visible()
        buscar('[data-mode="agua"]').tap()
        buscar("#win").select_option("1")
        buscar('#sheetLayers .primary').tap()
        expect(capas).to_contain_text("Sin agua · 1 h")
        expect(panel).to_have_attribute("inert", "")
        if ancho == 390:
            capas.tap()
            buscar("#barBtn").tap()
            expect(capas).to_contain_text("Ayuda")
            page.set_viewport_size({"width": 960, "height": 700})
            expect(buscar("#chrome #barBtn")).to_have_attribute("aria-pressed", "false")
            expect(buscar("#chrome #win")).to_have_value("1")
            page.set_viewport_size({"width": ancho, "height": alto})
            expect(capas).to_be_visible()
    buscar("#openReport").tap()
    buscar("#gpsBtn").tap()
    ok = buscar("#pinOk")
    expect(ok).to_contain_text("Residentas")
    if ancho < 900:
        expect(buscar("#legend")).to_be_hidden()
        expect(buscar(".filters")).to_be_hidden()
    cancelar = buscar("#pinCancel").bounding_box()
    confirmar = ok.bounding_box()
    if ancho < 900:
        assert confirmar["y"] >= cancelar["y"] + cancelar["height"]
        assert confirmar["width"] == cancelar["width"]
        expect(ok).to_have_css("background-color", "rgb(17, 117, 60)")
        expect(buscar("#pinCancel")).to_have_css("border-top-color",
            "rgb(255, 136, 149)" if oscuro else "rgb(189, 32, 54)")
    else:
        assert confirmar["y"] == cancelar["y"]
    assert confirmar["y"] + confirmar["height"] <= alto
    buscar("#pinCancel").tap()
    expect(buscar("#locTxt")).to_contain_text("¿Dónde estás?")
    expect(capas if ancho < 900 else buscar(".filters")).to_be_visible()
    buscar("#gpsBtn").tap()
    ok.tap()
    expect(buscar("#locTxt")).to_contain_text("Residentas")
    assert not errores, errores
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        navegador = pw.chromium.launch(executable_path=shutil.which("chromium"))
        probar(navegador, 360, 740, "4g")
        probar(navegador, 320, 568, "3g", True)
        probar(navegador, 390, 844, "3g")
        probar(navegador, 1280, 800, "4g")
        navegador.close()
