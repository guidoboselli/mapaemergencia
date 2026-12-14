import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const js=readFileSync(new URL('../avisos/sw.js',import.meta.url),'utf8');
function setup(){
  const events={}, shown=[], opened=[], self={
    location:{origin:'https://mapa.test'},
    clients:{matchAll:async()=>[],openWindow:async u=>opened.push(String(u))},
    registration:{showNotification:async(...args)=>shown.push(args)},
    addEventListener:(k,f)=>{events[k]=f;}
  };
  vm.runInNewContext(js,{self,URL});
  return {events,shown,opened};
}
test('El service worker sólo muestra notificaciones identificadas como pruebas',async()=>{
  const {events,shown}=setup();
  let pending;
  const event={data:{json:()=>({type:'mapa-test',body:'Aviso ficticio'})},waitUntil:p=>{pending=p;}};
  events.push(event);await pending;
  assert.equal(shown[0][0],'PRUEBA · Mapa de emergencia');
  events.push({...event,data:{json:()=>({type:'real',body:'No se debe mostrar'})}});
  assert.equal(shown.length,1);
});
test('Tocar la notificación abre el panel del mapa local',async()=>{
  const {events,opened}=setup();let closed=false,pending;
  events.notificationclick({notification:{close(){closed=true;}},waitUntil:p=>{pending=p;}});await pending;
  assert.ok(closed);
  assert.deepEqual(opened,['https://mapa.test/#avisos']);
});
