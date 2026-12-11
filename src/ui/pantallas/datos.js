// La sección del respaldo (CU-11): bajar los datos, volver a cargarlos, y las
// copias que la app apartó por las dudas.
//
// Dice con todas las letras lo que más importa de esta app y que nadie lee:
// **lo guardado en el teléfono es la única copia**, y el respaldo es la única
// red de seguridad (PLAN, T-005).
//
// Devuelve texto: no toca el navegador, así que se prueba con `node --test`.

import { escapar } from '../../core/html.js';
import { formatearFechaLarga, formatearFechaCorta, diasEntre, fechaLocalISO } from '../../core/fechas.js';
import { PREFIJO_RESCATE } from '../../datos/almacenamiento.js';

/**
 * @param {object} datos
 * @param {string} datos.hoy
 * @param {string|null} datos.ultimoRespaldo  AAAA-MM-DD, o `null` si nunca
 * @param {string|null} datos.persistencia    'sí', 'no', 'no se sabe', o `null` si todavía no contestó
 * @param {object|null} datos.carga           `{ nombre, error }` o `{ nombre, previa }`, mientras se decide
 * @param {string[]} datos.copias             claves de las copias apartadas
 * @param {boolean} datos.editable            si se puede cargar un respaldo
 * @param {object|null} datos.mensaje
 */
export function dibujarDatos({ hoy, ultimoRespaldo, persistencia, carga, copias, editable, mensaje = null }) {
  return `
    <section class="tarjeta respaldo" id="respaldo">
      <h2>Tu respaldo</h2>
      <p>${persistenciaEnPalabras(persistencia)} <strong>El respaldo es la única copia fuera de este teléfono.</strong></p>
      <p class="suave">${escapar(ultimoEnPalabras(hoy, ultimoRespaldo))}</p>
      ${mensaje ? `<p class="mensaje mensaje-${mensaje.tipo}" role="${mensaje.tipo === 'error' ? 'alert' : 'status'}">${escapar(mensaje.texto)}</p>` : ''}
      <div class="acciones">
        <button type="button" class="principal" data-accion="bajar-respaldo">Bajar un respaldo</button>
        <label class="boton secundario${editable ? '' : ' apagado'}">Cargar un respaldo
          <input type="file" accept=".json,application/json" data-cambio="archivo" class="oculto"${editable ? '' : ' disabled'}>
        </label>
      </div>
      <p class="suave">Guardalo fuera del teléfono: en tu computadora, o donde guardes tus documentos.
      Tiene datos de salud; antes de mandárselo a alguien, pensalo.</p>
      ${carga ? dibujarCarga(carga) : ''}
      ${copias.length > 0 ? dibujarCopias(copias) : ''}
    </section>`;
}

/** Lo que contestó el navegador cuando se le pidió no borrar los datos. */
function persistenciaEnPalabras(persistencia) {
  if (persistencia === 'sí') {
    return 'El navegador aceptó no borrar estos datos por su cuenta. Igual se pierden si borrás ' +
      'los datos del navegador, desinstalás la app o perdés el teléfono.';
  }
  if (persistencia === 'no') {
    return 'El navegador <strong>no</strong> prometió conservar estos datos: si se queda sin espacio, ' +
      'puede borrarlos sin avisar.';
  }
  return 'No se sabe si el navegador va a conservar estos datos.';
}

/** Cuándo fue el último respaldo. Lo dice como un dato, sin alarmas (RN-05). */
function ultimoEnPalabras(hoy, ultimo) {
  if (ultimo === null) return 'Todavía no bajaste ningún respaldo desde este teléfono.';
  const dias = diasEntre(ultimo, hoy);
  if (dias <= 0) return 'Bajaste un respaldo hoy.';
  if (dias === 1) return 'El último respaldo lo bajaste ayer.';
  return `El último respaldo lo bajaste hace ${dias} días (${formatearFechaCorta(ultimo)}).`;
}

/**
 * La previa de un respaldo elegido: qué trae y **qué se perdería**. Recién con
 * esto a la vista se puede decidir (D-019).
 */
