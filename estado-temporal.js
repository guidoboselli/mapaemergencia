/* Estimación visual: peso por antigüedad, independiente del servicio reportado. */
((root) => {
  "use strict";
  const DEFAULTS = Object.freeze({
    VIDA_MEDIA_MIN: 30,
    VENTANA_RECIENTE_MIN: 60,
    MIN_DISPOSITIVOS_RECIENTES: 3,
    MIN_PESO_RECIENTE: 1,
    REFRESCO_SEG: 60,
  });
  const valido = (x, min, defecto) => Number.isFinite(x) && x >= min ? x : defecto;
  function parametros(c = {}) {
    c = c || {};
    return Object.freeze({
      VIDA_MEDIA_MIN: valido(c.VIDA_MEDIA_MIN, 1, DEFAULTS.VIDA_MEDIA_MIN),
      VENTANA_RECIENTE_MIN: valido(c.VENTANA_RECIENTE_MIN, 1, DEFAULTS.VENTANA_RECIENTE_MIN),
      MIN_DISPOSITIVOS_RECIENTES: Math.ceil(valido(c.MIN_DISPOSITIVOS_RECIENTES, 2, DEFAULTS.MIN_DISPOSITIVOS_RECIENTES)),
      MIN_PESO_RECIENTE: valido(c.MIN_PESO_RECIENTE, Number.EPSILON, DEFAULTS.MIN_PESO_RECIENTE),
      REFRESCO_SEG: valido(c.REFRESCO_SEG, 10, DEFAULTS.REFRESCO_SEG),
    });
  }
  const peso = (edadMin, p) => 2 ** (-Math.max(0, edadMin) / p.VIDA_MEDIA_MIN);
  const nuevo = () => ({ peso: 0, frescos: 0, pesoFresco: 0, luz: 0, agua: 0, senal: 0 });
  function acumular(a, r, nivel, w, reciente) {
    a.peso += w;
    if (reciente) { a.frescos++; a.pesoFresco += w; }
    if (!r.luz) a.luz += w;
    if (!r.agua) a.agua += w;
    if (nivel === 0) a.senal += w;
    else if (nivel === 1) a.senal += 0.5 * w;
  }
  function estimar(a, modo, n, min, p) {
    if (!a || n < min || a.frescos < p.MIN_DISPOSITIVOS_RECIENTES || a.pesoFresco < p.MIN_PESO_RECIENTE || !a.peso) return null;
    const sin = modo === "general" ? 0.5 * a.luz + 0.35 * a.agua + 0.15 * a.senal : a[modo];
    return sin / a.peso;
  }
  const api = { parametros, peso, nuevo, acumular, estimar };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.EstadoTemporal = api;
})(globalThis);
