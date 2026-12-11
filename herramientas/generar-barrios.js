// Genera barrios.js (Asunción + ciudades de Gran Asunción) a partir de la
// cartografía censal 2022 del INE (GeoJSON), descargable en
// https://www.ine.gov.py/microdatos/cartografia-digital-2022.php
//
// Uso:
//   node herramientas/generar-barrios.js "Barrios Localidades_Asuncion.geojson" "Barrios Localidades_Central.geojson" barrios.js [tolerancia_m]
//
// Simplifica los límites por tramos compartidos: el borde entre dos barrios
// vecinos se simplifica una sola vez y lo usan los dos, así no quedan huecos
// ni superposiciones. Nombres, población y viviendas de los barrios que ya
// están en el barrios.js de salida se conservan; los nuevos toman el nombre
// del INE.
"use strict";
const fs = require("fs");

const [asuPath, cenPath, outPath, tolArg] = process.argv.slice(2);
if (!asuPath || !cenPath || !outPath) {
  console.error("Uso: node generar-barrios.js <Asuncion.geojson> <Central.geojson> <barrios.js> [tolerancia_m]");
  process.exit(1);
}
const TOL = +(tolArg || 20); // metros: cuánto se puede apartar el borde simplificado del original
const MIN_AREA = 1500; // m²: partes de polígono más chicas se descartan (astillas)

// Ciudades de Gran Asunción que se suman (código de distrito del INE en Central = 11)
const CIUDADES = {
  "02": "Capiatá", "03": "Fernando de la Mora", "07": "Lambaré", "08": "Limpio", "09": "Luque",
  "10": "Mariano Roque Alonso", "12": "Ñemby", "13": "San Antonio", "14": "San Lorenzo", "15": "Villa Elisa"
};

