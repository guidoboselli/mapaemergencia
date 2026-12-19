// ============================================================
//  CONFIGURACIÓN — es el único archivo que tenés que editar
// ============================================================
//
//  MODO PRUEBA en localhost: dejá SUPABASE_URL vacío y agregá DEMO: true a CONFIG.
//  los reportes se guardan solo en tu navegador y nadie más los ve.
//
//  Para activarla de verdad: pegá acá los datos de tu proyecto de Supabase
//  (Project Settings → API) y volvé a subir la carpeta.

window.CONFIG = {
  SUPABASE_URL: "https://whllvpsufbhwyethggkf.supabase.co",
  // clave "anon public" (es pública por diseño; la seguridad está en las reglas de sql/instalar.sql)
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndobGx2cHN1ZmJod3lldGhnZ2tmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5OTAxMjUsImV4cCI6MjExMjU2NjEyNX0.1OMxtvzHwoYBLfFUZHIa-kqmTCVZCHOM_3rXXBUKZ7Y",

  // Aviso manual arriba del mapa (dejá "" para no mostrar nada). Ej: "ANDE informa: 60% repuesto en zona sur"
  AVISO: "",

  // Modo liviano: en vez del canal "en vivo" de Supabase (pesado con miles de personas),
  // cada navegador pide solo los reportes nuevos cada POLL_SEGUNDOS. Recomendado con mucho tráfico.
  TIEMPO_REAL: false,
  POLL_SEGUNDOS: 90,

  // Mínimo de reportes para pintar un barrio (con menos queda en gris)
  MIN_REPORTES: 3,

  // Inicio del corte general (para "¿desde cuándo estás sin luz?" y el contador)
  CORTE_INICIO: "2026-12-08T21:00:00-03:00",
  CORTE_ETIQUETA: "el martes 21 h",

  // Pregunta opcional "¿Hay un árbol caído en tu cuadra?" en el reporte
  PREGUNTA_ARBOL: true,
  // Foto opcional del árbol
  FOTOS_ARBOL: true,
  // "¿Dónde está el árbol?": en mi cuadra / en otro lugar
  UBICACION_ARBOL: true,
  // contador anónimo de visitas
  CONTAR_VISITAS: true,

  // Puntos de ayuda (locales con internet, carga, agua…). false = oculto
  PUNTOS_AYUDA: true,

  // Operadoras que se pueden elegir
  OPERADORAS: ["Tigo", "Personal", "Claro"],
  // Colores de cada operadora (solo identidad; la calidad de señal usa el semáforo)
  OPERADORA_COLOR: { Tigo: "#0033a0", Personal: "#00b9ee", Claro: "#da291c" },

  // Texto que se comparte por WhatsApp
  // Link oficial del sitio (el que se comparte) y repositorio público del código
  SITIO_URL: "https://mapaemergencia.org",
  REPO_URL: "https://github.com/guidoboselli/mapaemergencia",
  // Agradecimiento que se muestra en Info (el detalle está en CHANGELOG.md)
  GRACIAS: "Gracias a @curcov, @oscarnortiz, @juanpa27, @gomezag, @mkipp77-lab, @mugiwarafx, @marioungui y @Romte1 por sus aportes, y a los miles de vecinos que reportaron.",
  // Novedades: en Info se muestran las 2 primeras (texto); en el Resumen, la primera en una línea (titulo).
  // La lista completa está en CHANGELOG.md
  // aviso que aparece como mucho UNA vez por día en cada celular, al entrar (AVISO_NUEVO: null para apagarlo)
  // v2.5: apagado. Desde ahora el único aviso del día es la pregunta personal («¿Ya levantaron el árbol que marcaste?»,
  // «¿Ya volvió la luz?» o «¿Cambió algo?»). Para volver a prenderlo, poné un objeto como el de antes (ver CHANGELOG v2.4.2).
  // v2.6: el mapa pasa a modo archivo. Abre en «Histórico por día», sin el contador de horas del corte
  // y sin la opción «Desde el corte general» al reportar. Para volver al modo emergencia: ARCHIVO: false
  ARCHIVO: true,
  // En archivo, abrir 30 min solo mientras la base indique un repunte regional.
  // false conserva siempre el histórico de entrada. No cambia el contador del corte.
  AUTO_30_MIN: true,
  AVISO_NUEVO: {
    id: "archivo-2612",
    titulo: "El mapa pasa a modo histórico",
    texto: "La luz volvió a casi toda la ciudad. Gracias a los miles de vecinos que reportaron, este mapa queda como registro de la tormenta del 8 de diciembre.",
    puntos: ["Mové el día abajo del mapa para ver cómo se fue recuperando cada barrio.", "Si algo vuelve a fallar en tu casa, podés seguir reportando."],
    solo_ok: true, boton: "Ver el histórico"
  },
  NOVEDADES: [
    { fecha: "18/12 · 12 h", titulo: "El mapa pasa a modo histórico", texto: "Con la luz de vuelta en casi toda la ciudad, el mapa abre en «Histórico por día»: un deslizador muestra cómo estaba cada barrio al cierre de cada día desde el 9/12. Se puede seguir reportando, y los datos abiertos siguen disponibles para descargar." },
    { fecha: "15/12 · 13 h", titulo: "Avenidas casi libres: ahora vamos por las cuadras", texto: "En las avenidas ya casi no quedan árboles que bloqueen. Si marcaste un árbol, el mapa te va a preguntar si ya lo levantaron: con un toque nos ayudás a que las cuadrillas vayan donde todavía hace falta. En Árboles → Lista, el orden «Prioridad» pone primero avenidas y colectoras." },
    { fecha: "13/12 · 18 h", titulo: "Marcá todos los árboles caídos que veas", texto: "Ahora cada persona puede marcar todos los árboles caídos que vea, con GPS y foto, y avisar cuando ya los despejaron. En la capa Árboles hay filtros por urgencia y una lista de los más cercanos." },
    { fecha: "13/12 · 13 h", titulo: "Si te volvió la luz, actualizá", texto: "Si te volvió la luz, actualizá tu reporte: cada actualización pinta tu barrio de verde. En el Resumen ahora se ve cuántos vecinos ya la recuperaron, con botones para actualizar y para pedirles a tus vecinos que también lo hagan." },
    { fecha: "12/12", titulo: "Sumamos el área metropolitana", texto: "Sumamos el área metropolitana: más de 4 de cada 10 reportes llegaban de fuera de Asunción. Ya se ven los barrios de Lambaré, Fernando de la Mora, Villa Elisa, Luque, San Lorenzo, Ñemby, Mariano Roque Alonso, San Antonio y Capiatá." },
    { fecha: "12/12", titulo: "Resumen renovado", texto: "Resumen renovado, más simple: el período a la vista, gráficos de luz, agua y señal, cifras por ciudad y los 5 barrios más críticos." }
  ],

  TEXTO_COMPARTIR: "Reportá si tenés luz, agua y señal en tu barrio, y actualizá cuando te vuelva: así el barrio se pinta de verde. Mapa colaborativo del Gran Asunción (iniciativa ciudadana):",
  // para pedir a vecinos que actualicen (Resumen → Buenas noticias)
  TEXTO_ACTUALIZAR: "¿Te volvió la luz? Entrá al mapa de emergencia y actualizá tu reporte: así tu barrio se pinta de verde y se ve dónde todavía falta.",

  // WhatsApp de la Municipalidad para árboles caídos (botón en Info: marca el lugar y abre WhatsApp con la ubicación)
  ARBOLES_WA: "595985853144",

  // Info útil — editá libremente. tel: número para llamar · wa: número de WhatsApp · url: enlace
  // Números de la Municipalidad confirmados como oficiales el 11/12/2026. Revisá y actualizá a medida que las autoridades informen.
  INFO: [
    { titulo: "Emergencias", items: [
      { nombre: "Emergencias (policía, bomberos, ambulancia)", tel: "911" },
      { nombre: "Bomberos Voluntarios", tel: "132" }
    ]},
    { titulo: "Luz — ANDE", items: [
      { nombre: "Reclamo por falta de energía", tel: "160", detalle: "Opción 1" },
      { nombre: "WhatsApp de ANDE (asistente «Luz»)", wa: "595962160160", detalle: "0962 160 160 · reclamos sin llamar" },
      { nombre: "Cables caídos", detalle: "No te acerques ni los toques. Llamá al 160." }
    ]},
    { titulo: "Agua — ESSAP", items: [
      { nombre: "Reclamos por app o portal web", url: "https://www.essap.com.py", detalle: "essap.com.py" }
    ]},
    { titulo: "Municipalidad de Asunción", items: [
      { nombre: "Atención ciudadana", wa: "595216273512", detalle: "WhatsApp 021 627 3512" },
      { nombre: "Atención ciudadana (llamadas)", tel: "0216273211", detalle: "021 627 3211" },
      { nombre: "Atención ciudadana (llamadas)", tel: "0216273510", detalle: "021 627 3510" }
    ]}
  ]
};