function dibujarCarga({ nombre, error, previa }) {
  if (error) {
    return `
      <div class="previa" role="alert">
        <p><strong>${escapar(nombre)}</strong>: ${escapar(error)}</p>
        <button type="button" class="secundario" data-accion="cancelar-carga">Cerrar</button>
      </div>`;
  }

  const de = previa.exportado ? `Es un respaldo del ${formatearFechaLarga(previa.exportado)}` : 'El archivo no dice de qué día es';
  const app = previa.versionApp ? `, hecho con la versión ${previa.versionApp}` : '';
  const extras = [
    previa.tomas > 0 ? `${previa.tomas} ${previa.tomas === 1 ? 'toma' : 'tomas'}` : '',
    previa.tratamientos > 0 ? `${previa.tratamientos} ${previa.tratamientos === 1 ? 'tratamiento' : 'tratamientos'}` : '',
  ].filter(Boolean);
  const trae = `Trae ${contar(previa.diasEnArchivo)}${extras.length > 0 ? `, ${extras.join(' y ')}` : ''}.`;

  const lineas = [
    `<p>${escapar(`${de}${app}.`)} ${escapar(trae)}</p>`,
    previa.diasAhora === 0
      ? '<p>En este teléfono no hay ningún día anotado: se carga lo del archivo.</p>'
      : `<p>Ahora tenés ${escapar(contar(previa.diasAhora))}. <strong>Cargarlo reemplaza todo lo que hay</strong> por lo del archivo.</p>`,
  ];
  if (previa.sePierden.length > 0) {
    const uno = previa.sePierden.length === 1;
    lineas.push(`<p><strong>${uno ? 'Se perdería un día anotado' : `Se perderían ${previa.sePierden.length} días anotados`}</strong> que tenés ahora y el archivo no tiene:</p>
        ${listaDeFechas(previa.sePierden)}`);
  }
  if (previa.cambian.length > 0) {
    lineas.push(`<p>${escapar(contar(previa.cambian.length, 'cambiaría', 'cambiarían'))} por lo que dice el archivo:</p>
        ${listaDeFechas(previa.cambian)}`);
  }
  if (previa.incidencias.length > 0) {
    lineas.push(`<p>Al leer el archivo:</p>
        <ul class="incidencias">${previa.incidencias.map((t) => `<li>${escapar(t)}</li>`).join('')}</ul>`);
  }
  if (previa.diasAhora > 0) {
    lineas.push('<p class="suave">Lo que hay ahora no se borra: queda apartado, y se puede volver a bajar desde acá.</p>');
  }

  return `
      <div class="previa" role="region" aria-label="Previa del respaldo">
        <h3>${escapar(nombre)}</h3>
        ${lineas.join('\n        ')}
        <div class="acciones">
          <button type="button" class="principal" data-accion="confirmar-carga">${previa.diasAhora === 0 ? 'Cargar este respaldo' : 'Reemplazar con este respaldo'}</button>
          <button type="button" class="secundario" data-accion="cancelar-carga">Cancelar</button>
        </div>
      </div>`;
}

function contar(n, singular = null, plural = null) {
  if (singular) return `${n === 1 ? 'Un día' : `${n} días`} ${n === 1 ? singular : plural}`;
  return n === 1 ? '1 día anotado' : `${n} días anotados`;
}

/** Todas las fechas, sin tope (RN-04): si son ochenta, son ochenta. */
function listaDeFechas(fechas) {
  return `<p class="fechas-sueltas">${fechas.map((f) => escapar(formatearFechaCorta(f))).join(' · ')}</p>`;
}

/**
 * Las copias que la app apartó: al encontrar algo que no entendía, o al cargar
 * un respaldo encima. Sin esta lista, "quedó apartado" sería una promesa sin
 * forma de cumplirse.
 */
function dibujarCopias(copias) {
  const filas = [...copias].reverse().map((clave) => `
          <li><span>${escapar(momentoDeLaCopia(clave))}</span>
            <button type="button" class="secundario" data-accion="bajar-copia" data-clave="${escapar(clave)}">Bajar</button></li>`).join('');
  return `
      <details class="copias">
        <summary>Copias apartadas (${copias.length})</summary>
        <p class="suave">Lo que la app guardó aparte antes de reemplazar o descartar algo. Se baja como
        archivo, y si era un respaldo válido se puede volver a cargar.</p>
        <ul>${filas}</ul>
      </details>`;
}

/** "11/12/2026 12:05", en la hora del teléfono, a partir de la clave de la copia. */
export function momentoDeLaCopia(clave) {
  const instante = new Date(clave.slice(PREFIJO_RESCATE.length));
  if (Number.isNaN(instante.getTime())) return clave.slice(PREFIJO_RESCATE.length);
  const [anio, mes, dia] = fechaLocalISO(instante).split('-');
  const hora = `${String(instante.getHours()).padStart(2, '0')}:${String(instante.getMinutes()).padStart(2, '0')}`;
  return `${Number(dia)}/${Number(mes)}/${anio} ${hora}`;
}

/** El nombre del archivo para bajar una copia apartada. */
export function nombreDeLaCopia(clave) {
  return `migranas-copia-${clave.slice(PREFIJO_RESCATE.length).replace(/[:.]/g, '-')}.json`;
}
