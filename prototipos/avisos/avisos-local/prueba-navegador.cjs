const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const {crearServidor}=await import(pathToFileURL(resolve(__dirname, 'server.mjs')));
  const errors=[], blocked=[], sent=[];
  const demo=crearServidor(), push=crearServidor({modoPush:true,enviar:async(...args)=>{sent.push(args);}});
  const addr=async s=>{await new Promise(r=>s.listen(0,'127.0.0.1',r)); return 'http://127.0.0.1:'+s.address().port;};
  const base=await addr(demo), pushURL=await addr(push);
  let ok=0;
  const pass=s=>{ok++;console.log('OK '+s);};
  async function open(url,{ios=false,android=false,permission='default',mock=false}={}){
    const context=await browser.newContext({
      viewport:{width:390,height:844},isMobile:true,hasTouch:true,
      ...(ios?{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Version/18.4 Mobile/15E148 Safari/604.1'}:
        android?{userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36'}:{})
    });
    if(mock)await context.addInitScript(({permission})=>{
      let state=permission, stored, prompts=0, off=0;
      Object.defineProperty(Notification,'permission',{get:()=>state});
      Notification.requestPermission=async()=>{prompts++;return state='granted';};
      PushManager.prototype.getSubscription=async()=>stored||null;
      PushManager.prototype.subscribe=async ({applicationServerKey})=>stored={
        options:{applicationServerKey},
        toJSON:()=>({endpoint:'https://fcm.googleapis.com/fcm/send/falso',keys:{p256dh:'B'+ 'A'.repeat(86),auth:'A'.repeat(22)}}),
        unsubscribe:async()=>{off++;stored=null;return true;}
      };
      window.getCalls=()=>({prompts,off});
    },{permission});
    await context.route('**/*',r=>{const u=r.request().url();if(u.startsWith(url+'/'))return r.continue();blocked.push(u);return r.abort();});
    const p=await context.newPage();p.setDefaultTimeout(5000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url+'/');await p.getByRole('button',{name:'Avisos del tiempo'}).click();
    await p.getByRole('heading',{name:'Avisos del tiempo',exact:true}).waitFor();
    await p.getByText('PRUEBA · Tormentas fuertes',{exact:true}).waitFor();
    return p;
  }
  try{
    const a=await open(base,{android:true});
    assert.match(await a.locator('#climaLista').innerText(),/Asunción y Central/);
    assert.match(await a.locator('#climaLista').innerText(),/Itapúa y Misiones/);
    assert.equal(await a.getByText('PRUEBA LOCAL · NO ES UNA ALERTA REAL').count(),1);
    assert.equal(await a.getByRole('link',{name:'Avisos oficiales de la DMH'}).count(),1);
    pass('El panel muestra cobertura nacional y diferencia ejemplos de la fuente oficial');
    await a.getByRole('button',{name:'Activar avisos',exact:true}).click();
    await a.getByRole('button',{name:'Simular notificación'}).click();
    assert.match(await a.locator('#climaStatus').innerText(),/simulación dentro del mapa/i);
    await a.reload();await a.getByRole('button',{name:'Avisos del tiempo'}).click();
    await a.getByRole('button',{name:'Desactivar avisos'}).click();
    await a.getByText('Avisos desactivados en este dispositivo.').waitFor();
    pass('Simulación activable, persistente y reversible sin enviar push');
    const i=await open(pushURL,{ios:true,mock:true});
    await i.getByRole('button',{name:'Activar avisos',exact:true}).click();
    assert.match(await i.locator('#climaGuia').innerText(),/Safari[\s\S]*Agregar a la pantalla de inicio/);
    assert.equal((await i.evaluate(()=>getCalls())).prompts,0);
    pass('En iPhone abierto en navegador explica cómo instalar y no pide permiso antes');
    const d=await open(pushURL,{android:true,mock:true,permission:'denied'});
    // Usar un evento controlado para probar el botón Android sin intentar instalar la app real.
    await d.evaluate(()=>{
      const e=new Event('beforeinstallprompt',{cancelable:true});
      e.prompt=async()=>{window.dialogOpened=true;};e.userChoice=Promise.resolve({outcome:'accepted'});
      dispatchEvent(e);
    });
    await d.getByRole('button',{name:'Cómo instalar el mapa'}).click();
    assert.equal(await d.evaluate(()=>dialogOpened),true);
    await d.getByRole('button',{name:'Activar avisos',exact:true}).click();
    await d.getByText(/Las notificaciones están bloqueadas/).waitFor();
    assert.equal((await d.evaluate(()=>getCalls())).prompts,0);
    pass('Android llama al diálogo de instalación si está disponible y explica permisos bloqueados');
    const b=await open(pushURL,{android:true,mock:true});
    await b.getByRole('button',{name:'Activar avisos',exact:true}).click();
    await b.getByText('Suscripción de prueba activa en este dispositivo.').waitFor();
    assert.equal((await b.evaluate(()=>getCalls())).prompts,1);
    assert.equal(sent.length,0);
    await b.getByRole('button',{name:'Enviar push ficticio a este dispositivo'}).click();
    await b.getByText(/El proveedor aceptó el push de prueba/).waitFor();
    assert.equal(sent.length,1);
    await b.getByRole('button',{name:'Desactivar avisos'}).click();
    await b.getByText('Avisos desactivados en este dispositivo.').waitFor();
    assert.equal((await b.evaluate(()=>getCalls())).off,1);
    pass('Activar, enviar un push ficticio al transporte simulado y desactivar');
    await b.goto(pushURL+'/#avisos');
    await b.getByRole('heading',{name:'Avisos del tiempo',exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    assert.ok(!blocked.some(u=>u.includes('supabase.co')));
    pass('El enlace al panel funciona sin errores JavaScript ni peticiones a Supabase');
    console.log(ok+' recorridos de navegador aprobados');
  }finally{await browser.close();await Promise.all([demo,push].map(x=>new Promise(r=>x.close(r))));}
})().catch(e=>{console.error(e);process.exitCode=1;});
