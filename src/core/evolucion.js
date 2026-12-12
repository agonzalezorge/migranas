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

import { resumenDelMes, mesDe, moverMes } from './mes.js';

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
 * enCurso, convertidos }`. `grupos` es `{ debajo, tres, encima }` (D-032).
 * `promedio` y `grupos` son `null` en un mes sin días anotados.
 *
 * Los días de cada grupo de un mes incompleto **son los que se anotaron**: pueden
 * ser más. Por eso cada punto lleva `completo`, y la pantalla lo marca.
 */
export function evolucion(estado, hoy) {
  return mesesConRegistro(estado, hoy).map((mes) => {
    const r = resumenDelMes(estado, mes, hoy);
    const vacio = r.anotados === 0;
    return {
      mes,
      promedio: r.promedio,
      grupos: vacio ? null : r.grupos,
      anotados: r.anotados,
      sinAnotar: r.sinAnotar,
      completo: r.completo,
      enCurso: r.enCurso,
      convertidos: r.convertidos,
    };
  });
}

