// La pantalla del mes (CU-05): un calendario con la rampa del dolor, y debajo
// el resumen.
//
// Dos estados que no se pueden confundir (regla 3), y se ven distintos:
// anotado (el color de la rampa, con su número, también el 0) y sin anotar
// (sin relleno y sin número). Los días que todavía no
// pasaron no son "sin anotar": van apagados.
//
// Devuelve texto: no toca el navegador, así que se prueba con `node --test`.

import { escapar } from '../../core/html.js';
import { formatearMes, formatearFechaLarga, formatearFechaCorta } from '../../core/fechas.js';
import { resumenDelMes, moverMes, mesDe, formatearDecimal } from '../../core/mes.js';
import { medicacionDelMes } from '../../core/medicacion.js';
import { describirRango } from '../../core/tratamientos.js';
import { normalizar } from '../../core/texto.js';
import { dibujarMensaje } from './mensaje.js';

const DIAS_CORTOS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];

/**
 * @param {object} datos
 * @param {string} datos.hoy
 * @param {string} datos.mes         AAAA-MM
 * @param {object} datos.estado
 * @param {boolean} datos.editable
 * @param {object|null} datos.mensaje     va en la tarjeta de medicación si `lugar` es 'medicacion'
 * @param {object|null} datos.formulario  `{ cual, valores }` de un máximo que dio error
 */
export function dibujarMes({ hoy, mes, estado, editable = true, mensaje = null, formulario = null }) {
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
        <span class="item"><span class="punto-ejemplo" aria-hidden="true"></span> con medicación de rescate</span>
      </p>
    </section>
    ${tarjetaDeResumen(resumen)}
    ${tarjetaDeMedicacion(medicacionDelMes(estado, mes), { editable, mensaje, formulario })}`;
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
 * Un día. El número grande es **el nivel** (PRODUCTO §8, regla 2: cada celda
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
  const estado = d.nivel === undefined ? d.tipo : `nivel ${d.nivel}`;
  const etiqueta = `${formatearFechaLarga(d.fecha)}: ${estado}${d.conTomas ? ', con medicación' : ''}`;
  return `<button type="button" class="celda ${clase}${d.fecha === hoy ? ' hoy' : ''}" data-accion="ir-a-fecha"
          data-fecha="${d.fecha}" aria-label="${escapar(etiqueta)}"><span class="fecha-celda">${numero}</span>${nivel}${marca}</button>`;
}

/**
 * Los días anotados en sus tres grupos (D-032), como renglones de una lista
 * de cuentas. La usan el mes y la evolución.
 */
export function cuentasDeGrupos(grupos) {
  return `<li><span>Días con menos de 3</span><strong>${grupos.debajo}</strong></li>
        <li><span>Días con 3</span><strong>${grupos.tres}</strong></li>
        <li><span>Días con más de 3</span><strong>${grupos.encima}</strong></li>`;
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
        ${cuentasDeGrupos(r.grupos)}
        <li><span>Sin anotar</span><strong>${r.sinAnotar}</strong></li>
      </ul>
      <p class="suave">${estadoDelMes}</p>
    </section>`;
}

/**
 * La medicación del mes (CU-08). Por cada medicamento de rescate, días y
 * consumos; los días, con su máximo si el usuario fijó uno (RN-07).
 *
 * **Sin color ni aviso al llegar al máximo** (RN-05): `10/10` se muestra igual
 * que `3/10`. La app cuenta; qué significa lo dice el médico.
 */
function tarjetaDeMedicacion({ rescate, cronicos }, { editable, mensaje, formulario }) {
  const apagado = editable ? '' : ' disabled';
  // "No hay tomas anotadas", no "no tomaste nada": un mes sin tomas anotadas
  // puede ser un mes en que no se anotaron (la misma idea que RN-02).
  const lista = rescate.length === 0
    ? '<p>No hay tomas de rescate anotadas este mes.</p>'
    : `<ul class="medicamentos-mes">${rescate.map((m) => medicamentoDelMes(m, { formulario, apagado })).join('')}
      </ul>`;
  const listaCronicos = cronicos.length === 0
    ? '<p class="suave">Ningún tratamiento crónico cargado para este mes.</p>'
    : `<ul class="cronicos-mes">${cronicos.map((t) => `
        <li><strong>${escapar(t.medicamento)}</strong> ${escapar(t.dosis)} · ${escapar(describirRango(t))}</li>`).join('')}
      </ul>`;
  return `
    <section class="tarjeta medicacion" id="medicacion">
      <h2>Medicación</h2>
      ${dibujarMensaje(mensaje?.lugar === 'medicacion' ? mensaje : null)}
      ${lista}
      <h3>Tratamientos crónicos</h3>
      ${listaCronicos}
    </section>`;
}

function medicamentoDelMes(m, { formulario, apagado }) {
  const dias = m.maximoMensual === null ? String(m.dias) : `${m.dias}/${m.maximoMensual}`;
  const cual = `maximo-${normalizar(m.nombre)}`;
  const escrito = formulario?.cual === cual ? formulario.valores.maximo : null;
  const valor = escrito ?? (m.maximoMensual === null ? '' : String(m.maximoMensual));
  const resumen = m.maximoMensual === null ? 'Fijar un máximo de días por mes' : 'Cambiar el máximo de días por mes';
  return `
        <li>
          <h3>${escapar(m.nombre)}</h3>
          <ul class="cuentas">
            <li><span>Días con medicación</span><strong>${dias}</strong></li>
            <li><span>Consumos</span><strong>${m.consumos}</strong></li>
          </ul>
          <details class="accion-periodo"${escrito !== null ? ' open' : ''}>
            <summary>${resumen}</summary>
            <form data-formulario="maximo" data-nombre="${escapar(m.nombre)}">
              <label>Máximo, en días por mes <input type="text" inputmode="numeric" name="maximo"
                value="${escapar(valor)}" autocomplete="off"${apagado}></label>
              <p class="suave">El que te indicó tu médico. Vacío, no hay máximo.</p>
              <button type="submit" class="secundario" data-enviar="${escapar(cual)}"${apagado}>Guardar</button>
            </form>
          </details>
        </li>`;
}

export const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
