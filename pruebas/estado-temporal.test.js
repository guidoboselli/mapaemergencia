"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../estado-temporal.js");
const p = T.parametros();
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} ≠ ${b}`);
function serie(lotes, conf = p) {
  const a = T.nuevo();
  let n = 0;
  for (const [cuantos, edad, luz, agua, senal] of lotes) {
    const w = T.peso(edad, conf);
    for (let i = 0; i < cuantos; i++) T.acumular(a, { luz, agua }, senal, w, edad <= conf.VENTANA_RECIENTE_MIN);
    n += cuantos;
  }
  return (modo) => T.estimar(a, modo, n, 3, conf);
}

test("vida media y ponderaciones esperadas; reloj futuro no amplifica", () => {
  for (const [edad, peso] of [[-5, 1], [0, 1], [15, Math.SQRT1_2], [30, .5], [45, Math.SQRT1_2 / 2], [60, .25], [120, .0625], [180, .015625], [240, .00390625]]) cerca(T.peso(edad, p), peso);
  cerca(T.peso(30, T.parametros({ VIDA_MEDIA_MIN: 60 })), Math.SQRT1_2);
});

test("recuperación y nuevo corte son imágenes especulares para luz y agua", () => {
  const recuperacion = serie([[20,120,false,false,0], [5,0,true,true,2]]);
  const nuevo = serie([[20,120,true,true,2], [5,0,false,false,0]]);
  for (const modo of ["luz", "agua", "senal", "general"]) {
    cerca(recuperacion(modo), .2);
    cerca(nuevo(modo), .8);
  }
});

test("señal intermitente vale media interrupción y General conserva 50/35/15", () => {
  const valor = serie([[3,0,false,true,1]]);
  cerca(valor("luz"), 1);
  cerca(valor("agua"), 0);
  cerca(valor("senal"), .5);
  cerca(valor("general"), .575);
});

test("sin evidencia: muchos viejos, uno nuevo, dos nuevos, o masa demasiado baja", () => {
  for (const reciente of [[0,0],[1,0],[2,0],[3,55]]) {
    const valor = serie([[200,120,false,false,0], [...reciente,true,true,2]]);
    assert.equal(valor("luz"), null);
  }
  cerca(serie([[4,60,true,true,2]])("luz"), 0); // cuatro a la hora equivalen a uno nuevo
  assert.equal(serie([[4,60.01,true,true,2]])("luz"), null);
});

test("el cociente es estable si solo pasa el tiempo; puede agotarse la evidencia", () => {
  for (const demora of [0,5,20]) cerca(serie([[4,10+demora,true,true,2],[4,20+demora,false,false,0]])("luz"), 1 / (1 + 2 ** (10/30)));
  assert.equal(serie([[4,65,true,true,2],[4,75,false,false,0]])("luz"), null);
});

test("la configuración no permite decidir con un solo dispositivo", () => {
  const conf = T.parametros({MIN_DISPOSITIVOS_RECIENTES: 1, VIDA_MEDIA_MIN: 0, MIN_PESO_RECIENTE: 0});
  assert.equal(conf.MIN_DISPOSITIVOS_RECIENTES, 3);
  assert.equal(conf.VIDA_MEDIA_MIN, 30);
  assert.equal(conf.MIN_PESO_RECIENTE, 1);
});
