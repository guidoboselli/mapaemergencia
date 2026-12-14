import test from 'node:test';
import assert from 'node:assert/strict';
import {readCAP,activeCAP} from './cap.mjs';
import {ejemplo} from './fake.mjs';
import {crearServidor} from './server.mjs';
const t=Date.parse('2026-12-14T14:00:00Z');
const fixture=(o={})=>ejemplo({sent:t-60_000,expires:t+60_000,...o});
const read=x=>readCAP(x,{allowTest:true});
const ref=(id,sent)=>'demo.mapa.local,'+id+','+new Date(sent).toISOString();

test('CAP de prueba separado de avisos reales; conserva áreas y vigencia',()=>{
  assert.equal(readCAP(fixture()),null);
  const a=read(fixture({area:'este de Itapúa'}));
  assert.deepEqual([a.area,a.expires,a.demo],['este de Itapúa',t+60_000,true]);
});
test('CAP rechaza mensajes privados, no meteorológicos, con XML inseguro o sin vencimiento',()=>{
  for(const s of [
    fixture().replace('<scope>Public','<scope>Private'),
    fixture().replace('<category>Met','<category>Safety'),
    fixture().replace('<?xml version="1.0" encoding="UTF-8"?>','<!DOCTYPE alert>'),
    fixture().replace(/<expires>.*?<\/expires>/,''),
    fixture().replace('</alert>','')])assert.equal(read(s),null);
});
test('CAP ignora vencidos, futuros, duplicados y avisos reemplazados o cancelados',()=>{
  const a=read(fixture({id:'a'})), update=read(fixture({id:'b',sent:t-20_000,type:'Update',refs:ref('a',a.sent)}));
  const cancel=read(fixture({id:'c',sent:t-5_000,type:'Cancel',refs:ref('b',update.sent)}));
  const future=read(fixture({id:'future',sent:t+10_000})), expired=read(fixture({id:'expired',expires:t-1}));
  assert.deepEqual(activeCAP([a,a,update,future,expired],t).map(x=>x.key),[update.key]);
  assert.deepEqual(activeCAP([a,update,cancel,future,expired],t),[]);
});
async function local(fn,opts={}){
  const s=crearServidor(opts);
  await new Promise(r=>s.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+s.address().port;
  const get=(route)=>fetch(origin+route);
  const post=(route,data,caller=origin)=>fetch(origin+route,{method:'POST',headers:{'Content-Type':'application/json',Origin:caller},body:JSON.stringify(data)});
  try{await fn({get,post});}finally{await new Promise((r,j)=>s.close(e=>e?j(e):r()));}
}
test('El servidor normal muestra ejemplos, no expone archivos internos, no permite enviar',async()=>{
  await local(async({get,post})=>{
    const p=await (await get('/api/avisos')).json();
    assert.equal(p.mode,'demo');assert.equal(p.pushKey,null);assert.equal(p.alerts.length,2);
    assert.equal((await post('/api/avisar-prueba',{})).status,404);
    for(const url of ['/package-lock.json','/avisos-local/server.mjs','/.git/config','/panel.html','/config.js','/app.js','/preview.html.in'])assert.equal((await get(url)).status,404);
    assert.equal((await get('/avisos/sw.js')).headers.get('service-worker-allowed'),'/');
    const html=await get('/');
    assert.equal(html.status,200);
    assert.equal(html.headers.get('x-robots-tag'),'noindex');
    assert.match(html.headers.get('content-security-policy'),/default-src 'self'/);
    const body=await html.text();
    assert.match(body,/PRUEBA LOCAL · NO ES UNA ALERTA REAL/);
    assert.doesNotMatch(body,/supabase|<script[^>]+https?:/i);
    const manifest=await (await get('/avisos/manifest.webmanifest')).json();
    for(const {src} of manifest.icons)assert.equal((await get(src)).status,200);
  },{now:()=>t});
});
const fakeSub=(endpoint)=>({endpoint,keys:{p256dh:Buffer.alloc(65).toString('base64url'),auth:Buffer.alloc(16).toString('base64url')}});
test('Push experimental: sólo una prueba explícita para el token autorizado, limitado y cancelable',async()=>{
  const out=[];
  await local(async ({get,post})=>{
    assert.ok((await (await get('/api/avisos')).json()).pushKey);
    const sub=fakeSub('https://fcm.googleapis.com/fcm/send/falso');
    assert.equal((await post('/api/suscribir',{subscription:sub},'https://otro.example')).status,403);
    assert.equal((await post('/api/suscribir',{subscription:fakeSub('https://127.0.0.1/no')})).status,400);
    assert.equal((await post('/api/suscribir',{subscription:fakeSub('https://fcm.googleapis.com@evil.example/no')})).status,400);
    assert.equal((await post('/api/avisar-prueba',{token:'no'})).status,404);
    const r=await post('/api/suscribir',{subscription:sub});assert.equal(r.status,201);
    const {token}=await r.json();assert.equal(out.length,0);
    assert.equal((await post('/api/estado',{token})).status,200);
    assert.equal((await post('/api/avisar-prueba',{token})).status,200);
    assert.equal(out.length,1);
    assert.equal(out[0][0].endpoint,sub.endpoint);
    assert.equal(JSON.parse(out[0][1]).type,'mapa-test');
    assert.equal(out[0][2].TTL,60);
    assert.equal((await post('/api/avisar-prueba',{token})).status,429);
    assert.equal((await post('/api/desactivar',{token})).status,200);
    assert.equal((await post('/api/avisar-prueba',{token})).status,404);
  },{modoPush:true,now:()=>t,enviar:async(...arg)=>{out.push(arg);}});
});
test('Elimina la suscripción si el servicio responde que venció',async()=>{
  await local(async ({post})=>{
    const {token}=await (await post('/api/suscribir',{subscription:fakeSub('https://web.push.apple.com/falso')})).json();
    assert.equal((await post('/api/avisar-prueba',{token})).status,410);
    assert.equal((await post('/api/estado',{token})).status,404);
  },{modoPush:true,now:()=>t,enviar:async()=>{throw Object.assign(Error('venció'),{statusCode:410});}});
});
