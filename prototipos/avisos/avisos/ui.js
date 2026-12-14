(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const dialog=$("climaDialog"), launch=$("climaOpen"), status=$("climaStatus"), guide=$("climaGuia");
  const activar=$("climaActivar"), instalar=$("climaInstalar"), probar=$("climaProbar"), baja=$("climaDesactivar");
  const device = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "ios" : /Android/i.test(navigator.userAgent) ? "android" : "otro";
  const standalone=()=>matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const local={get(k){try{return localStorage.getItem(k);}catch{return null;}},set(k,v){try{localStorage.setItem(k,v);return true;}catch{return false;}},drop(k){try{localStorage.removeItem(k);}catch{}}};
  let installEvent, sample, realKey, active=false, real=false, busy=false, reg, workerError=false;
  const alertTime=new Intl.DateTimeFormat("es-PY",{timeZone:"America/Asuncion",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const msg=t=>{status.textContent=t;};
  const el=(tag,t,into)=>{const n=document.createElement(tag);n.textContent=t;into.append(n);return n;};

  addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvent=e;});
  addEventListener("appinstalled",()=>{installEvent=null;guide.hidden=true;msg("Mapa instalado. Abrilo desde su ícono para continuar.");});
  if(isSecureContext && "serviceWorker" in navigator){
    navigator.serviceWorker.register("/avisos/sw.js",{scope:"/"}).then(r=>{reg=r;}).catch(()=>{workerError=true;});
  }
  function controls(){
    activar.hidden=active;
    probar.hidden=baja.hidden=!active;
    probar.textContent=real?"Enviar push ficticio a este dispositivo":"Simular notificación";
    activar.disabled=probar.disabled=baja.disabled=busy;
    instalar.hidden=standalone();
  }
  function how(){
    guide.replaceChildren();
    guide.hidden=false;
    el("strong",device==="ios"?"Instalar en iPhone o iPad":"Instalar el mapa",guide);
    const li=el("ol","",guide);
    const steps=device==="ios"?[
      "Abrí este mapa en Safari.",
      "En Safari, tocá Compartir y elegí Agregar a la pantalla de inicio.",
      "Si aparece Abrir como app web, dejalo activado y tocá Agregar.",
      "Abrí el mapa desde el ícono nuevo y tocá Activar avisos. Para el push de prueba, elegí Permitir cuando iOS te pregunte."
    ]:[
      device==="android"?"En Chrome, abrí el menú ⋮.":"Abrí el menú del navegador.",
      "Elegí Instalar app o Agregar a la pantalla de inicio, si está disponible.",
      "Abrí el mapa y tocá Activar avisos."
    ];
    steps.forEach(s=>el("li",s,li));
    if(!isSecureContext)el("p","Para recibir push desde un celular, abrí esta copia con HTTPS válido.",guide);
  }
  async function api(route,data){
    const r=await fetch("/api/"+route,data===undefined?{cache:"no-store"}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
    const p=await r.json();
    if(!r.ok)throw Error(p.error||"No se pudo completar la acción.");
    return p;
  }
  function showCards(alerts){
    const list=$("climaLista");
    list.replaceChildren();
    if(!alerts.length){el("p","No hay ejemplos vigentes.",list);return;}
    alerts.forEach(a=>{
      const card=el("article","",list);card.className="clima-card";
      el("strong","PRUEBA · "+a.event,card);
      el("p",a.area+" · Hasta "+alertTime.format(a.expires)+" (hora de Paraguay)",card);
      el("p","Emitido "+alertTime.format(a.sent),card);
      el("p",a.summary,card);
    });
  }
  const keyBytes=k=>Uint8Array.from(atob(k.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-k.length%4)%4)),c=>c.charCodeAt(0));
  async function getActiveWorker(){
    if(workerError)throw Error("No se pudo preparar el servicio de notificaciones.");
    let timer;
    try{return await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("El servicio de notificaciones no está listo. Recargá el mapa.")),5000);})]);}
    finally{clearTimeout(timer);}
  }
  async function readStatus(){
    sample=await api("avisos");
    realKey=sample.pushKey;showCards(sample.alerts);
    real=false;active=false;
    const token=local.get("mapa_avisos_test_token");
    if(realKey && token && window.Notification?.permission==="granted"){
      try{await api("estado",{token}); real=active=true;}catch{local.drop("mapa_avisos_test_token");}
    }else if(!realKey && local.get("mapa_avisos_sim")==="1")active=true;
    controls();
    if(active)msg(real?"Suscripción de prueba activa en este dispositivo.":"Simulación activa. No recibe alertas reales.");
  }
  function open(){
    if(!dialog.open)dialog.showModal();
    readStatus().catch(()=>{$("climaLista").textContent="No se pudieron cargar los ejemplos. Abrí la copia desde su servidor local.";});
  }
  launch.hidden=false;
  launch.addEventListener("click",open);
  addEventListener("hashchange",()=>{if(location.hash==="#avisos")open();});
  if(location.hash==="#avisos")open();
  instalar.addEventListener("click",async()=>{
    if(installEvent){
      try{await installEvent.prompt();await installEvent.userChoice;installEvent=null;return;}catch{installEvent=null;}
    }
    how();
  });
  activar.addEventListener("click",async()=>{
    if(!sample){msg("Los avisos aún no están disponibles. Reabrí el panel para reintentar.");return;}
    if(!realKey){
      if(!local.set("mapa_avisos_sim","1")){msg("El navegador no permite guardar la simulación.");return;}
      active=true;controls();msg("Simulación activa. Tocá Simular notificación; no se envía ningún aviso real.");
      if(device==="ios"&&!standalone())how();
      return;
    }
    if(device==="ios"&&!standalone()){how();msg("Para recibir push en iPhone, abrí el mapa desde la pantalla de inicio.");return;}
    if(!isSecureContext || !("Notification" in window) || !("PushManager" in window)){
      how();msg("Este navegador no puede recibir push en esta dirección. Podés leer los avisos igual.");return;
    }
    if(Notification.permission==="denied"){msg("Las notificaciones están bloqueadas. Si querés habilitarlas, revisá los permisos del navegador o de la app.");return;}
    busy=true;controls();
    try{
      // Debe pedirse durante el gesto, antes de esperar cualquier petición de red.
      const permiso=Notification.permission==="granted"?"granted":await Notification.requestPermission();
      if(permiso!=="granted"){msg("No se activaron las notificaciones.");return;}
      reg=await getActiveWorker();
      const bytes=keyBytes(realKey);
      let sub=await reg.pushManager.getSubscription();
      const subKey=sub?.options.applicationServerKey && new Uint8Array(sub.options.applicationServerKey);
      if(sub && (!subKey || subKey.length!==bytes.length || subKey.some((v,i)=>v!==bytes[i]))){await sub.unsubscribe();sub=null;}
      if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      const {token}=await api("suscribir",{subscription:sub.toJSON()});
      if(!local.set("mapa_avisos_test_token",token)){
        await api("desactivar",{token});await sub.unsubscribe();throw Error("El navegador no permite guardar la suscripción.");
      }
      active=real=true;
      msg("Suscripción de prueba activa en este dispositivo.");
    }catch(e){msg(e.message||"No se pudo activar la prueba.");}
    finally{busy=false;controls();}
  });
  probar.addEventListener("click",async()=>{
    if(!active)return;
    if(!real){msg("PRUEBA · Tormentas en Asunción y Central. Esto es una simulación dentro del mapa.");return;}
    busy=true;controls();
    try{await api("avisar-prueba",{token:local.get("mapa_avisos_test_token")});msg("El proveedor aceptó el push de prueba. Revisá las notificaciones de este dispositivo.");}
    catch(e){msg(e.message);}
    finally{busy=false;controls();}
  });
  baja.addEventListener("click",async()=>{
    busy=true;controls();
    try{
      if(real){
        reg ||= await getActiveWorker();
        const s=await reg.pushManager.getSubscription();
        if(s)await s.unsubscribe();
        const token=local.get("mapa_avisos_test_token");
        if(token)await api("desactivar",{token}).catch(()=>{});
      }
      local.drop("mapa_avisos_sim");local.drop("mapa_avisos_test_token");
      active=real=false;msg("Avisos desactivados en este dispositivo.");
    }catch(e){msg(e.message);}
    finally{busy=false;controls();}
  });
})();
