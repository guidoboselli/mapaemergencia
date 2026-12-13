"""Con python -m http.server 3000 activo, ejecutar python tests/mobile.py.
Requiere pip install playwright y playwright install chromium o Chromium del sistema.
"""
import shutil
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

    def interceptar(route):
        url = urlparse(route.request.url)
        if url.hostname == "localhost":
            return route.continue_()
        if url.hostname.endswith(".supabase.co"):
            if ancho == 360 and url.path.endswith("/reportes") and route.request.method == "GET":
                pendientes.append(route)
                return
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
    boton = buscar(".calles")
    expect(boton).to_be_visible()
    if red == "3g":
        assert not calles
        boton.tap()
        expect(boton).to_have_attribute("aria-pressed", "true")
        page.reload()
        expect(boton).to_have_attribute("aria-pressed", "true")
    expect(buscar(".leaflet-tile-loaded").first).to_be_visible()
    assert len({path.split("/")[-3] for path in calles}) == 1, calles
    print(ancho, alto, red, len(calles), flush=True)
    if ancho == 360:
        ficha = buscar(".leaflet-popup")
        page.touchscreen.tap(150, 350)
        expect(ficha).to_contain_text("San Ramon")
        expect(ficha).to_contain_text("Cargando reportes")
        pendientes.pop().fulfill(json=[], headers={"Access-Control-Allow-Origin": "*"})
        expect(ficha).to_contain_text("Sin reportes")
        expect(buscar(".leaflet-control-zoom")).to_be_hidden()
        page.touchscreen.tap(130, 410)
        expect(ficha).to_have_count(0)
        expect(boton).to_be_visible()
        page.touchscreen.tap(130, 410)
        expect(ficha).to_be_visible()
        expect(ficha).not_to_contain_text("San Ramon")
        buscar(".leaflet-popup-close-button").tap()
        expect(boton).to_be_visible()

        page.reload()
        page.touchscreen.tap(150, 350)
        expect(ficha).to_contain_text("Cargando reportes")
        pendientes.pop().abort()
        expect(ficha).to_contain_text("Reintentando")
        buscar(".leaflet-popup-close-button").tap()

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
    expect(buscar(".filters")).to_be_visible()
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
