"""Pruebas de navegador sin Supabase ni mapas externos: python pruebas/navegador.py."""
import os,sys
import base64,csv,io,json,re,threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
cfg=(root/'config.js').read_text()
for key in ('SUPABASE_URL','SUPABASE_ANON_KEY'):
    cfg,n=re.subn(r'(?m)^(\s*'+key+r'\s*:\s*)"[^"\r\n]*"',r'\1""',cfg)
    assert n==1
class Server(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_GET(self):
        if self.path=='/config.js':
            self.send_response(200); self.send_header('Content-Type','text/javascript; charset=utf-8'); self.end_headers(); self.wfile.write(cfg.encode()); return
        if self.path=='/app.js':
            js, end=(root/'app.js').read_text().rsplit('})();',1)
            js=js+"""
;window.testBridge={
 demo:()=>DEMO && sb===null, demoCount:()=>Demo.all().length,
 get:(key)=>ls.get(key,null), storedLayer:()=>map.hasLayer(layer),
 offline:()=>{store.insert=async()=>{throw Object.assign(new Error('Sin red simulada'),{offline:true});}},
 online:()=>{store.insert=async row=>({...row,created_at:new Date().toISOString()});},
 reject:()=>{store.insert=async()=>{throw new Error('Reporte rechazado en prueba');}},
 retry:()=>retryPending()
};
"""+'})();'+end
            self.send_response(200); self.send_header('Content-Type','text/javascript; charset=utf-8'); self.end_headers(); self.wfile.write(js.encode()); return
        super().do_GET()
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=str(root)))
threading.Thread(target=s.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{s.server_port}'
png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=')
results=[]
def test(name,fn):
    try: results.append((name,'OK',fn()))
    except Exception as e: results.append((name,'FAIL',str(e)[:1000]))
    print(results[-1],flush=True)
def browser_page(b,width=1366,tiles='ok',page='/'):
    c=b.new_context(viewport={'width':width,'height':844},is_mobile=width<500,has_touch=width<500,accept_downloads=True,timezone_id='America/Asuncion',locale='es-PY')
    c.set_default_timeout(3500)
    hits=[]; blocked=[]; errors=[]
    def route(r):
        if r.request.url.startswith(url+'/'): return r.continue_()
        host=urlsplit(r.request.url).hostname or ''
        if host=='tile.openstreetmap.org' or host.endswith('.tile.openstreetmap.fr'):
            hits.append(host)
            if tiles=='none' or (tiles=='fallback' and host=='tile.openstreetmap.org'): return r.fulfill(status=403,body='Tile refused in test')
            return r.fulfill(status=200,body=png,content_type='image/png')
        blocked.append(host); r.abort()
    c.route('**/*',route)
    p=c.new_page(); p.on('pageerror',lambda e:errors.append(str(e))); p.goto(url+page,wait_until='networkidle')
    return c,p,hits,blocked,errors
def report(p):
    p.locator('#openReport').click(); p.locator('#sendBtn').click()
    expect(p.locator('#err')).to_contain_text('ubicación')
    p.locator('#pickBtn').click(); p.locator('#pinOk').click()
    for sel in ['[data-q=luz] [data-v="0"]','[data-q=agua] [data-v="1"]','[data-q=nivel] [data-v="1"]','#opsel button','[data-q=arbol] [data-v="0"]']:
        p.locator(sel).first.click()
    p.locator('#nota').fill('Reporte ficticio'); p.locator('#sendBtn').click()
def download(p,tag):
    with p.expect_download() as d: p.locator(f'[data-dl="{tag}"]').click()
    return Path(d.value.path()).read_bytes()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), headless=True)
    for width in (1366,390):
        c,p,hits,blocked,errors=browser_page(b,width)
        def start():
            expect(p.locator('#demo')).to_be_visible()
            assert p.evaluate('window.testBridge.demo()')
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        test(f'{width}px · arranque, demo y ancho',start)
        def filters():
            p.locator('#demoSeed').click(); assert p.evaluate('window.testBridge.demoCount() > 0')
            for m in ('luz','agua','senal','general'):
                el=p.locator(f'[data-mode={m}]'); el.click(); expect(el).to_have_attribute('aria-pressed','true')
            p.locator('#win').select_option('24')
            for sel in ('#ptsBtn','#arbChip','#ayChip'):
                el=p.locator(sel); old=el.get_attribute('aria-pressed'); el.click(); assert el.get_attribute('aria-pressed')!=old
            p.locator('#openList').click()
            p.locator('#q').fill('ZZZnoexiste'); expect(p.locator('#rk')).to_contain_text('Ningún barrio')
            p.locator('#q').fill(''); assert p.locator('#rk button,#rkNd button').count()>0
        test(f'{width}px · capas, filtros, período y búsqueda',filters)
        def exports():
            tags=('barrios-csv','barrios-geojson','reportes-csv','reportes-geojson','arboles-csv','cambios-csv','puntos-csv','puntos-geojson')
            count=0
            for tag in tags:
                data=download(p,tag)
                if tag.endswith('geojson'):
                    j=json.loads(data); assert j['type']=='FeatureCollection'
                    if tag.startswith('barrios'): assert len(j['features'])==count
                else:
                    assert data.startswith(b'\xef\xbb\xbf')
                    if tag.startswith('barrios'): count=len(list(csv.DictReader(io.StringIO(data.decode('utf-8-sig')),delimiter=';'))); assert count>=60
            return f'{len(tags)} archivos; {count} barrios'
        test(f'{width}px · CSV y GeoJSON',exports)
        p.keyboard.press('Escape')
        def create_report():
            report(p); expect(p.locator('#doneWrap h3')).to_contain_text('enviado')
            row=p.evaluate('window.testBridge.get("sb_mine")')
            assert row['nota']=='Reporte ficticio' and not row['luz'] and row['agua'] and row['senal_nivel']==1
            assert round(row['lat'],3)==row['lat'] and round(row['lng'],3)==row['lng']
            p.reload(wait_until='networkidle'); p.locator('#openReport').click()
            expect(p.locator('#quick')).to_be_visible(); expect(p.locator('[data-q=luz] [data-v="0"]')).to_have_attribute('aria-pressed','true')
            p.keyboard.press('Escape')
        test(f'{width}px · validación, reporte guardado y recarga',create_report)
        def help_point():
            p.locator('#openAyuda').click(); expect(p.locator('#ayList')).to_contain_text('Ejemplo')
            p.locator('#openAddPunto').click()
            p.locator('#ptSend').click(); expect(p.locator('#ptErr')).to_contain_text('Elegí')
            p.locator('#ptTipos [data-t]').first.click(); p.locator('#ptNombre').fill('Punto ficticio')
            p.locator('#ptPick').click(); p.locator('#pinOk').click()
            p.locator('#ptResp').check(); p.locator('#ptSend').click(); expect(p.locator('#ptDone')).to_be_visible()
            p.keyboard.press('Escape'); p.locator('#openAyuda').click(); expect(p.locator('#ayList')).to_contain_text('Punto ficticio')
        test(f'{width}px · puntos de ayuda',help_point)
        def noerrors(): assert not errors and not blocked,(errors,blocked)
        test(f'{width}px · sin errores JS ni peticiones a producción',noerrors)
        c.close()
    c,p,_,_,_=browser_page(b)
    def keyboard():
        p.locator('#openReport').focus(); p.keyboard.press('Enter'); expect(p.locator('#sheetReport .x')).to_be_focused()
        p.keyboard.press('Shift+Tab')
        inside=p.evaluate('Boolean(document.activeElement.closest("#sheetReport"))')
        p.keyboard.press('Escape')
        restored=p.evaluate('document.activeElement.id==="openReport"')
        assert inside and restored,f'Shift+Tab sigue en el diálogo: {inside}; foco de vuelta al cerrar: {restored}'
    test('Accesibilidad · teclado y foco',keyboard)
    c.close()
    for storage_fails in (False,True):
        c,p,_,_,_=browser_page(b)
        def offline():
            p.evaluate('window.testBridge.offline()')
            if storage_fails: p.evaluate('() => { Storage.prototype.setItem = () => { throw new DOMException("Sin espacio simulado", "QuotaExceededError"); }; }')
            report(p)
            msg=p.locator('#doneWrap h3').inner_text()
            pending=p.evaluate('window.testBridge.get("sb_pending")')
            if storage_fails:
                expect(p.locator('#doneWrap')).to_be_hidden()
                expect(p.locator('#err')).to_contain_text('No se envió ni se pudo guardar')
                expect(p.locator('#nota')).to_have_value('Reporte ficticio')
                assert pending is None
            else:
                assert msg.startswith('Guardado') and pending
                expect(p.locator('#waBtn')).to_be_hidden()
                assert p.evaluate('window.testBridge.get("sb_mine") === null')
                # La carga intenta reanudar la cola: mantener la conexión simulada
                # como caída hasta comprobar que el pendiente sobrevive a la recarga.
                p.add_init_script("""Object.defineProperty(window, 'testBridge', {
                    configurable:true, set(bridge) {
                        Object.defineProperty(window, 'testBridge', {value:bridge});
                        bridge.offline();
                    }
                });""")
                p.reload(wait_until='networkidle')
                p.locator('#openReport').click()
                expect(p.locator('#doneWrap h3')).to_contain_text('Guardado')
                p.evaluate('window.testBridge.online()')
                p.evaluate('window.testBridge.retry()'); assert p.evaluate('window.testBridge.get("sb_pending") === null')
                expect(p.locator('#liveTxt')).to_contain_text('ya se envió')
        test('Sin red · '+('almacenamiento bloqueado' if storage_fails else 'cola y reconexión simuladas'),offline)
        c.close()
    c,p,_,_,_=browser_page(b,width=390)
    def photo_gps():
        c.grant_permissions(['geolocation'],origin=url)
        c.set_geolocation({'latitude':-25.29651,'longitude':-57.60253,'accuracy':12})
        p.locator('#openReport').click(); p.locator('#gpsBtn').click()
        expect(p.locator('#pinTxt')).to_contain_text('Te encontramos')
        p.locator('#pinOk').click()
        expect(p.locator('#locTxt')).not_to_contain_text('¿Dónde estás?')
        for sel in ['[data-q=luz] [data-v="1"]','[data-q=agua] [data-v="1"]','[data-q=nivel] [data-v="2"]','#opsel button','[data-q=arbol] [data-v="1"]']:
            p.locator(sel).first.click()
        p.locator('#fotoIn').set_input_files({'name':'arbol-ficticio.png','mimeType':'image/png','buffer':png})
        expect(p.locator('#fotoImg')).to_be_visible()
        p.locator('#fotoDel').click(); expect(p.locator('#fotoPrev')).to_be_hidden()
        p.locator('#fotoIn').set_input_files({'name':'arbol-ficticio.png','mimeType':'image/png','buffer':png})
        expect(p.locator('#fotoImg')).to_be_visible()
        p.locator('#sendBtn').click(); expect(p.locator('#doneWrap h3')).to_contain_text('enviado')
        row=p.evaluate('window.testBridge.get("sb_mine")')
        assert row['arbol']==1 and row['foto'] and row['lat']==-25.297 and row['lng']==-57.603, row
    test('Móvil · GPS simulado, foto de árbol y quitar foto',photo_gps)
    c.close()
    c,p,_,_,_=browser_page(b)
    def server_reject():
        p.evaluate('window.testBridge.offline()'); report(p)
        assert p.evaluate('window.testBridge.get("sb_pending")')
        p.evaluate('window.testBridge.reject()')
        p.evaluate('window.testBridge.retry()')
        expect(p.locator('#doneWrap h3')).to_contain_text('no se envió')
        assert p.evaluate('window.testBridge.get("sb_pending").estado === "rechazado"')
        p.reload(wait_until='networkidle')
        p.locator('#openReport').click()
        expect(p.locator('#doneWrap h3')).to_contain_text('no se envió')
        p.locator('#editRejected').click()
        expect(p.locator('#nota')).to_have_value('Reporte ficticio')
        p.locator('#nota').fill('Reporte corregido')
        p.evaluate('window.testBridge.online()')
        p.locator('#sendBtn').click()
        expect(p.locator('#doneWrap h3')).to_contain_text('enviado')
        assert p.evaluate('window.testBridge.get("sb_pending") === null')
        assert p.evaluate('window.testBridge.get("sb_mine").nota === "Reporte corregido"')
    test('Reintento · rechazo simulado y aviso visible',server_reject)
    c.close()
    for tiles in ('fallback','none'):
        c,p,hits,_,_=browser_page(b,tiles=tiles)
        def maps():
            assert any(x.endswith('.tile.openstreetmap.fr') for x in hits),hits
            if tiles=='fallback': expect(p.locator('#mapWarning')).to_be_hidden()
            if tiles=='none':
                assert p.evaluate('window.testBridge.storedLayer()')
                expect(p.locator('#mapWarning')).to_contain_text('No cargaron las calles')
                p.locator('#mapWarning button').click()
                expect(p.locator('#sheetList')).to_have_class(re.compile(r'\bshow\b'))
        test('Mapa · '+tiles,maps)
        c.close()
    c,p,_,_,errors=browser_page(b,page='/informe.html')
    def inform(): assert not errors and p.locator('h1').count(),errors
    test('Informe · carga local básica',inform)
    c.close();b.close()
s.shutdown()
print('TOTAL',len(results),'OK',sum(x[1]=='OK' for x in results))
sys.exit(any(x[1]=='FAIL' for x in results))