/* ---------- entrada ---------- */
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const asu = read(asuPath), cen = read(cenPath);
const prev = {};
if (fs.existsSync(outPath)) {
  const txt = fs.readFileSync(outPath, "utf8");
  const fc = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
  for (const f of fc.features) prev[f.properties.id] = f.properties;
}
const MIN = new Set(["de", "del", "la", "las", "los", "el", "y", "e", "en"]);
const ROMAN = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii)$/;
// El INE escribe los nombres en mayúsculas y sin tildes: se las ponemos a las
// palabras en castellano más comunes. Las palabras en guaraní quedan como las escribe el INE.
const TILDES = {
  maria: "maría", jose: "josé", lopez: "lópez", asuncion: "asunción", rincon: "rincón", ramon: "ramón",
  jesus: "jesús", santisima: "santísima", corazon: "corazón", mistica: "mística", espiritu: "espíritu",
  fatima: "fátima", agronomo: "agrónomo", encarnacion: "encarnación", lerida: "lérida", capellania: "capellanía",
  gonzalez: "gonzález", bogarin: "bogarín", peñon: "peñón", zarate: "zárate", anahi: "anahí", america: "américa",
  cora: "corá", concepcion: "concepción", monseñor: "monseñor"
};
function titulo(s) {
  return String(s).trim().toLowerCase().replace(/\s+/g, " ").split(" ").map((w, i) => {
    if (ROMAN.test(w)) return w.toUpperCase();
    if (TILDES[w]) w = TILDES[w];
    if (i > 0 && MIN.has(w)) return w;
    return w.replace(/^(\p{L})/u, (c) => c.toUpperCase()).replace(/([-(\/.])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  }).join(" ");
}

const feats = [];
function addFeature(f, ciudad) {
  const p = f.properties, id = p.DPTO + p.DISTRITO + p.BAR_LOC, old = prev[id];
  const g = f.geometry, polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  feats.push({
    props: { id, nombre: old ? old.nombre : titulo(p.BARLO_DESC), ciudad, pob: old && old.pob != null ? old.pob : null, viv: old && old.viv != null ? old.viv : null },
    polys
  });
}
for (const f of asu.features) addFeature(f, "Asunción");
for (const f of cen.features) if (CIUDADES[f.properties.DISTRITO]) addFeature(f, CIUDADES[f.properties.DISTRITO]);

/* ---------- anillos y vértices compartidos ---------- */
const Q = 1e6;
const keyOf = ([x, y]) => Math.round(x * Q) + "," + Math.round(y * Q);
const rings = []; // { pts, keys, feat, part, hole }
feats.forEach((F, fi) => {
  F.parts = F.polys.map((poly, pi) => poly.map((ring, ri) => {
    const pts = [], keys = [];
    for (const c of ring) {
      const k = keyOf(c);
      if (keys.length && keys[keys.length - 1] === k) continue;
      pts.push(c); keys.push(k);
    }
    while (keys.length > 1 && keys[0] === keys[keys.length - 1]) { keys.pop(); pts.pop(); }
    rings.push({ pts, keys, feat: fi, part: pi, hole: ri > 0 });
    return rings.length - 1;
  }));
});
const occ = new Map();
rings.forEach((r, ri) => r.keys.forEach((k, i) => { const o = occ.get(k); o ? o.push([ri, i]) : occ.set(k, [[ri, i]]); }));
const junction = new Set();
for (const [k, list] of occ) {
  if (list.length < 2) continue;
  if (list.length > 2) { junction.add(k); continue; }
  const pair = ([ri, i]) => { const K = rings[ri].keys, n = K.length, a = K[(i - 1 + n) % n], b = K[(i + 1) % n]; return a < b ? a + "|" + b : b + "|" + a; };
  if (pair(list[0]) !== pair(list[1])) junction.add(k);
}

/* ---------- simplificación por tramos (Douglas-Peucker en metros) ---------- */
const LAT0 = -25.3 * Math.PI / 180, MX = 111320 * Math.cos(LAT0), MY = 110574;
function dp(pts, tol) {
  const n = pts.length, keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const P = pts.map(([x, y]) => [x * MX, y * MY]);
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (b - a < 2) continue;
    const [ax, ay] = P[a], [bx, by] = P[b], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = P[i];
      let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return keep;
}
const cache = new Map(); // tramo canónico -> índices conservados
function arcsOf(r) {
  const n = r.keys.length;
  let js = [];
  for (let i = 0; i < n; i++) if (junction.has(r.keys[i])) js.push(i);
  if (!js.length) { let m = 0; for (let i = 1; i < n; i++) if (r.keys[i] < r.keys[m]) m = i; js = [m]; }
  const arcs = [];
  for (let j = 0; j < js.length; j++) {
    const a = js[j], b = js[(j + 1) % js.length], idx = [];
    for (let i = a; ; i = (i + 1) % n) { idx.push(i); if (idx.length > 1 && i === b) break; if (idx.length > n + 1) break; }
    arcs.push(idx);
  }
  return arcs;
}
function canon(r, idx) {
  const ks = idx.map((i) => r.keys[i]), m = ks.length;
  let rev = ks[0] > ks[m - 1] || (ks[0] === ks[m - 1] && m > 2 && ks[1] > ks[m - 2]);
  return { id: (rev ? [...ks].reverse() : ks).join(";"), rev };
}
function simplifyArc(r, idx, tol, force) {
  const { id, rev } = canon(r, idx);
  let keep = cache.get(id);
  if (!keep || force) {
    const seq = rev ? [...idx].reverse() : idx;
    keep = dp(seq.map((i) => r.pts[i]), tol);
    cache.set(id, keep);
  }
  const k = rev ? [...keep].reverse() : [...keep];
  return idx.filter((_, j) => k[j]);
}
function areaM2(pts) {
  let s = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] * MX) * (pts[i][1] * MY) - (pts[i][0] * MX) * (pts[j][1] * MY);
  return Math.abs(s / 2);
}
function buildRing(r) {
  const out = [];
  for (const idx of arcsOf(r)) {
    const kept = simplifyArc(r, idx, TOL, false);
    for (let j = out.length ? 1 : 0; j < kept.length; j++) out.push(kept[j]);
  }
  if (out.length > 1 && out[0] === out[out.length - 1]) out.pop();
  return out.map((i) => r.pts[i]);
}
// 1ª pasada; los anillos que quedan degenerados se rehacen con más detalle
for (const r of rings) for (const idx of arcsOf(r)) simplifyArc(r, idx, TOL, false);
let rehechos = 0;
for (const r of rings) {
  const orig = areaM2(r.pts);
  if (orig < MIN_AREA) continue;
  const s = buildRing(r);
  if (s.length < 4 || areaM2(s) < orig * 0.5) {
    rehechos++;
    for (const idx of arcsOf(r)) simplifyArc(r, idx, TOL / 6, true);
  }
}

/* ---------- salida ---------- */
const r5 = (v) => Math.round(v * 1e5) / 1e5;
let partesDescartadas = 0, vertices = 0;
const out = feats.map((F) => {
  const polys = [];
  for (const part of F.parts) {
    const outer = rings[part[0]];
    if (areaM2(outer.pts) < MIN_AREA) { partesDescartadas++; continue; }
    const poly = [];
    for (const ri of part) {
      const pts = buildRing(rings[ri]).map(([x, y]) => [r5(x), r5(y)]).filter((c, i, a) => !i || c[0] !== a[i - 1][0] || c[1] !== a[i - 1][1]);
      if (pts.length < 3) continue;
      pts.push(pts[0]); vertices += pts.length; poly.push(pts);
    }
    if (poly.length) polys.push(poly);
  }
  return { type: "Feature", properties: F.props, geometry: polys.length === 1 ? { type: "Polygon", coordinates: polys[0] } : { type: "MultiPolygon", coordinates: polys } };
});
out.sort((a, b) => (a.properties.id < b.properties.id ? -1 : 1));
const js = "window.BARRIOS=" + JSON.stringify({ type: "FeatureCollection", features: out }) + ";\n";
fs.writeFileSync(outPath, js);
console.error(`barrios: ${out.length} · vértices: ${vertices} · anillos rehechos con más detalle: ${rehechos} · partes chicas descartadas: ${partesDescartadas} · ${Math.round(js.length / 1024)} KB · tolerancia ${TOL} m`);
