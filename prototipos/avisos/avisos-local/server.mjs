import http from 'node:http';
import https from 'node:https';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';
import * as webPush from 'web-push';
import {activeCAP,readCAP} from './cap.mjs';
import {ejemplo} from './fake.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)), main=new Set(['/index.html','/icon-192.png','/icon-512.png','/avisos/ui.js','/avisos/ui.css','/avisos/sw.js','/avisos/manifest.webmanifest']);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const knownPush = new Set(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com']);
function subscription(s){
  const validKey=(v,n)=>typeof v==='string' && /^[A-Za-z0-9_-]+$/.test(v) && Buffer.from(v,'base64url').length===n;
  if(typeof s?.endpoint!=='string' || s.endpoint.length>2048 || !validKey(s.keys?.p256dh,65)||!validKey(s.keys?.auth,16))return null;
  let u;try{u=new URL(s.endpoint);}catch{return null;}
  if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash||!knownPush.has(u.hostname))return null;
  return {endpoint:u.href,keys:{p256dh:s.keys.p256dh,auth:s.keys.auth}};
}
async function jsonBody(req){
  if(!(req.headers['content-type']||'').startsWith('application/json'))throw Error('expected JSON');
  let bytes=0, chunks=[];
  for await(const c of req){bytes+=c.length;if(bytes>8192)throw Error('body too large');chunks.push(c);}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function crearServidor({tls,modoPush=false,enviar=webPush.sendNotification,now=Date.now}={}) {
  const key=modoPush?webPush.generateVAPIDKeys():null;
  const subs=new Map();
  const base=now();
  const ejemplos=[
    readCAP(ejemplo({sent:base-60_000,expires:base+3*3_600_000}),{allowTest:true}),
    readCAP(ejemplo({id:'demo-02',sent:base-120_000,expires:base+5*3_600_000,area:'Itapúa y Misiones',event:'Ráfagas fuertes',severity:'Moderate'}),{allowTest:true})
  ];
  const server=(tls?https.createServer(tls):http.createServer()).on('request',async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Robots-Tag','noindex');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    res.setHeader('X-Content-Type-Options','nosniff');
    const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
    let u;try{u=new URL(req.url,'http://local.invalid');}catch{return json(400,{error:'URL inválida.'});}
    const p=u.pathname;
    if(p==='/api/avisos' && req.method==='GET')return json(200,{mode:'demo',pushKey:key?.publicKey??null,alerts:activeCAP(ejemplos,now())});
    if(p.startsWith('/api/')){
      if(req.method!=='POST' || !key) return json(404,{error:'El push real de prueba está desactivado.'});
      if(req.headers.origin!==`${tls?'https':'http'}://${req.headers.host}`)return json(403,{error:'Origen no permitido.'});
      let data;try{data=await jsonBody(req);}catch{if(!res.destroyed)return json(400,{error:'Solicitud inválida.'});return;}
      if(p==='/api/suscribir'){
        const sub=subscription(data?.subscription);
        if(!sub)return json(400,{error:'Proveedor o suscripción no compatibles.'});
        const existing=[...subs].find(([,value])=>value.sub.endpoint===sub.endpoint);
        if(!existing&&subs.size>=24)return json(429,{error:'Límite de la copia local.'});
        if(existing)subs.delete(existing[0]);
        const token=randomUUID();
        subs.set(token,{sub,sentAt:0});
        return json(201,{token});
      }
      const s=subs.get(data?.token);
      if(!s)return json(404,{error:'La suscripción de esta sesión ya no está activa. Volvé a activarla.'});
      if(p==='/api/estado')return json(200,{active:true});
      if(p==='/api/desactivar'){subs.delete(data.token);return json(200,{active:false});}
      if(p==='/api/avisar-prueba'){
        if(s.sentAt && now()-s.sentAt<15_000)return json(429,{error:'Esperá 15 segundos entre pruebas.'});
        s.sentAt=now();
        const payload=JSON.stringify({type:'mapa-test',body:'Aviso ficticio: tormentas en Asunción y Central. No es una alerta real.'});
        try{
          await enviar(s.sub,payload,{TTL:60,timeout:9000,vapidDetails:{subject:'mailto:demo@example.com',publicKey:key.publicKey,privateKey:key.privateKey}});
          return json(200,{sent:true});
        }catch(e){
          if(e?.statusCode===404||e?.statusCode===410){subs.delete(data.token);return json(410,{error:'La suscripción venció. Volvé a activarla.'});}
          return json(502,{error:'El servicio de notificaciones no aceptó la prueba.'});
        }
      }
      return json(404,{error:'Ruta no disponible.'});
    }
    const file=p==='/'?'/index.html':p;
    if(!['GET','HEAD'].includes(req.method)||!main.has(file))return json(404,{error:'No encontrado'});
    try{
      const bytes=await readFile(path.join(root,file==='/index.html'?'preview.html.in':file));
      if(file==='/avisos/sw.js')res.setHeader('Service-Worker-Allowed','/');
      res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
      res.end(req.method==='HEAD'?undefined:bytes);
    }catch{return json(404,{error:'No encontrado'});}
  });
  return server;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const {AVISOS_HOST='127.0.0.1',AVISOS_PORT='8080',AVISOS_TLS_CERT,AVISOS_TLS_KEY,AVISOS_PUSH_PRUEBA}=process.env;
  if(Boolean(AVISOS_TLS_CERT)!==Boolean(AVISOS_TLS_KEY))throw Error('Indicá el certificado y la clave juntos.');
  const tls=AVISOS_TLS_CERT?{cert:await readFile(AVISOS_TLS_CERT),key:await readFile(AVISOS_TLS_KEY)}:null;
  if(!tls && !['127.0.0.1','localhost','::1'].includes(AVISOS_HOST))throw Error('Para probar en la red local necesitás HTTPS con certificado confiable.');
  crearServidor({tls,modoPush:AVISOS_PUSH_PRUEBA==='1'}).listen(Number(AVISOS_PORT),AVISOS_HOST,()=>console.log(`Prototipo de avisos (sin Supabase): ${tls?'https':'http'}://${AVISOS_HOST}:${AVISOS_PORT}/`));
}
