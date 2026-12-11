// La pantalla de inicio. Por ahora dice qué día es, cuántos días hay anotados
// y, si al leer lo guardado pasó algo, qué pasó.
//
// Es una función que recibe datos y devuelve texto: no toca el navegador, así
// que se prueba con `node --test`. Dibujar es cosa de `app.js`.

import { formatearFechaLarga } from '../../core/fechas.js';
import { escapar } from '../../core/html.js';

/**
 * @param {object} datos
 * @param {string} datos.version     la versión de la app
 * @param {string} datos.hoy         la fecha de hoy, AAAA-MM-DD
 * @param {object} datos.lectura     lo que devolvió `leerEstado`
 * @param {boolean} datos.guarda     si este navegador puede guardar algo
 */
export function dibujarInicio({ version, hoy, lectura, guarda }) {
  const anotados = Object.keys(lectura.estado.dias).length;
  return `
    <header class="encabezado">
      <h1>Migrañas</h1>
      <span class="version">v${escapar(version)}</span>
    </header>
    ${guarda ? '' : avisoSinGuardar()}
    ${lectura.incidencias.length > 0 ? avisoDeLectura(lectura) : ''}
    <section class="tarjeta">
      <h2>Hoy es ${escapar(formatearFechaLarga(hoy))}</h2>
      <p>${anotados === 0 ? 'Todavía no hay ningún día anotado.'
        : `${anotados} ${anotados === 1 ? 'día anotado' : 'días anotados'}.`}</p>
      <p class="suave">Anotar el dolor del día llega en la próxima versión.</p>
    </section>`;
}

/**
 * El navegador no deja guardar. Va primero y sin rodeos: el usuario tiene que
 * enterarse **antes** de anotar algo que se va a perder, no después.
 */
function avisoSinGuardar() {
  return `
    <section class="tarjeta aviso-fuerte" role="alert">
      <h2>Este navegador no está guardando nada</h2>
      <p>Lo que anotes se va a perder al cerrar. Suele pasar en una ventana de
      incógnito, o con el almacenamiento de sitios bloqueado.</p>
    </section>`;
}

/**
 * Lo que pasó al leer lo guardado, dicho tal cual. Si una lectura dejó algo
 * afuera, que se sepa: un promedio que cambió sin explicación es peor que un
 * aviso (RN-02).
 */
function avisoDeLectura(lectura) {
  const items = lectura.incidencias.map((texto) => `<li>${escapar(texto)}</li>`).join('');
  const sinGuardar = lectura.puedeGuardar ? ''
    : '<p><strong>Para no pisar nada, la app no va a guardar cambios.</strong></p>';
  return `
    <section class="tarjeta aviso-fuerte" role="alert">
      <h2>Al leer tus datos pasó algo</h2>
      <ul class="incidencias">${items}</ul>
      ${sinGuardar}
    </section>`;
}
