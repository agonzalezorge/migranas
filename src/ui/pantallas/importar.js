// La sección para importar el Excel viejo (CU-12), con su previa.
//
// Antes de escribir nada muestra **qué va a entrar**: cuántos días, de qué
// fecha a qué fecha, la tabla de la recodificación con cuántos días caen en
// cada tramo, las tomas por categoría, qué no se pudo leer y por qué, y si lo
// leído coincide con las filas de resumen del propio Excel (PLAN, T-009).
//
// Devuelve texto: no toca el navegador, así que se prueba con `node --test`.

import { escapar } from '../../core/html.js';
import { formatearFechaCorta, formatearFechaLarga } from '../../core/fechas.js';
import { planDeImportacion, cuantos } from '../../core/importar.js';
import { nombreDeFamilia } from '../../core/modelo.js';
import { dibujarMensaje } from './mensaje.js';

/**
 * @param {object} datos
 * @param {object} datos.estado
 * @param {object|null} datos.importacion  `{ nombre, error }` o `{ nombre, interpretado }`, mientras se decide
 * @param {boolean} datos.editable
 * @param {object|null} datos.mensaje
 */
export function dibujarImportacion({ estado, importacion, editable, mensaje = null }) {
  const yaSeHizo = estado.recodificadoEl
    ? `<p>Ya importaste el Excel el ${escapar(formatearFechaLarga(estado.recodificadoEl))}. Los días de antes de
      diciembre se convirtieron de la escala 1 a 10 a la de 1 a 5, y cada uno guarda también su número viejo.</p>`
    : `<p>Para cargar <strong>una sola vez</strong> el Excel donde anotabas antes, de mayo en adelante. Antes de
      guardar nada te muestra qué va a entrar, y lo que ya anotaste acá no se toca.</p>`;
  return `
    <section class="tarjeta importar" id="importar">
      <h2>Importar el Excel</h2>
      ${yaSeHizo}
      ${dibujarMensaje(mensaje)}
      ${importacion ? dibujarPrevia(estado, importacion) : `
      <div class="acciones">
        <label class="boton secundario${editable ? '' : ' apagado'}">Elegir el Excel
          <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            data-cambio="excel" class="oculto"${editable ? '' : ' disabled'}>
        </label>
      </div>`}
    </section>`;
}

function dibujarPrevia(estado, { nombre, error, interpretado }) {
  if (error) {
    return `
      <div class="previa" role="alert">
        <p><strong>${escapar(nombre)}</strong>: ${escapar(error)}</p>
        <button type="button" class="secundario" data-accion="cancelar-importacion">Cerrar</button>
      </div>`;
  }

  // Un libro en el que ninguna hoja se pudo leer no es "nada nuevo": es otro
  // archivo, o este con otra forma. Se dice eso, con el motivo de cada hoja.
  if (interpretado.hojasLeidas === 0) {
    return `
      <div class="previa" role="alert">
        <p><strong>${escapar(nombre)}</strong> no parece el Excel de las migrañas: ninguna hoja tiene el nombre
        de un mes con las columnas de siempre.</p>
        <ul class="incidencias">${interpretado.avisos.map((a) => `<li>${escapar(a)}</li>`).join('')}</ul>
        <button type="button" class="secundario" data-accion="cancelar-importacion">Cerrar</button>
      </div>`;
  }

  const plan = planDeImportacion(estado, interpretado);
  const hayAlgo = plan.dias.length > 0 || plan.tomas.length > 0;
  const partes = [];

  if (hayAlgo) {
    const tomas = plan.tomas.length > 0
      ? ` y <strong>${escapar(cuantos(plan.tomas.length, 'toma', 'tomas'))}</strong> de rescate, sin hora porque el Excel no la tenía`
      : '';
    partes.push(`<p>Entran <strong>${escapar(cuantos(plan.dias.length, 'día anotado', 'días anotados'))}</strong>${tomas},
        del ${escapar(formatearFechaCorta(plan.desde))} al ${escapar(formatearFechaCorta(plan.hasta))}.</p>`);
  } else {
    partes.push('<p><strong>No hay nada nuevo para importar</strong>: lo que tiene el archivo ya está en la app.</p>');
  }

  if (plan.recodificacion.some((t) => t.porValor.some((n) => n > 0))) partes.push(tablaDeRecodificacion(plan));
  if (plan.escalaNueva.some((n) => n > 0)) partes.push(escalaNueva(plan.escalaNueva));
  if (plan.porMedicamento.length > 0) {
    // La familia que toma cada columna, si todavía no tenía una (T-024).
    const familia = (nombre) => {
      const clave = plan.familias.find((f) => f.medicamento === nombre)?.familia;
      return clave ? `, en la familia ${escapar(nombreDeFamilia(clave))}` : '';
    };
    partes.push(`<p>Las tomas entran una por cada unidad anotada, con el nombre de su columna:</p>
        <ul class="cuentas">${plan.porMedicamento.map((m) => `<li>${escapar(m.medicamento)}: ${escapar(cuantos(m.tomas, 'toma', 'tomas'))}
          en ${escapar(cuantos(m.dias, 'día', 'días'))}${familia(m.medicamento)}</li>`).join('')}</ul>`);
  }
  if (plan.comentarios > 0) {
    partes.push(`<p>${escapar(cuantos(plan.comentarios, 'comentario entra', 'comentarios entran'))} tal cual, como comentario de su día.</p>`);
  }
  if (plan.yaAnotados.length > 0) {
    partes.push(`<p>${escapar(cuantos(plan.yaAnotados.length, 'día ya está anotado', 'días ya están anotados'))} en la app
        y se deja${plan.yaAnotados.length === 1 ? '' : 'n'} como está${plan.yaAnotados.length === 1 ? '' : 'n'}:</p>
        ${fechasSueltas(plan.yaAnotados)}`);
  }
  if (plan.yaConTomas.length > 0) {
    partes.push(`<p>${plan.yaConTomas.length === 1 ? 'Un día ya tiene' : `${plan.yaConTomas.length} días ya tienen`} tomas anotadas en la app;
        las del Excel para ${plan.yaConTomas.length === 1 ? 'ese día' : 'esos días'} no entran, para no contarlas dos veces:</p>
        ${fechasSueltas(plan.yaConTomas)}`);
  }

  partes.push(contraste(interpretado));
  if (interpretado.descartadas.length > 0) {
    const n = interpretado.descartadas.length;
    partes.push(`<p><strong>${n === 1 ? 'Una fila no se pudo leer y no entra' : `${n} filas no se pudieron leer y no entran`}:</strong></p>
        <ul class="incidencias">${interpretado.descartadas.map((d) => `<li>${escapar(`${d.hoja}, fila ${d.fila}: ${d.motivo}`)}</li>`).join('')}</ul>`);
  }
  if (interpretado.avisos.length > 0) {
    partes.push(`<ul class="incidencias">${interpretado.avisos.map((a) => `<li>${escapar(a)}</li>`).join('')}</ul>`);
  }

  if (hayAlgo) {
    partes.push(`<p class="suave">Lo que hay ahora queda apartado antes de importar, y después vas a poder
        deshacerlo. Igual conviene bajar un respaldo antes.</p>`);
  }

  return `
      <div class="previa" role="region" aria-label="Previa de la importación">
        <h3>${escapar(nombre)}</h3>
        ${partes.join('\n        ')}
        <div class="acciones">
          ${hayAlgo ? `<button type="button" class="principal" data-accion="confirmar-importacion">Importar</button>
          <button type="button" class="secundario" data-accion="bajar-respaldo">Bajar un respaldo antes</button>` : ''}
          <button type="button" class="secundario" data-accion="cancelar-importacion">${hayAlgo ? 'Cancelar' : 'Cerrar'}</button>
        </div>
      </div>`;
}

