// La evolución mes a mes (CU-06): el promedio y los días de cada grupo de cada mes,
// desde el primero que tiene algo anotado hasta el de hoy.
//
// Cada mes sale de `resumenDelMes`, el mismo cálculo que la pantalla del mes:
// si el gráfico calculara el promedio por su cuenta, serían dos reglas para lo
// mismo, y la primera que se separe hace que el mes diga una cosa y el gráfico
// otra.
//
// **Un mes sin ningún día anotado no tiene valores, no tiene ceros** (RN-02):
// en el gráfico es un hueco en la línea, no una caída a 0.
//
// No toca el navegador (regla 2).

import { resumenDelMes, mesDe, moverMes, fechasDelMes } from './mes.js';
import { consumoPorFamilia } from './medicacion.js';

/** Los meses, en orden, del primero con un día anotado hasta el de `hoy`. */
export function mesesConRegistro(estado, hoy) {
  const fechas = Object.keys(estado.dias).sort();
  const ultimo = mesDe(hoy);
  if (fechas.length === 0) return [];
  const primero = mesDe(fechas[0]) < ultimo ? mesDe(fechas[0]) : ultimo;
  const meses = [];
  for (let mes = primero; mes <= ultimo; mes = moverMes(mes, 1)) meses.push(mes);
  return meses;
}

/**
 * Un punto por mes: `{ mes, promedio, grupos, anotados, sinAnotar, completo,
 * enCurso, convertidos, diasConRescate, rescate }`. `grupos` es `{ debajo,
 * tres, encima }` (D-032). `promedio` y `grupos` son `null` en un mes sin días
 * anotados.
 *
 * `diasConRescate` son las fechas con alguna toma de rescate, de cualquier
 * familia (T-026): un indicio del dolor, por eso va en un gráfico al lado del
 * otro. **Es `null` en un mes sin días anotados**, como el promedio: si nada se
 * anotó, un 0 diría "no tomó nada", y no se sabe. `rescate` es el consumo por
 * familia del mes (`consumoPorFamilia`), siempre, porque son tomas que sí están.
 *
 * Los días de cada grupo de un mes incompleto **son los que se anotaron**: pueden
 * ser más. Por eso cada punto lleva `completo`, y la pantalla lo marca.
 */
export function evolucion(estado, hoy) {
  return mesesConRegistro(estado, hoy).map((mes) => {
    const r = resumenDelMes(estado, mes, hoy);
    const vacio = r.anotados === 0;
    const fechas = fechasDelMes(mes);
    const desde = fechas[0];
    const hasta = fechas[fechas.length - 1];
    const conRescate = new Set(estado.tomas.filter((t) => t.fecha >= desde && t.fecha <= hasta).map((t) => t.fecha));
    return {
      mes,
      promedio: r.promedio,
      grupos: vacio ? null : r.grupos,
      anotados: r.anotados,
      sinAnotar: r.sinAnotar,
      completo: r.completo,
      enCurso: r.enCurso,
      convertidos: r.convertidos,
      diasConRescate: vacio ? null : conRescate.size,
      rescate: consumoPorFamilia(estado, desde, hasta),
    };
  });
}

