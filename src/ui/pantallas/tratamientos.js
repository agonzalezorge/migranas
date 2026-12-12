// La pantalla de tratamientos crónicos (CU-03): los períodos de cada
// medicamento, cargar uno nuevo, cambiar la dosis, terminarlo o quitarlo.
//
// Un período se carga una vez y casi no se toca: por eso las acciones de cada
// uno van plegadas, y la lista se lee como la historia de cada medicamento.
//
// Al pie, los comentarios del registro: los del Excel tienen los tratamientos
// en texto libre, y los períodos se cargan mirándolos (D-006).
//
// Devuelve texto: no toca el navegador, así que se prueba con `node --test`.

import { escapar } from '../../core/html.js';
import { formatearFechaNumerica } from '../../core/fechas.js';
import {
  tratamientosPorMedicamento, medicamentosCronicos, comentariosDelRegistro, describirRango,
} from '../../core/tratamientos.js';
import { antesYDurante } from '../../core/comparar.js';
import { formatearDecimal } from '../../core/mes.js';
import { rescatePorFamilia } from '../../core/medicacion.js';
import { FAMILIAS } from '../../core/modelo.js';
import { dibujarMensaje } from './mensaje.js';

/**
 * @param {object} datos
 * @param {string} datos.hoy
 * @param {object} datos.estado
 * @param {boolean} datos.editable
 * @param {object|null} datos.mensaje     `{ tipo, texto, lugar, deshacer }`; `lugar` es
 *   'familias', 'tratamientos', 'nuevo-tratamiento' o `periodo-<id>`
 * @param {object|null} datos.formulario  `{ cual, valores }`: lo escrito en un formulario
 *   que dio error, para volver a mostrarlo abierto y lleno
 */
export function dibujarTratamientos({ hoy, estado, editable, mensaje = null, formulario = null }) {
  const grupos = tratamientosPorMedicamento(estado, hoy);
  const enLugar = (lugar) => (mensaje?.lugar === lugar ? mensaje : null);
  const apagado = editable ? '' : ' disabled';
  const lista = grupos.length === 0
    ? '<p>Todavía no cargaste ningún tratamiento.</p>'
    : grupos.map((g) => dibujarGrupo(g, { enLugar, formulario, apagado, estado, hoy })).join('');

  return `
    ${tarjetaDeRescate({ estado, apagado, mensaje: enLugar('familias') })}
    <section class="tarjeta tratamientos" id="tratamientos">
      <h2>Tratamientos crónicos</h2>
      <p class="suave">Lo que tomás todos los días, aunque no duela. Cada dosis es un período:
      si cambia, tocá «Cambiar la dosis» y el anterior queda cerrado. No se cuentan como tomas de rescate.</p>
      ${grupos.length === 0 ? '' : `<p class="suave">Debajo de cada período, el dolor antes y durante, sobre la misma
      cantidad de días. <strong>No dice que el tratamiento haya causado el cambio</strong>: pasaron otras cosas
      en el medio, y una migraña cambia sola. Es un número para llevar a la consulta.</p>`}
      ${dibujarMensaje(enLugar('tratamientos'))}
      ${lista}
    </section>
    ${tarjetaNuevo({ estado, enLugar, formulario, apagado })}
    ${tarjetaDeComentarios(comentariosDelRegistro(estado))}`;
}

/**
 * La medicación de rescate por familia (T-024). Cada marca es un medicamento
 * aparte, y se elige en qué familia va: las de una misma familia suman juntas.
 * Los que todavía no tienen familia van primero y se dice cuántos son.
 */
