// Cruzar etiquetas con el dolor (CU-10): por cada etiqueta, el promedio de los
// días que la tienen, el de los días siguientes y el de los demás días
// anotados (T-028), cada uno con sobre cuántos días se calculó (RN-02).
//
// Sin colores ni flechas de "más" o "menos" (RN-05): son dos números, y la
// tarjeta dice que dos números distintos no dicen qué causó qué.
//
// Devuelve texto: no toca el navegador, se prueba con `node --test`.

import { escapar } from '../../core/html.js';
import { formatearDecimal } from '../../core/mes.js';
import { cruceDeEtiquetas, inicioDeLasEtiquetas } from '../../core/etiquetas.js';
import { formatearFechaNumerica } from '../../core/fechas.js';

const cuantosDias = (n) => (n === 1 ? '1 día' : `${n} días`);

function lado(titulo, g) {
  const valor = g.promedio === null
    ? '<span class="suave">sin días</span>'
    : `<strong>${formatearDecimal(g.promedio)}</strong> <span class="suave">${cuantosDias(g.anotados)}</span>`;
  return `<li><span>${titulo}</span><span class="valor-cruce">${valor}</span></li>`;
}

/**
 * @param {object} datos
 * @param {string} datos.hoy
 * @param {object} datos.estado
 */
export function dibujarEtiquetas({ hoy, estado }) {
  // Sin nada anotado, la evolución ya lo dice arriba.
  if (Object.keys(estado.dias).length === 0) return '';
  const cruces = cruceDeEtiquetas(estado, hoy);
  const desde = inicioDeLasEtiquetas(estado, hoy);
  const lista = cruces.length === 0
    ? '<p>Ningún día tiene etiquetas todavía. Se agregan en el detalle de cada día.</p>'
    : `<ul class="cruces">${cruces.map((c) => `
        <li>
          <h3>${escapar(c.etiqueta)}</h3>
          <ul class="cuentas">
            ${lado('Días con la etiqueta', c.con)}
            ${lado('El día siguiente', c.siguiente)}
            ${lado('Los demás días', c.demas)}
          </ul>
        </li>`).join('')}
      </ul>`;
  return `
    <section class="tarjeta etiquetas" id="etiquetas">
      <h2>Por etiqueta</h2>
      <p class="suave">El promedio de dolor de los días con cada etiqueta, el de los días
        siguientes (sin la etiqueta, después de uno con ella) y el de los demás días
        anotados. Que sean distintos no dice qué causó qué.</p>${desde === null ? '' : `
      <p class="suave">Cuenta desde el ${formatearFechaNumerica(desde)}, el primer día con alguna
        etiqueta: los días de antes no las tenían, y no entran.</p>`}
      ${lista}
    </section>`;
}
