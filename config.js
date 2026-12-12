// ============================================================
//  CONFIGURACIÓN — es el único archivo que tenés que editar
// ============================================================
//
//  Mientras SUPABASE_URL esté vacío, la app funciona en MODO PRUEBA:
//  los reportes se guardan solo en tu navegador y nadie más los ve.
//
//  Para activarla de verdad: pegá acá los datos de tu proyecto de Supabase
//  (Project Settings → API) y volvé a subir la carpeta.

window.CONFIG = {
  SUPABASE_URL: "https://whllvpsufbhwyethggkf.supabase.co",
  // clave "anon public" (es pública por diseño; la seguridad está en las reglas de supabase.sql)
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
  PREGUNTA_ARBOL: true,    // requiere supabase-parche-4.sql
  // Foto opcional del árbol (requiere también supabase-parche-5.sql)
  FOTOS_ARBOL: true,       // requiere supabase-parche-5.sql
  // "¿Dónde está el árbol?": en mi cuadra / en otro lugar (requiere supabase-parche-6.sql)
  UBICACION_ARBOL: true,
  // contador anónimo de visitas (requiere supabase-parche-7.sql)
  CONTAR_VISITAS: true,

  // Puntos de ayuda (locales con internet, carga, agua…). false = oculto
  PUNTOS_AYUDA: true,

  // Operadoras que se pueden elegir
  OPERADORAS: ["Tigo", "Personal", "Claro"],
  // Colores de cada operadora (solo identidad; la calidad de señal usa el semáforo)
  OPERADORA_COLOR: { Tigo: "#0033a0", Personal: "#6b2c91", Claro: "#da291c" },

  // Texto que se comparte por WhatsApp
  // Link oficial del sitio (el que se comparte) y repositorio público del código
  SITIO_URL: "https://mapaemergencia.org",
  REPO_URL: "https://github.com/guidoboselli/mapaemergencia",

  TEXTO_COMPARTIR: "Reportá si tenés luz, agua y señal en tu barrio. Mapa colaborativo de Asunción y Lambaré (iniciativa ciudadana):",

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
    ]},
    { titulo: "Municipalidad de Lambaré", items: [
      { nombre: "Teléfono de la Municipalidad", tel: "021908116", detalle: "(021) 908 116 · Av. Dr. Luis María Argaña, Lambaré" }
    ]}
  ],
  CONSEJOS: [
    "Generadores siempre al aire libre, lejos de ventanas. Nunca dentro de la casa o el garaje: el monóxido de carbono mata sin olor.",
    "Si dudás del agua, hervila 1 minuto o poné 2 gotas de lavandina sin perfume por litro y esperá 30 minutos.",
    "Abrí la heladera lo menos posible. Si un alimento perecedero estuvo más de 2 horas a temperatura ambiente, descartalo.",
    "Desenchufá heladera, aire y electrónicos: cuando vuelve la luz puede haber picos que los dañen.",
    "Batería: modo ahorro, brillo bajo, datos apagados cuando no los uses. Un mensaje gasta menos que una llamada.",
    "Preferí linternas a velas. Si usás velas, lejos de cortinas y nunca solas con chicos."
  ]
};
