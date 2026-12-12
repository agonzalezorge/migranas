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
import { usoDeLaFamilia } from '../../core/reglas.js';
import { FAMILIAS, consumosPorMes, SEMANAS_POR_MES } from '../../core/modelo.js';
import { describirRango } from '../../core/tratamientos.js';

const DIAS_CORTOS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];

/**
 * @param {object} datos
 * @param {string} datos.hoy
 * @param {string} datos.mes         AAAA-MM
 * @param {object} datos.estado
 */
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
        <span class="item"><span class="punto-ejemplo" aria-hidden="true"></span> con medicación de rescate</span>
      </p>
    </section>
    ${tarjetaDeResumen(resumen)}
    ${tarjetaDeMedicacion({ ...medicacionDelMes(estado, mes), estado, hoy, esElActual })}`;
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

/** Lo que se aclara cada vez que se muestra el tope de consumos del mes (T-028). */
export const TOPE_DEL_MES = `Los consumos del mes se cuentan contra los de 7 días × ${String(SEMANAS_POR_MES).replace('.', ',')}: una cuenta aproximada, no una regla de tu médico.`;

/**
 * La medicación del mes (CU-08), **por familia** (RN-12, T-026): dos marcas de
 * triptán son triptanes. Días y consumos, cada uno contra su tope si la
 * familia lo tiene: los días contra la regla de días por mes, los consumos
 * contra la de 7 días × 4,5 (T-028).
 *
 * **En el mes en curso, además, lo que queda** —del mes y de los últimos 7
 * días—, y aparecen también las familias con reglas que todavía no tienen
 * tomas: lo que queda de ellas es todo. Un mes que ya pasó no tiene "queda".
 *
 * **Sin color ni aviso al llegar al máximo** (RN-05): `8/8` se muestra igual
 * que `3/8`. La app cuenta; qué significa lo dice el médico.
 */
function tarjetaDeMedicacion({ rescate, cronicos, estado, hoy, esElActual }) {
  const usadas = new Set(rescate.map((g) => g.familia));
  const sinTomas = esElActual
    ? FAMILIAS.filter((f) => estado.reglas[f.clave] && !usadas.has(f.clave))
      .map((f) => ({ familia: f.clave, nombre: f.nombre, dias: 0, consumos: 0, maximo: estado.reglas[f.clave].diasPorMes ?? null }))
    : [];
  // En el orden de las familias, con los sin familia al final, como vienen.
  const orden = (g) => (g.familia === null ? FAMILIAS.length : FAMILIAS.findIndex((f) => f.clave === g.familia));
  const grupos = [...rescate, ...sinTomas].sort((a, b) => orden(a) - orden(b));
  // "No hay tomas anotadas", no "no tomaste nada": un mes sin tomas anotadas
  // puede ser un mes en que no se anotaron (la misma idea que RN-02).
  const ninguna = rescate.length === 0 ? '<p>No hay tomas de rescate anotadas este mes.</p>' : '';
  const lista = grupos.length === 0 ? ''
    : `<ul class="medicamentos-mes">${grupos.map((g) => familiaDelMes(g, { estado, hoy, esElActual })).join('')}
      </ul>`;
  const aproximado = grupos.some((g) => consumosPorMes(estado.reglas[g.familia])) ? `<p class="suave">${TOPE_DEL_MES}</p>` : '';
  const sinFamilia = rescate.some((g) => g.familia === null)
    ? '<p class="suave">Un medicamento sin familia se cuenta solo. Su familia se elige en Tratamientos.</p>'
    : '';
  const listaCronicos = cronicos.length === 0
    ? '<p class="suave">Ningún tratamiento crónico cargado para este mes.</p>'
    : `<ul class="cronicos-mes">${cronicos.map((t) => `
        <li><strong>${escapar(t.medicamento)}</strong> ${escapar(t.dosis)} · ${escapar(describirRango(t))}</li>`).join('')}
      </ul>`;
  return `
    <section class="tarjeta medicacion" id="medicacion">
      <h2>Medicación</h2>
      ${ninguna}
      ${lista}
      ${aproximado}
      ${sinFamilia}
      <h3>Tratamientos crónicos</h3>
      ${listaCronicos}
    </section>`;
}

/** `3/8`, y en el mes en curso `3/8 · quedan 5`. Sin tope, solo el número. */
function contraElTope(usado, tope, esElActual) {
  if (!tope) return `${usado}`;
  return esElActual ? `${usado}/${tope} · quedan ${Math.max(0, tope - usado)}` : `${usado}/${tope}`;
}

function familiaDelMes(g, { estado, hoy, esElActual }) {
  const reglas = g.familia === null ? null : estado.reglas[g.familia];
  const semana = esElActual && reglas?.porSemana
    ? `
            <li><span>Últimos 7 días</span><strong>${contraElTope(usoDeLaFamilia(estado, g.familia, hoy).semana, reglas.porSemana, true)}</strong></li>`
    : '';
  return `
        <li>
          <h3>${escapar(g.nombre)}${g.familia === null ? ' <span class="suave">(sin familia)</span>' : ''}</h3>
          <ul class="cuentas">
            <li><span>Días con medicación</span><strong>${contraElTope(g.dias, g.maximo, esElActual)}</strong></li>
            <li><span>Consumos</span><strong>${contraElTope(g.consumos, consumosPorMes(reglas), esElActual)}</strong></li>${semana}
          </ul>
        </li>`;
}

export const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