function tarjetaDeRescate({ estado, apagado, mensaje }) {
  const grupos = rescatePorFamilia(estado);
  const sinFamilia = grupos.find((g) => g.familia === null)?.medicamentos.length ?? 0;
  const pendientes = sinFamilia === 0 ? '' : `
      <p class="pendiente">${sinFamilia === 1 ? 'Uno no tiene familia' : `${sinFamilia} no tienen familia`}:
      elegí una, así suma${sinFamilia === 1 ? '' : 'n'} con las otras marcas.</p>`;
  const lista = grupos.length === 0
    ? '<p>Todavía no hay ninguno. Aparecen acá la primera vez que anotás una toma en el Día.</p>'
    : grupos.map((g) => `
      <div class="grupo">
        <h3>${escapar(g.nombre)}</h3>
        <ul class="marcas">${g.medicamentos.map((nombre) => marca(nombre, g.familia, apagado)).join('')}
        </ul>
      </div>`).join('');
  return `
    <section class="tarjeta rescate" id="rescate">
      <h2>Medicación de rescate</h2>
      <p class="suave">Cada marca va en su familia, y las de una misma familia suman juntas:
      dos triptanes distintos son dos triptanes.</p>${pendientes}
      ${dibujarMensaje(mensaje)}
      ${lista}
    </section>`;
}

function marca(nombre, familia, apagado) {
  const opciones = [['', 'Sin familia'], ...FAMILIAS.map((f) => [f.clave, f.nombre])]
    .map(([clave, texto]) => `<option value="${clave}"${(familia ?? '') === clave ? ' selected' : ''}>${escapar(texto)}</option>`)
    .join('');
  return `
          <li>
            <span class="nombre">${escapar(nombre)}</span>
            <select data-cambio="familia" data-nombre="${escapar(nombre)}" aria-label="Familia de ${escapar(nombre)}"${apagado}>${opciones}</select>
          </li>`;
}

function dibujarGrupo(grupo, contexto) {
  return `
      <div class="grupo">
        <h3>${escapar(grupo.medicamento)}</h3>
        <ol class="periodos">${grupo.periodos.map((p) => dibujarPeriodo(p, contexto)).join('')}
        </ol>
      </div>`;
}

function dibujarPeriodo(p, { enLugar, formulario, apagado, estado, hoy }) {
  const estadoDelPeriodo = p.porEmpezar ? 'todavía no empezó'
    : `${p.dias === 1 ? '1 día' : `${p.dias} días`}${p.enCurso ? ', en curso' : ''}`;
  const valores = (cual) => (formulario?.cual === cual ? formulario.valores : null);
  const abierto = (cual) => (formulario?.cual === cual ? ' open' : '');

  const cualDosis = `dosis-${p.id}`;
  const dosis = valores(cualDosis);
  const cambiarDosis = p.fin !== null ? '' : `
            <details class="accion-periodo"${abierto(cualDosis)}>
              <summary>Cambiar la dosis</summary>
              <form data-formulario="cambiar-dosis" data-id="${p.id}">
                <label>Dosis nueva <input type="text" name="dosis" value="${escapar(dosis?.dosis ?? '')}" autocomplete="off"${apagado}></label>
                <label>Desde <input type="date" name="desde" value="${escapar(dosis?.desde ?? '')}"${apagado}></label>
                <button type="submit" class="secundario" data-enviar="${cualDosis}"${apagado}>Cambiar</button>
              </form>
            </details>`;

  const cualFin = `fin-${p.id}`;
  const fin = valores(cualFin);
  return `
          <li class="periodo${p.enCurso ? ' en-curso' : ''}">
            <p><strong>${escapar(p.dosis)}</strong> · ${escapar(describirRango(p))} · ${escapar(estadoDelPeriodo)}</p>
            ${tablaAntesYDurante(antesYDurante(estado, p, hoy))}
            ${dibujarMensaje(enLugar(`periodo-${p.id}`))}${cambiarDosis}
            <details class="accion-periodo"${abierto(cualFin)}>
              <summary>${p.fin === null ? 'Terminó' : 'Cambiar cuándo terminó'}</summary>
              <form data-formulario="fin-tratamiento" data-id="${p.id}">
                <label>Último día <input type="date" name="fin" value="${escapar(fin ? fin.fin : p.fin ?? '')}"${apagado}></label>
                <p class="suave">Vacío: lo seguís tomando.</p>
                <button type="submit" class="secundario" data-enviar="${cualFin}"${apagado}>Guardar</button>
              </form>
            </details>
            <button type="button" class="enlace" data-accion="quitar-tratamiento" data-id="${p.id}"${apagado}>Quitar este período</button>
          </li>`;
}

/**
 * El antes y el durante de un período (CU-09), en una tabla de dos columnas.
 * Sin colores ni flechas (RN-05): dos números, uno al lado del otro.
 */
