import { test } from "node:test";
import assert from "node:assert/strict";
import { rango, tramos, finCuatri, responder, esExamen, cuanto } from "../preguntas.js";
import { clave } from "../stats.js";

const hoy = new Date(2026, 11, 3); // jueves 3 dic 2026
const r = (id, d = hoy) => { const x = rango(id, d); return [clave(x.desde), clave(x.hasta)]; };

test("rangos de fechas", () => {
  assert.deepEqual(r("semana"), ["2026-12-07", "2026-12-14"]);
  assert.deepEqual(r("semana", new Date(2026, 11, 6)), ["2026-12-07", "2026-12-14"]); // domingo
  assert.deepEqual(r("finde"), ["2026-12-05", "2026-12-07"]);
  assert.deepEqual(r("finde", new Date(2026, 11, 5)), ["2026-12-05", "2026-12-07"]); // sábado
  assert.deepEqual(r("finde", new Date(2026, 11, 6)), ["2026-12-06", "2026-12-07"]); // domingo
  assert.deepEqual(r("cuatri"), ["2026-12-03", "2027-03-01"]);
  assert.equal(rango("atrasadas", hoy), null);
});

test("fin de cuatrimestre", () => {
  assert.equal(clave(finCuatri(new Date(2026, 8, 20))), "2027-02-28");
  assert.equal(clave(finCuatri(new Date(2027, 0, 10))), "2027-02-28");
  assert.equal(clave(finCuatri(new Date(2027, 3, 1))), "2027-07-31");
});

test("tramos de 45 días como mucho", () => {
  const t = tramos(new Date(2026, 11, 3), new Date(2027, 2, 1));
  assert.equal(t.length, 2);
  assert.equal(clave(t[1][1]), "2027-03-01");
  assert.ok(t.every(([a, b]) => (b - a) / 864e5 <= 45));
});

test("detecta exámenes sin falsos positivos simples", () => {
  assert.ok(esExamen("Examen Redes"));
  assert.ok(esExamen("Parcial de IA"));
  assert.ok(esExamen("Recuperación SO"));
  assert.ok(!esExamen("Clase de Redes"));
  assert.ok(!esExamen("Examinarse de conciencia"));
});

test("responde con eventos y tareas filtrados y ordenados", () => {
  const eventos = [
    { id: "1", titulo: "Examen Redes", calendario: "Clases", inicio: "2026-12-10T08:00:00Z", fin: "2026-12-10T10:00:00Z" },
    { id: "1", titulo: "Examen Redes", calendario: "Clases", inicio: "2026-12-10T08:00:00Z", fin: "2026-12-10T10:00:00Z" },
    { id: "2", titulo: "Clase de Redes", calendario: "Clases", inicio: "2026-12-09T08:00:00Z", fin: "2026-12-09T10:00:00Z" },
    { id: "3", titulo: "Roma", calendario: "Viajes", dia: "2027-01-02", diaFin: "2027-01-05" },
  ];
  const tareas = [
    { texto: "Entrega práctica", fecha: "2026-12-01", hecha: false, categoria: "clases" },
    { texto: "Comprar pan", fecha: "2026-12-01", hecha: false, categoria: null },
    { texto: "Examen tipo test", fecha: "2026-12-20", hecha: true, categoria: null },
  ];
  assert.deepEqual(responder("examenes", hoy, eventos, tareas).map((x) => x.titulo), ["Examen Redes"]);
  assert.deepEqual(responder("viajes", hoy, eventos, tareas).map((x) => x.fecha), ["2027-01-02"]);
  assert.deepEqual(responder("entregas", hoy, eventos, tareas).map((x) => x.titulo), ["Entrega práctica"]);
  assert.deepEqual(responder("atrasadas", hoy, eventos, tareas).map((x) => x.titulo), ["Entrega práctica", "Comprar pan"]);
  assert.deepEqual(responder("semana", hoy, eventos, tareas).map((x) => x.titulo), ["Clase de Redes", "Examen Redes"]);
});

test("cuánto falta", () => {
  assert.equal(cuanto("2026-12-03", hoy), "Hoy");
  assert.equal(cuanto("2026-12-04", hoy), "Mañana");
  assert.equal(cuanto("2026-12-10", hoy), "En 7 días");
  assert.equal(cuanto("2026-12-01", hoy), "Hace 2 días");
});
