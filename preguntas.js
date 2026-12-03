// Preguntas rápidas de Inicio. Sin IA: cada pregunta es un rango de fechas y un filtro fijo.
import { clave, sumarDias, desdeClave } from "./stats.js";
import { categoriaDe } from "./categorias.js";

export const PREGUNTAS = [
  { id: "semana", emoji: "🗓️", corto: "Próxima semana", texto: "¿Qué tengo la semana que viene?" },
  { id: "finde", emoji: "🌤️", corto: "Este finde", texto: "¿Qué tengo este finde?" },
  { id: "examenes", emoji: "📝", corto: "Exámenes del mes", texto: "Exámenes en los próximos 30 días" },
  { id: "cuatri", emoji: "🎓", corto: "Exámenes cuatri", texto: "Exámenes que quedan este cuatrimestre" },
  { id: "entregas", emoji: "📌", corto: "Entregas", texto: "Entregas pendientes" },
  { id: "viajes", emoji: "✈️", corto: "Viajes", texto: "Viajes por delante" },
  { id: "atrasadas", emoji: "⏰", corto: "Tareas atrasadas", texto: "Tareas atrasadas" },
  { id: "correos", emoji: "✉️", corto: "Correos sin leer", texto: "Correos importantes sin leer" },
];

// Búsqueda de Gmail que acompaña a cada pregunta (la consulta exacta vive en el Apps Script).
export const CORREO = { examenes: "examenes", cuatri: "examenes", entregas: "entregas", correos: "importantes" };

/** Último día del cuatrimestre: fin de febrero (1.º, con exámenes de enero) o 31 de julio (2.º, con recuperaciones). */
export function finCuatri(hoy) {
  const m = hoy.getMonth(), a = hoy.getFullYear();
  if (m >= 2 && m <= 6) return new Date(a, 6, 31);
  return new Date(m >= 7 ? a + 1 : a, 2, 0);
}

/** Rango [desde, hasta) de cada pregunta, en días locales. null si no mira el calendario. */
export function rango(id, hoy) {
  const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const dow = h.getDay();
  switch (id) {
    case "semana": { const lunes = sumarDias(h, 7 - ((dow + 6) % 7)); return { desde: lunes, hasta: sumarDias(lunes, 7) }; }
    case "finde": {
      const sab = dow === 6 ? h : dow === 0 ? sumarDias(h, -1) : sumarDias(h, 6 - dow);
      return { desde: dow === 0 ? h : sab, hasta: sumarDias(sab, 2) };
    }
    case "examenes": return { desde: h, hasta: sumarDias(h, 31) };
    case "cuatri": return { desde: h, hasta: sumarDias(finCuatri(h), 1) };
    case "entregas": return { desde: h, hasta: sumarDias(h, 45) };
    case "viajes": return { desde: h, hasta: sumarDias(h, 120) };
    default: return null;
  }
}

/** Parte un rango en tramos de como mucho `max` días (la función de calendario no admite más de 45). */
export function tramos(desde, hasta, max = 45) {
  const r = [];
  for (let a = desde; a < hasta; a = sumarDias(a, max)) {
    const b = sumarDias(a, max);
    r.push([a, b < hasta ? b : hasta]);
  }
  return r;
}

const normalizar = (t) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const EXAMEN = /\b(examen|examenes|exam|exams|parcial|recuperacion)\b/;
const ENTREGA = /\b(entrega|entregar|deadline|fecha limite|lliurament)\b/;
const VIAJE = /\b(viaje|vuelo|tren|avion|bus a|ryanair|vueling)\b/;
export const esExamen = (t) => EXAMEN.test(normalizar(t));
export const esEntrega = (t) => ENTREGA.test(normalizar(t));

/** ¿Entra el evento o la tarea en la pregunta? */
function encaja(id, titulo, cat) {
  if (id === "examenes" || id === "cuatri") return esExamen(titulo);
  if (id === "entregas") return esEntrega(titulo);
  if (id === "viajes") return cat === "viajes" || VIAJE.test(normalizar(titulo));
  return true;
}

const hhmm = (iso) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

/**
 * Respuesta de una pregunta: elementos { fecha, hora, titulo, emoji, tarea } ordenados por fecha.
 * eventos: los de Google ya validados; tareas: las de la app.
 */
export function responder(id, hoy, eventos, tareas) {
  const k = clave(hoy);
  if (id === "atrasadas") {
    return tareas.filter((t) => t.fecha < k && !t.hecha).sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map((t) => ({ fecha: t.fecha, hora: "", titulo: t.texto, emoji: categoriaDe(t.categoria).emoji, tarea: true }));
  }
  const r = rango(id, hoy);
  if (!r) return [];
  const a = clave(r.desde), b = clave(r.hasta);
  const vistos = new Set(), items = [];
  for (const e of eventos) {
    const c = categoriaDe(e.calendario);
    if (!encaja(id, e.titulo, c.id)) continue;
    const ini = e.dia ?? clave(new Date(e.inicio));
    const fin = e.dia ? (e.diaFin > e.dia ? e.diaFin : clave(sumarDias(desdeClave(e.dia), 1))) : clave(new Date(e.fin));
    if (!(ini < b && (e.dia ? fin > a : fin >= a))) continue;
    const unico = `${e.id}|${e.dia ?? e.inicio}`;
    if (vistos.has(unico)) continue;
    vistos.add(unico);
    items.push({ fecha: ini < a ? a : ini, orden: e.dia ? "" : e.inicio, hora: e.dia ? "Todo el día" : `${hhmm(e.inicio)}–${hhmm(e.fin)}`, titulo: e.titulo, emoji: c.emoji, tarea: false });
  }
  for (const t of tareas) {
    if (t.hecha || !encaja(id, t.texto, t.categoria)) continue;
    // Las entregas atrasadas también cuentan como pendientes.
    if (t.fecha >= b || (t.fecha < a && id !== "entregas")) continue;
    items.push({ fecha: t.fecha, orden: "~", hora: "Tarea", titulo: t.texto, emoji: categoriaDe(t.categoria).emoji, tarea: true });
  }
  return items.sort((x, y) => x.fecha.localeCompare(y.fecha) || x.orden.localeCompare(y.orden)).map(({ orden, ...x }) => x);
}

/** "Hoy", "Mañana", "En 5 días" o "Hace 3 días". */
export function cuanto(fecha, hoy) {
  const n = Math.round((desdeClave(fecha) - desdeClave(clave(hoy))) / 86400000);
  return n === 0 ? "Hoy" : n === 1 ? "Mañana" : n > 0 ? `En ${n} días` : n === -1 ? "Ayer" : `Hace ${-n} días`;
}
