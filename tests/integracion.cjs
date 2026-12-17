// Pruebas de integración con Chrome y playwright-core. Solo usa datos ficticios.
// Desde la raíz del proyecto, ejecutar node tests/integracion.cjs después de
// instalar playwright-core@1.66.0 en una carpeta de pruebas incluida en NODE_PATH.
// El adaptador inyecta acceso al cierre de app.js únicamente en memoria.
// Sin argumentos se prueban los filtros y enlaces presentes en main.
// Para cada rama individual usar node tests/integracion.cjs ruta/a/la/rama 48
// (también 45, 46, 50, 57 o 59). Con los seis PR integrados usar
// node tests/integracion.cjs ruta/a/la/copia todos
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const carpeta = path.resolve(process.argv[2] || '.');
const leer = archivo => fs.readFileSync(path.join(carpeta, archivo), 'utf8');
const archivos = new Set(['index.html','app.js','barrios.js','ciudades.js','config.js','vendor/leaflet.js','vendor/leaflet.css','vendor/supabase.js','calles.json','informe.html']);
const origen = 'https://mapa.test/';
const api = 'https://datos.test';
const grupo = process.argv[3] || 'base';
if (!['base', 'todos', '45', '46', '48', '50', '57', '59'].includes(grupo)) {
  throw Error('Elegí base, todos o el número de PR que vas a comprobar');
}
const probar = numero => grupo === 'todos' || grupo === String(numero);
let total = 0, problemas = 0;
function caso(id, titulo, observado, esperado) {
  const bien = JSON.stringify(observado) === JSON.stringify(esperado);
  total++;
  if (!bien) problemas++;
  console.log((bien ? 'OK' : 'REVISAR')+' · '+id+' · '+titulo+' | actual '+JSON.stringify(observado)+' | esperado '+JSON.stringify(esperado));
}
async function pruebas() {
  if (!/\}\)\(\);\s*$/.test(leer('app.js'))) throw Error('Se esperaba app.js de la versión 2.5.');
  const br = await chromium.launch({channel:'chrome', headless:true});
  try {
    const ctx = await br.newContext({viewport:{width:360,height:740},locale:'es-PY',timezoneId:'Asia/Tokyo',serviceWorkers:'block'});
    await ctx.routeWebSocket('**/*', ws => ws.close());
    await ctx.route('**/*', async r => {
      const u = new URL(r.request().url());
      const archivo = u.pathname.slice(1) || 'index.html';
      if (u.origin+'/' === origen && archivos.has(archivo)) {
        let body = leer(archivo);
        if (archivo === 'config.js') body += '\nObject.assign(window.CONFIG,{SUPABASE_URL:"https://datos.test",SUPABASE_ANON_KEY:"ejemplo",CONTAR_VISITAS:false,TIEMPO_REAL:false});';
        if (archivo === 'app.js') body = body.replace(/\}\)\(\);\s*$/, 'window.ensayo=fn=>eval("("+fn+")()");})();');
        const tipo = {'.css':'text/css','.js':'text/javascript','.html':'text/html','.json':'application/json'}[path.extname(archivo)];
        return r.fulfill({body,contentType:tipo+'; charset=utf-8'});
      }
      if (u.origin === api) {
        const json = archivo.endsWith('estadisticas_rapidas') ? {vecinos:100,reportes:150,ultima_hora:50} : [];
        return r.fulfill({status:200,json,headers:{'access-control-allow-origin':'*'}});
      }
      if (r.request().resourceType() === 'image') return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'});
      return r.abort();
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(60000);
    const ejecutar = fn => p.evaluate(s => window.ensayo(s), fn.toString());
    await p.goto(origen+'#mapa?servicio=senal&operadora=Tigo&horas=6');
    await p.waitForFunction(()=>window.ensayo && window.ensayo('()=>!!lastLoad'));
    const filtros = await ejecutar(() => {
      const barrio = FEATS[0], id = barrio.properties.id;
      const filas = [4, 4, 4, 0].map((h, i) => ({
        device_id: 'autor' + i, barrio_id: id, created_at: new Date(Date.now() - h * 3600e3).toISOString(),
        operadora: i === 3 ? 'Claro' : 'Tigo', senal_nivel: i === 3 ? 2 : 0, agua: true, luz: true
      }));
      const muestra = aggregate(filas);
      if (typeof AGG_MAPA === "undefined") AGG = muestra;
      else AGG_MAPA = muestra;
      const ficha = popupHtml(barrio);
      const enlace = new URL(enlaceVista(barrio));
      const parametros = new URLSearchParams(enlace.hash.split('?')[1]);
      return [frescura(muestra[id]), ficha.includes('Tigo: 3 reportes'), value(muestra[id]),
        parametros.get('barrio') === String(id), parametros.get('servicio'), parametros.get('operadora'), parametros.get('horas')];
    });
    caso('PR11', 'Antigüedad de la operadora seleccionada', filtros[0], 2);
    caso('PR19', 'Muestra e intensidad específicas', filtros.slice(1, 3), [true, 1]);
    caso('PR20', 'Enlace de barrio y filtros', filtros.slice(3), [true, 'senal', 'Tigo', '6']);

    if (probar(50)) {
      const teclado = p.locator('#open summary');
      await ejecutar(() => { openSheet('#sheetList'); });
      await teclado.focus();
      await p.keyboard.press('Enter');
      await p.keyboard.press('Tab');
      caso('T6', 'Tab llega al CSV', await p.evaluate(() => document.activeElement.dataset.dl), 'barrios-csv');
      await p.locator('[data-dl="barrios-csv"]').focus();
      await p.keyboard.press('Shift+Tab');
      caso('T6', 'Shift+Tab vuelve al desplegable', await p.evaluate(() => document.activeElement.tagName), 'SUMMARY');
      await p.keyboard.press('Escape');
    }

    if (probar(57)) {
      const foto = await ejecutar(async () => {
        const datos = [], esperar = async () => {
          for (let i=0; i<40 && $('#aSend').disabled; i++) await new Promise(r => setTimeout(r, 5));
        };
        abrirArbolForm();
        Object.assign(aF, { n:4, lat:-25.31, lng:-57.57, foto:new Blob(['sintética']) });
        paintArb();
        let completar;
        subirFoto = () => new Promise(r => { completar = r; });
        store.insertArbol = async r => { datos.push(r); return { ...r, id:1, created_at:new Date().toISOString() }; };
        $('#aSend').click();
        const opcion = $('#aEst [data-n="0"]');
        opcion.click();
        const n = aF.n;
        completar('ejemplo.jpg');
        await esperar();
        const resultado = [n, datos.length, datos[0]?.nivel, datos[0]?.levantado, $('#aDoneH').textContent];
        resetArbForm();
        Object.assign(aF, { n:3, lat:-25.31, lng:-57.57, foto:new Blob(['otra']) });
        paintArb();
        $('#aSend').click();
        closeSheets();
        abrirArbolForm();
        if (!$('#aSend').disabled) {
          Object.assign(aF, { n:1, lat:-25.4, lng:-57.6 });
          paintArb();
        }
        completar('otra.jpg');
        await esperar();
        resultado.push(datos[1]?.nivel, datos[1]?.lat, !$('#aSend').disabled);
        resetArbForm();
        Object.assign(aF, { n:4, lat:-25.31, lng:-57.57, foto:new Blob(['tercera']) });
        subirFoto = async () => { throw Error('sin red'); };
        $('#aSend').click();
        await esperar();
        opcion.click();
        resultado.push(!$('#aSend').disabled && aF.n===0 && !!$('#aErr') && !$('#arbForm').inert);
        closeSheets();
        return resultado;
      });
      caso('T1','Sin cambiar el estado durante la carga', foto.slice(0,5), [4,1,4,false,'Árbol marcado']);
      caso('T1','Reapertura conserva el envío inicial', foto.slice(5,8), [3,-25.31,true]);
      caso('T1','El formulario se libera al fallar',foto[8],true);
    }

    if (probar(46)) {
      await p.reload();
      await p.waitForFunction(()=>window.ensayo && window.ensayo('()=>!!lastLoad'));
      const avisos = await ejecutar(async () => {
        const salida = [], hora = new Date(Date.now()-8*3600e3).toISOString();
        const casa = {device_id:deviceId,lat:-25.25,lng:-57.5,arbol:3,foto:'casa.jpg',created_at:hora};
        const marca = {dev:MI_DEV(),id:90,la:-25.32,ln:-57.6,ex:true,nivel:4,created_at:hora};
        let enviados = 0, votos = 0;
        quickSend = async () => { enviados++; return 'sent'; };
        for (const modalidad of ['independiente','misma','cambio','pendiente','sigue']) {
          let completar;
          reports.clear(); ls.set('sb_mine',casa);
          ls.set('sb_pending',modalidad==='pendiente'?{...casa,_version:'dos'}:null);
          ARB48 = {r:[arbDeReporte(casa)],m:modalidad==='independiente' ? [marca] : []};
          VARB=[]; ARB_VER++;
          const objetivo=arbolParaPreguntar();
          nudgeShownFor=''; ls.set('sb_nudge_dia',''); ls.set('sb_ult_aviso',0);
          ls.set('sb_nudge_off',0); NOVEDADES_VISTO=false;
          store.insertVotoArb = row => new Promise(r=>{votos++; completar=()=>r({...row,created_at:new Date().toISOString()});});
          nudgeCheck();
          if($('#nudge').dataset.z!==objetivo.k) throw Error('Aviso de árbol incorrecto');
          $(modalidad==='sigue'?'#nudgeNo':'#nudgeYes').click();
          if(modalidad==='cambio') ls.set('sb_mine',{...casa,created_at:new Date().toISOString(),arbol:1});
          completar();
          for (let i=0; i<40 && $('#nudgeYes').disabled; i++) await new Promise(r => setTimeout(r, 5));
          salida.push(enviados);
          nudgeClose(false);
        }
        return [...salida,votos];
      });
      caso('T2','Un despeje independiente no altera el hogar',avisos[0],0);
      caso('T2','Solo actualiza el reporte de casa que sigue vigente',avisos,[0,1,1,1,1,5]);
    }

    if (probar(45)) {
      const lista = await ejecutar(() => {
        const tiempo = new Date(Date.now()-3600e3).toISOString();
        const marca = {id:1,dev:MI_DEV(),la:-25.32,ln:-57.6,nivel:4,created_at:tiempo};
        reports.clear(); ARB48={r:[],m:[marca]}; ARB_VER++;
        VARB=[{zona:zonaDe(marca.la,marca.ln),device_id:deviceId,sigue:true,created_at:new Date().toISOString()}];
        AF.sc=false; AF.lev=false; AF.niv.clear(); AF.foto=false;
        arbOn=true;
        renderArbBar();
        const datos=[arbFiltrar(arbolCells()).length,rutaItems().it.length,$('#abRuta').textContent];
        AF.sc=true; datos.push(rutaItems().it.length);
        AF.sc=false; VARB[0].device_id='otro'; ARB_VER++;
        datos.push(rutaItems().it.length);
        return datos;
      });
      caso('T4','Marca propia visible y rutas según confirmación',lista,[1,0,'Lista (0) ›',1,1]);
    }

    if (probar(48)) {
      const paginas=await ejecutar(async()=>{
        const real=sb;
        let total=1001,tope=500,incompleto=false,conTotal=true;
        sb={from(tabla){
          let descendente=false,max=Infinity,cuenta=false;
          const lote=(desde,n)=>{
            const orden = Math.min(total,max-1);
            const cantidad=Math.min(tope,n,Math.max(0,orden-desde));
            const data=Array.from({length:cantidad},(_,i)=>{
              const id=descendente?orden-desde-i:desde+i+1;
              return {id,device_id:'d'+id,lat:-25.31,lng:-57.58,nivel:2,levantado:id===total,
                created_at:new Date(1700000000000+id*1000).toISOString(),zona:'-25.310,-57.580',sigue:id!==total};
            });
            return {data,count:cuenta&&conTotal?total+Number(incompleto):null};
          };
          return {
            select(cols,o){cuenta=o?.count==='exact';return this;},
            gte(){return this;},lt(k,v){if(k==='id')max=v;return this;},
            order(k,o){if(k==='id'||k==='created_at')descendente=o?.ascending===false;return this;},
            limit:n=>lote(0,n),range:(a,b)=>lote(a,b-a+1)
          };
        }};
        try{
          const a=await Supa.loadArbM(true),v=await Supa.loadVotosArb(true);
          const out=[a.length,a.some(x=>x.levantado),v.length,v.some(x=>!x.sigue)];
          total=10001;tope=1000;
          const muchos=await Supa.loadArbM();
          out.push(muchos.length,muchos.some(x=>x.levantado));
          total=20001;
          out.push((await Supa.loadVotosArb()).length);
          total=751;tope=250;incompleto=true;
          for(const fn of ['loadArbM','loadVotosArb']){
            try{await Supa[fn](true);out.push(false);}catch{out.push(true);}
          }
          incompleto=false;conTotal=false;
          for(const fn of ['loadArbM','loadVotosArb'])out.push((await Supa[fn](true)).length);
          return out;
        }finally{sb=real;}
      });
      caso('T3','Páginas cortas de marcas y votos',paginas.slice(0,4),[1001,true,1001,true]);
      caso('T3','Más de 10.000 marcas o 20.000 votos',paginas.slice(4,7),[10001,true,20001]);
      caso('T3','Rechazar descargas incompletas',paginas.slice(7,9),[true,true]);
      caso('T3','Servidor sin conteo total',paginas.slice(9),[751,751]);
    }

    if (probar(59)) {
      const corte=Date.parse('2026-06-11T15:30:00.000Z');
      const fecha=ms=>new Date(corte+ms).toISOString();
      const cambios=[-86400001,-86400000,-85500000,-82800000,-3600000,0,1].map(ms=>({
        created_at:fecha(ms),servicio:'luz',cambio:ms===-3600000?'se_corto':'volvio'
      }));
      await p.route('**/rpc/*',r=>r.fulfill({json:r.request().url().endsWith('/informe')?
        {actualizado:fecha(0),vecinos:20,reportes:25,arboles:{}}:
        r.request().url().endsWith('/cambios_rapidos')?cambios:[],headers:{'access-control-allow-origin':'*'}}));
      await p.goto(origen+'informe.html');
      await p.waitForFunction(()=>document.querySelector('#app')?.textContent.includes('Progreso'));
      const titulos=await p.locator('svg[aria-label="Cambios de luz por hora"] rect title').allTextContents();
      const suma = async color => {
        const textos = await p.locator('svg[aria-label="Cambios de luz por hora"] rect[fill="var(--' + color + ')"] title').allTextContents();
        return textos.reduce((s,t) => s + Number(t.match(/(?:h: |· )(\d+) /)[1]), 0);
      };
      caso('T5','Reposiciones del período completo',await suma('ok'),4);
      caso('T5','Cortes del período completo',await suma('badf'),1);
      const horaLocal = new Intl.DateTimeFormat('es-PY', {timeZone:'America/Asuncion',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(corte-86400000);
      caso('T5','Hora inicial de Paraguay',titulos[0]?.includes(horaLocal),true);
    }

    console.log(total+' comprobaciones · '+(total-problemas)+' conformes · '+problemas+' para revisar.');
    if (problemas) process.exitCode=1;
  } finally {await br.close()}
}
pruebas().catch(e=>{console.error(e.message);process.exitCode=2});
