// El promedio por día de la semana (CU-07): siete barras, de lunes a domingo.
//
// **Barras horizontales**: en un teléfono, siete barras paradas quedan
// angostas y el nombre del día no entra abajo; acostadas, cada una tiene su
// nombre a la izquierda y su número a la derecha, en una línea.
//
// **El largo va de 0 a 5, siempre**: si la barra más larga llenara el ancho,
// un 2,6 contra un 2,3 parecería una diferencia enorme (como el eje del
// promedio en la evolución, D-026).
//
// **Cada barra dice sobre cuántos días se calculó** (RN-02, CU-07), y un día
// de la semana sin nada anotado no tiene barra ni cero: dice que no hay días.
//
// Devuelve texto: no toca el navegador, se prueba con `node --test`.

import { escapar } from '../../core/html.js';
import { nombreDelDia, formatearFechaNumerica } from '../../core/fechas.js';
import { formatearDecimal } from '../../core/mes.js';
import { NIVEL_MAXIMO } from '../../core/escala.js';
import { promedioPorDiaDeLaSemana } from '../../core/semana.js';
import { capitalizar } from './mes.js';

/** Qué parte del ancho ocupa una barra, en porcentaje con dos decimales. */
export const largoDeBarra = (promedio) => Math.round((promedio / NIVEL_MAXIMO) * 10000) / 100;

function barra(d) {
  const nombre = capitalizar(nombreDelDia(d.dia));
  if (d.promedio === null) {
    return `
        <li class="sin-dias">
          <span class="nombre-dia">${nombre}</span>
          <span class="pista" aria-hidden="true"></span>
          <span class="valor suave">sin días anotados</span>
        </li>`;
  }
  return `
        <li>
          <span class="nombre-dia">${nombre}</span>
          <span class="pista" aria-hidden="true"><span class="barra" style="width: ${largoDeBarra(d.promedio)}%"></span></span>
          <span class="valor"><strong>${formatearDecimal(d.promedio)}</strong>
            <span class="suave">${d.anotados === 1 ? '1 día' : `${d.anotados} días`}</span></span>
        </li>`;
}

/**
 * @param {object} datos
 * @param {string} datos.hoy
 * @param {object} datos.estado
 */
export function dibujarSemana({ hoy, estado }) {
  const r = promedioPorDiaDeLaSemana(estado, hoy);
  // Sin nada anotado, la evolución ya lo dice arriba: no hace falta otra
  // tarjeta vacía.
  if (r.anotados === 0) return '';
  const convertidos = r.convertidos === 0 ? '' : `
      <p class="suave">${r.convertidos === 1 ? 'Incluye 1 día anotado' : `Incluye ${r.convertidos} días anotados`} en la
      escala de 1 a 10 y convertido${r.convertidos === 1 ? '' : 's'} a la de 1 a 5.</p>`;
  return `
    <section class="tarjeta semana" id="semana">
      <h2>Por día de la semana</h2>
      <p class="suave">El promedio de cada día, con todo lo anotado del
        ${escapar(formatearFechaNumerica(r.desde))} al ${escapar(formatearFechaNumerica(r.hasta))}.
        Al lado, sobre cuántos días se calculó.</p>
      <ul class="barras-semana">${r.dias.map(barra).join('')}
        <li class="eje" aria-hidden="true"><span></span><span class="pista"><span>0</span><span>5</span></span><span></span></li>
      </ul>${convertidos}
    </section>`;
}
