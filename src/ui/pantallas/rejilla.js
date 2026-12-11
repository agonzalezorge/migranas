// La rejilla (CU-15): una tabla con un mes por columna y los días agrupados
// por día de la semana, con la rampa del dolor en cada celda.
//
// Cada bloque abre con su propia fila de encabezado (el nombre del día y los
// meses): la tabla es larga, y un encabezado solo arriba de todo se pierde al
// bajar. Con uno por bloque, cualquier celda tiene su mes a la vista.
//
// Las cinco celdas se ven distintas (PRODUCTO, CU-15 y §8): el nivel con su
// color y su número; sin anotar, sin relleno y con borde tenue; lo que no
// existió, tachado; lo que todavía no pasó, vacío y apagado.
//
// Devuelve texto: no toca el navegador, así que se prueba con `node --test`.

import { escapar } from '../../core/html.js';
import { nombreDelDia, formatearFechaLarga } from '../../core/fechas.js';
import { formatearDecimal } from '../../core/mes.js';
import { rejilla } from '../../core/rejilla.js';
import { capitalizar } from './mes.js';
import { mesCorto } from './evolucion.js';

function celdaDeRejilla(c) {
  if (c.tipo === 'no existe') {
    return '<td class="rejilla-celda no-existe"><span class="para-lector">no hubo</span></td>';
  }
  if (c.tipo === 'futuro') {
    return '<td class="rejilla-celda futuro"><span class="para-lector">todavía no pasó</span></td>';
  }
  const fecha = escapar(formatearFechaLarga(c.fecha));
  if (c.tipo === 'sin anotar') {
    return `<td class="rejilla-celda sin-anotar" title="${fecha}: sin anotar"><span class="para-lector">sin anotar</span></td>`;
  }
  return `<td class="rejilla-celda nivel-${c.nivel}" title="${fecha}: ${c.tipo === 'sin dolor' ? 'sin dolor' : `nivel ${c.nivel}`}">${c.nivel}</td>`;
}

function bloqueDeRejilla(b, meses) {
  const nombre = escapar(capitalizar(nombreDelDia(b.dia)));
  const filas = b.filas.map((f) => `
          <tr><th scope="row">${f.orden}.º</th>${f.celdas.map(celdaDeRejilla).join('')}</tr>`).join('');
  const pie = b.pie.map((p) => `<td>${p.promedio === null ? '—' : formatearDecimal(p.promedio)}</td>`).join('');
  return `
        <tbody class="bloque">
          <tr class="cabeza-bloque"><th scope="rowgroup">${nombre}</th>${meses.map((m) => `<th scope="col">${mesCorto(m)}</th>`).join('')}</tr>${filas}
          <tr class="pie-bloque"><th scope="row">Promedio</th>${pie}</tr>
        </tbody>`;
}

/**
 * La tarjeta, o nada si no hay ningún día anotado: la evolución, arriba, ya
 * dice que todavía no hay datos.
 */
export function dibujarRejilla({ hoy, estado }) {
  const r = rejilla(estado, hoy);
  if (r.meses.length === 0) return '';
  return `
    <section class="tarjeta rejilla" id="rejilla">
      <h2>Todos los meses, por día de la semana</h2>
      <p class="suave">Cada columna es un mes. Las filas de “Lunes” son el 1.º, 2.º, … lunes
        de cada mes, y así con cada día. Más oscuro es más dolor. El promedio al pie
        de cada bloque no cuenta los días sin anotar.</p>
      <p class="leyenda suave">
        <span class="item"><span class="muestra nivel-0"></span> sin dolor</span>
        <span class="item"><span class="muestra sin-anotar"></span> sin anotar</span>
        <span class="item"><span class="muestra no-existe"></span> ese mes no lo tuvo</span>
      </p>
      <div class="desliza" data-desliza="rejilla">
        <table>${r.bloques.map((b) => bloqueDeRejilla(b, r.meses)).join('')}
        </table>
      </div>
    </section>`;
}
