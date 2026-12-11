// La pantalla del mes (CU-05): un calendario con la rampa del dolor, y debajo
// el resumen.
//
// Tres estados que no se pueden confundir (regla 3), y se ven distintos:
// con dolor (color de la rampa, con su número), sin dolor (el paso 0, con
// "0") y sin anotar (sin relleno y sin número). Los días que todavía no
// pasaron no son "sin anotar": van apagados.
//
// Devuelve texto: no toca el navegador, así que se prueba con `node --test`.

import { escapar } from '../../core/html.js';
import { formatearMes, formatearFechaLarga, formatearFechaCorta } from '../../core/fechas.js';
import { resumenDelMes, moverMes, mesDe, formatearDecimal } from '../../core/mes.js';

const DIAS_CORTOS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];

export function dibujarMes({ hoy, mes, estado }) {
  const resumen = resumenDelMes(estado, mes, hoy);
  const esElActual = mes === mesDe(hoy);
  return `
    <section class="tarjeta mes">
      <nav class="fechas" aria-label="Elegir el mes">
        <button type="button" class="flecha" data-accion="ir-a-mes" data-flecha="mes-anterior" data-mes="${moverMes(mes, -1)}"
          aria-label="Mes anterior">‹</button>
        <div class="fecha-actual"><h2>${escapar(capitalizar(formatearMes(mes)))}</h2></div>
        <button type="button" class="flecha" data-accion="ir-a-mes" data-flecha="mes-siguiente" data-mes="${moverMes(mes, 1)}"
          aria-label="Mes siguiente"${esElActual ? ' disabled' : ''}>›</button>
      </nav>
      ${calendario(resumen, hoy)}
      <p class="leyenda suave">
        <span class="item"><span class="muestra sin-anotar"></span> sin anotar</span>
        <span class="item"><span class="muestra nivel-0"></span> sin dolor</span>
        <span class="item"><span class="punto-ejemplo" aria-hidden="true"></span> con medicación de rescate</span>
      </p>
    </section>
    ${tarjetaDeResumen(resumen)}`;
}

function calendario(resumen, hoy) {
  const vacios = '<span class="celda vacia" aria-hidden="true"></span>'.repeat(resumen.corrimiento);
  const celdas = resumen.dias.map((d) => celda(d, hoy)).join('');
  return `
      <div class="calendario" role="group" aria-label="Días del mes">
        ${DIAS_CORTOS.map((d) => `<span class="dia-semana" aria-hidden="true">${d}</span>`).join('')}
        ${vacios}${celdas}
      </div>`;
}

/**
 * Un día. El número grande es **el nivel** (PRODUCTO §8, regla 3: cada celda
 * lleva su número); la fecha va chica, en la esquina. Tocarlo lleva a ese día.
 */
function celda(d, hoy) {
  const numero = Number(d.fecha.slice(8));
  if (d.tipo === 'futuro') {
    return `<span class="celda futuro" aria-hidden="true"><span class="fecha-celda">${numero}</span></span>`;
  }
  const clase = d.nivel === undefined ? 'sin-anotar' : `nivel-${d.nivel}`;
  const nivel = d.nivel === undefined ? '' : `<span class="nivel-celda">${d.nivel}</span>`;
  const marca = d.conTomas ? '<span class="marca" aria-hidden="true"></span>' : '';
  const estado = d.tipo === 'con dolor' ? `nivel ${d.nivel}` : d.tipo;
  const etiqueta = `${formatearFechaLarga(d.fecha)}: ${estado}${d.conTomas ? ', con medicación' : ''}`;
  return `<button type="button" class="celda ${clase}${d.fecha === hoy ? ' hoy' : ''}" data-accion="ir-a-fecha"
          data-fecha="${d.fecha}" aria-label="${escapar(etiqueta)}"><span class="fecha-celda">${numero}</span>${nivel}${marca}</button>`;
}

/**
 * El resumen. **El promedio nunca va solo**: dice sobre cuántos días se
 * calculó y cuántos faltan (RN-02).
 */
function tarjetaDeResumen(r) {
  const dias = (n) => (n === 1 ? '1 día' : `${n} días`);
  const promedio = r.promedio === null
    ? '<p class="promedio">Sin días anotados: no hay promedio.</p>'
    : `<p class="promedio"><span class="numero-grande">${formatearDecimal(r.promedio)}</span> de promedio,
        sobre ${dias(r.anotados)} ${r.anotados === 1 ? 'anotado' : 'anotados'}.</p>`;
  const faltan = r.sinAnotar === 0 ? '' : `<p><strong>${r.sinAnotar === 1 ? 'Falta 1 día' : `Faltan ${r.sinAnotar} días`}</strong>:
        no entran en el promedio, ni como cero ni como nada.</p>`;
  const cuando = r.recodificadoEl ? ` el ${formatearFechaCorta(r.recodificadoEl)}` : '';
  // Si se corrigió algún día a mano, ya no es "todo el mes": se dice cuántos.
  let quien = 'Este mes se anotó';
  if (r.convertidos < r.anotados) quien = r.convertidos === 1 ? '1 día se anotó' : `${r.convertidos} días se anotaron`;
  const convertidos = r.convertidos === 0 ? '' : `<p class="suave">${quien} en la escala de 1 a 10 y se
        convirtió a la de 1 a 5${escapar(cuando)}: el promedio usa los números convertidos.</p>`;
  let estadoDelMes = 'Mes completo: todos los días anotados.';
  if (r.enCurso) estadoDelMes = 'Mes en curso: incompleto.';
  else if (!r.completo) estadoDelMes = 'Mes incompleto.';
  return `
    <section class="tarjeta resumen">
      <h2>Resumen</h2>
      ${promedio}
      ${convertidos}
      ${faltan}
      <ul class="cuentas">
        <li><span>Con dolor</span><strong>${r.conDolor}</strong></li>
        <li><span>Sin dolor</span><strong>${r.sinDolor}</strong></li>
        <li><span>Sin anotar</span><strong>${r.sinAnotar}</strong></li>
      </ul>
      <p class="suave">${estadoDelMes}</p>
    </section>`;
}

const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
