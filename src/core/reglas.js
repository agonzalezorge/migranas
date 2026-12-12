// Las reglas de cada familia de rescate (T-025): cuánto se usó y cuánto queda.
//
// Las reglas las fija el usuario con lo que le dijo su médico (RN-07). Acá
// solo se cuenta: cuántos consumos hubo hoy, en los últimos 7 días, cuántos
// días en el mes, y cuándo se cumplen las horas desde la última toma. **No se
// interpreta** (regla 6): pasar una regla se muestra como un número más, sin
// color, sin alarma y sin consejo.
//
// Todo va por familia (RN-12): dos marcas de triptán suman juntas. Un
// medicamento sin familia no entra en ninguna cuenta: no hay regla que se le
// aplique.
//
// No toca el navegador (regla 2).

import { REGLAS, FAMILIAS, nombreDeFamilia, buscarMedicamento, fijarReglas } from './modelo.js';
import { sumarDias, diasEntre } from './fechas.js';
import { mesDe } from './mes.js';

const UN_DIA = 24 * 60;
const enMinutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
const aHora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Las tomas de una familia, por el catálogo: la familia es del medicamento. */
function tomasDeLaFamilia(estado, familia) {
  return estado.tomas.filter((t) => buscarMedicamento(estado, t.medicamento)?.familia === familia);
}

const suma = (tomas) => tomas.reduce((total, t) => total + t.cantidad, 0);

/**
 * Lo usado de una familia **en una fecha**:
 *
 *   { dia, semana, consumosDelMes, diasDelMes, horas }
 *
 * - `dia`: consumos de esa fecha.
 * - `semana`: consumos de esa fecha y los 6 anteriores (D-032).
 * - `consumosDelMes`: consumos del mes del calendario de esa fecha, **hasta esa
 *   fecha** (T-028): lo que había ese día, no lo que vino después.
 * - `diasDelMes`: fechas con alguna toma en el mes del calendario de esa fecha.
 * - `horas`: solo si se da `ahora` (la hora de hoy, `HH:MM`) y la regla de
 *   horas existe; ver `horasDesdeLaUltima`.
 */
export function usoDeLaFamilia(estado, familia, fecha, ahora = null) {
  const tomas = tomasDeLaFamilia(estado, familia);
  const desde = sumarDias(fecha, -6);
  const mes = mesDe(fecha);
  const horas = estado.reglas[familia]?.horasEntreTomas;
  return {
    dia: suma(tomas.filter((t) => t.fecha === fecha)),
    semana: suma(tomas.filter((t) => t.fecha >= desde && t.fecha <= fecha)),
    consumosDelMes: suma(tomas.filter((t) => mesDe(t.fecha) === mes && t.fecha <= fecha)),
    diasDelMes: new Set(tomas.filter((t) => mesDe(t.fecha) === mes).map((t) => t.fecha)).size,
    horas: ahora && horas ? horasDesdeLaUltima(tomas, fecha, ahora, horas) : null,
  };
}

/**
 * Cuándo se cumplen `horas` desde la última toma con hora, contando desde
 * `fecha` a las `ahora`:
 *
 *   { ultima: { fecha, hora } | null, cumplidas, cuando: { enDias, hora } | null, sinHora }
 *
 * - `cumplidas`: ya pasaron (o no hay ninguna toma con hora).
 * - `cuando`: si no pasaron, a qué hora se cumplen, y si es hoy (`enDias` 0),
 *   mañana (1) o más adelante.
 * - `sinHora`: hay una toma de hoy sin hora. No entra en la cuenta, porque no
 *   se sabe cuándo fue (RN-10), y se dice, porque la cuenta podría estar mal.
 *
 * Una toma anotada con una hora que todavía no llegó —hoy más tarde, o un día
 * que viene— no es "la última": es un error de tipeo o algo por venir, y
 * contarla correría la cuenta. Las dos quedan después de `ahora`.
 */