function tablaAntesYDurante(comparacion) {
  if (comparacion === null) return '';
  const { antes, durante } = comparacion;
  const promedio = (g) => (g.promedio === null ? '—' : formatearDecimal(g.promedio));
  const grupo = (g, cual) => (g.anotados === 0 ? '—' : String(g.grupos[cual]));
  const fecha = formatearFechaNumerica;
  const dias = durante.dias === 1 ? 'el día anterior' : `los ${durante.dias} días anteriores`;
  const sinAntes = antes.anotados > 0 ? ''
    : '<p class="suave">Antes de que empezara no hay días anotados: no hay con qué comparar.</p>';
  return `
            <table class="antes-durante">
              <caption>Antes: ${dias}, del ${fecha(antes.desde)} al ${fecha(antes.hasta)}.
                Durante: del ${fecha(durante.desde)} al ${fecha(durante.hasta)}.</caption>
              <thead><tr><td></td><th scope="col">Antes</th><th scope="col">Durante</th></tr></thead>
              <tbody>
                <tr><th scope="row">Promedio</th><td>${promedio(antes)}</td><td>${promedio(durante)}</td></tr>
                <tr><th scope="row">Días con menos de 3</th><td>${grupo(antes, 'debajo')}</td><td>${grupo(durante, 'debajo')}</td></tr>
                <tr><th scope="row">Días con 3</th><td>${grupo(antes, 'tres')}</td><td>${grupo(durante, 'tres')}</td></tr>
                <tr><th scope="row">Días con más de 3</th><td>${grupo(antes, 'encima')}</td><td>${grupo(durante, 'encima')}</td></tr>
                <tr><th scope="row">Días anotados</th><td>${antes.anotados} de ${antes.dias}</td><td>${durante.anotados} de ${durante.dias}</td></tr>
              </tbody>
            </table>${sinAntes}`;
}

function tarjetaNuevo({ estado, enLugar, formulario, apagado }) {
  const v = formulario?.cual === 'tratamiento' ? formulario.valores : {};
  const cronicos = medicamentosCronicos(estado);
  return `
    <section class="tarjeta nuevo-tratamiento" id="nuevo-tratamiento">
      <h2>Agregar un tratamiento</h2>
      <form data-formulario="tratamiento" class="formulario">
        <label>Medicamento <input type="text" name="medicamento" list="cronicos" autocomplete="off"
          value="${escapar(v.medicamento ?? '')}"${apagado}></label>
        ${cronicos.length > 0 ? `<datalist id="cronicos">${cronicos.map((n) => `<option value="${escapar(n)}"></option>`).join('')}</datalist>` : ''}
        <label>Dosis <input type="text" name="dosis" autocomplete="off" value="${escapar(v.dosis ?? '')}"${apagado}></label>
        <label>Desde <input type="date" name="inicio" value="${escapar(v.inicio ?? '')}"${apagado}></label>
        <label>Hasta <input type="date" name="fin" value="${escapar(v.fin ?? '')}"${apagado}></label>
        <p class="suave">Si lo seguís tomando, dejá «Hasta» vacío. Si la dosis cambió en el medio,
        cargá la primera y después usá «Cambiar la dosis».</p>
        ${dibujarMensaje(enLugar('nuevo-tratamiento'))}
        <button type="submit" class="principal" data-enviar="tratamiento"${apagado}>Agregar</button>
      </form>
    </section>`;
}

/** Todos, sin tope (RN-04), plegados: son para consultar, no para leer siempre. */
function tarjetaDeComentarios(comentarios) {
  if (comentarios.length === 0) return '';
  return `
    <section class="tarjeta comentarios">
      <details>
        <summary>Comentarios anotados (${comentarios.length})</summary>
        <p class="suave">Si anotabas los tratamientos en los comentarios del Excel, están acá para
        cargarlos como períodos. La app no los interpreta sola.</p>
        <ul class="lista-comentarios">${comentarios.map((c) => `
          <li><span class="fecha-comentario">${escapar(formatearFechaNumerica(c.fecha))}</span> ${escapar(c.comentario)}</li>`).join('')}
        </ul>
      </details>
    </section>`;
}