/**
 * La tabla de §7 con cuántos días caen en cada tramo (CU-12): la
 * recodificación se ve antes de confirmarla, no se descubre después.
 */
function tablaDeRecodificacion(plan) {
  const filas = plan.recodificacion.map(({ antes, ahora, porValor }) => {
    const total = porValor.reduce((a, b) => a + b, 0);
    const detalle = antes.length > 1 && total > 0
      ? ` <span class="suave">(${antes.map((v, i) => `${porValor[i]} con ${v}`).join(', ')})</span>`
      : '';
    return `<tr><td>${antes.join(', ')}</td><td>${ahora}</td><td>${total}${detalle}</td></tr>`;
  }).join('');
  return `<table class="recodificacion">
          <caption>Antes de diciembre: de la escala 1 a 10 a la de 1 a 5</caption>
          <thead><tr><th scope="col">Era</th><th scope="col">Queda</th><th scope="col">Días</th></tr></thead>
          <tbody>${filas}</tbody>
        </table>
        <p class="suave">El 1 viejo es dolor leve: queda en 1, no en 0. Cada día guarda también su número viejo.</p>`;
}

function escalaNueva(porNivel) {
  const partes = porNivel
    .map((n, nivel) => (n > 0 ? `nivel ${nivel}: ${n}` : ''))
    .filter(Boolean);
  const total = porNivel.reduce((a, b) => a + b, 0);
  return `<p>Desde diciembre ya se anotaba de 1 a 5, y entra${total === 1 ? '' : 'n'} sin convertir
        ${escapar(cuantos(total, 'día', 'días'))} (${escapar(partes.join(' · '))}).</p>`;
}

/** Lo leído contra las filas de resumen del Excel, hoja por hoja (L-008). */
function contraste(interpretado) {
  const conDiferencias = interpretado.contraste.filter((c) => c.diferencias.length > 0);
  if (conDiferencias.length === 0) {
    const n = interpretado.contraste.length;
    return `<p class="contraste-bien">Coincide con las filas de resumen del Excel en ${n === 1 ? 'la hoja' : `las ${n} hojas`}:
        el promedio, y los días y consumos de cada columna.</p>`;
  }
  return `<div class="mensaje mensaje-error" role="alert">
          <p><strong>Lo leído no coincide con el resumen del propio Excel.</strong> Revisalo antes de importar:</p>
          <ul>${conDiferencias.flatMap((c) => c.diferencias.map((d) => `<li>${escapar(`${c.hoja}: ${d}`)}</li>`)).join('')}</ul>
        </div>`;
}

/**
 * Todas las fechas, sin tope (RN-04). Si son muchas —volver a elegir el mismo
 * archivo da una por día importado— van en un desplegable: siguen estando
 * todas, pero no tapan lo que importa de la previa.
 */
const MUCHAS_FECHAS = 10;
function fechasSueltas(fechas) {
  const lista = `<p class="fechas-sueltas">${fechas.map((f) => escapar(formatearFechaCorta(f))).join(' · ')}</p>`;
  if (fechas.length <= MUCHAS_FECHAS) return lista;
  return `<details class="fechas"><summary>Ver las ${fechas.length} fechas</summary>${lista}</details>`;
}