function horasDesdeLaUltima(tomas, fecha, ahora, horas) {
  const momento = (t) => diasEntre(fecha, t.fecha) * UN_DIA + enMinutos(t.hora);
  const ahoraEnMinutos = enMinutos(ahora);
  let ultima = null;
  for (const t of tomas) {
    if (t.hora === null) continue;
    const m = momento(t);
    if (m <= ahoraEnMinutos && (ultima === null || m > ultima.m)) ultima = { m, fecha: t.fecha, hora: t.hora };
  }
  const sinHora = tomas.some((t) => t.fecha === fecha && t.hora === null);
  if (ultima === null) return { ultima: null, cumplidas: true, cuando: null, sinHora };
  const se = ultima.m + horas * 60;
  const cumplidas = se <= ahoraEnMinutos;
  return {
    ultima: { fecha: ultima.fecha, hora: ultima.hora },
    cumplidas,
    cuando: cumplidas ? null : { enDias: Math.floor(se / UN_DIA), hora: aHora(se % UN_DIA) },
    sinHora,
  };
}

/**
 * Las familias con alguna regla, cada una con sus reglas y lo usado, en el
 * orden de las familias. Es lo que muestra el Día.
 */
export function reglasDelDia(estado, fecha, ahora = null) {
  return FAMILIAS
    .filter((f) => estado.reglas[f.clave])
    .map((f) => ({
      familia: f.clave,
      nombre: f.nombre,
      reglas: estado.reglas[f.clave],
      uso: usoDeLaFamilia(estado, f.clave, fecha, ahora),
    }));
}

/**
 * Las reglas en palabras: "2 por día · 4 en 7 días · 4 h entre tomas · 8 días
 * por mes". Solo las que están.
 */
export function describirReglas(reglas) {
  const partes = [];
  if (reglas?.porDia) partes.push(`${reglas.porDia} por día`);
  if (reglas?.porSemana) partes.push(`${reglas.porSemana} en 7 días`);
  if (reglas?.horasEntreTomas) partes.push(`${reglas.horasEntreTomas} h entre tomas`);
  if (reglas?.diasPorMes) partes.push(`${reglas.diasPorMes} ${reglas.diasPorMes === 1 ? 'día' : 'días'} por mes`);
  return partes.join(' · ');
}

/**
 * Fija las reglas de una familia desde lo escrito en el formulario: un texto
 * por regla, vacío para no tener esa regla.
 *
 * Sacar una regla que estaba lleva "Deshacer" (D-021): es sacar algo que el
 * usuario había escrito con lo que le dijo su médico.
 */
export function escribirReglas(estado, familia, textos) {
  const reglas = {};
  const errores = [];
  for (const { campo, nombre, hasta } of REGLAS) {
    const escrito = String(textos[campo] ?? '').trim();
    if (escrito === '') { reglas[campo] = null; continue; }
    const valor = /^\d+$/.test(escrito) ? Number(escrito) : NaN;
    if (!(valor >= 1 && valor <= hasta)) {
      errores.push(`${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}: "${escrito}" no es un número de 1 a ${hasta}. Para no tener esa regla, dejá el campo vacío.`);
    }
    reglas[campo] = valor;
  }
  if (errores.length > 0) return { ok: false, errores };

  const antes = estado.reglas[familia] ?? {};
  const resultado = fijarReglas(estado, familia, reglas);
  if (!resultado.ok) return resultado;
  const ahora = resultado.estado.reglas[familia];
  const nombre = nombreDeFamilia(familia);
  const aviso = ahora ? `Reglas de ${nombre}: ${describirReglas(ahora)}.` : `${nombre} ya no tiene reglas.`;
  const saco = Object.keys(antes).some((campo) => reglas[campo] === null);
  return { ok: true, estado: resultado.estado, aviso, ...(saco ? { deshacer: true } : {}) };
}
