// La pantalla de inicio: el formulario del día (CU-01).
//
// **El caso que define la app**: abrir y anotar en un toque, con el pulgar, un
// día que duele. Por eso lo primero debajo de la fecha son los seis botones del
// nivel, grandes, y todo lo demás va debajo y es opcional.
//
// Anotar un día viejo no es otra pantalla: es este mismo formulario con otra
// fecha (T-004). Lo que cambia es la fecha de arriba.
//
// Es una función que recibe datos y devuelve texto: no toca el navegador, así
// que se prueba con `node --test`. Escuchar los toques es cosa de `app.js`.

import { formatearFechaLarga, formatearFechaCorta, sumarDias, diasEntre } from '../../core/fechas.js';
import { escapar } from '../../core/html.js';
import { duracionEnMinutos } from '../../core/modelo.js';
import { SIN_DOLOR, NIVEL_MAXIMO } from '../../core/escala.js';
import { diasSinAnotar, tomasDelDia, medicamentosDeRescate, describirToma } from '../../core/anotar.js';
import { normalizar } from '../../core/texto.js';
import { dibujarDatos } from './datos.js';
import { dibujarMensaje } from './mensaje.js';
import { dibujarImportacion } from './importar.js';
import { dibujarMes } from './mes.js';
import { dibujarTratamientos } from './tratamientos.js';
import { dibujarEvolucion } from './evolucion.js';
import { dibujarSemana } from './semana.js';
import { dibujarEtiquetas } from './etiquetas.js';
import { dibujarRejilla } from './rejilla.js';
import { dibujarInstrucciones } from './instrucciones.js';
import { mesDe } from '../../core/mes.js';

/**
 * @param {object} datos
 * @param {string} datos.version   la versión de la app
 * @param {string} datos.hoy       la fecha de hoy, AAAA-MM-DD
 * @param {string} datos.fecha     el día que se está anotando
 * @param {object} datos.estado    el estado actual
 * @param {object} datos.lectura   lo que devolvió `leerEstado` al abrir
 * @param {boolean} datos.guarda   si este navegador puede guardar algo
 * @param {string} datos.ahora     la hora de ahora, HH:MM: la que trae una toma nueva de hoy
 * @param {object|null} datos.borrador  `{ hora, cantidad }` escritos y todavía sin anotar
 * @param {object} datos.respaldo  `{ ultimoRespaldo, persistencia, carga, copias }`, ver `datos.js`
 * @param {string} datos.pantalla  'dia', 'mes', 'evolucion' (las dos de Resumen), 'tratamientos' o 'datos'
 * @param {string|null} datos.mesEvolucion  el mes elegido en el gráfico de la evolución
 * @param {string} datos.mes       el mes que se mira en la pantalla del mes, AAAA-MM
 * @param {object|null} datos.mensaje  `{ tipo: 'error' | 'aviso', texto, lugar: 'dia' | 'detalle' }`;
 *   va en la tarjeta donde se tocó, para que se lea donde se está mirando
 */
export function dibujarInicio({
  version, hoy, ahora, fecha, estado, lectura, guarda, respaldo, borrador = null, mensaje = null,
  pantalla = 'dia', mes = mesDe(fecha), importacion = null, formulario = null, mesEvolucion = null,
}) {
  // Si la lectura dijo que no se puede guardar sin pisar algo, no se deja
  // tocar nada: anotar algo que no se va a poder guardar es peor que no poder.
  const editable = lectura.puedeGuardar;
  return `
    <header class="encabezado">
      <h1>Migrañas</h1>
      <span class="version">v${escapar(version)}</span>
    </header>
    ${guarda ? '' : avisoSinGuardar()}
    ${lectura.incidencias.length > 0 ? avisoDeLectura(lectura) : ''}
    ${pantalla === 'mes' || pantalla === 'evolucion' ? navegacionDelResumen(pantalla) : ''}
    ${pantalla === 'mes' ? dibujarMes({ hoy, mes, estado, editable, mensaje, formulario }) : ''}
    ${pantalla === 'evolucion' ? dibujarEvolucion({ hoy, estado, mesEvolucion }) + dibujarRejilla({ hoy, estado }) + dibujarSemana({ hoy, estado }) + dibujarEtiquetas({ hoy, estado }) : ''}
    ${pantalla === 'tratamientos' ? dibujarTratamientos({ hoy, estado, editable, mensaje, formulario }) : ''}
    ${pantalla !== 'datos' ? '' : `
    ${dibujarDatos({ hoy, ...respaldo, editable, mensaje: mensajePara('respaldo', mensaje) })}
    ${dibujarImportacion({ estado, importacion, editable, mensaje: mensajePara('importar', mensaje) })}
    ${dibujarInstrucciones()}`}
    ${pantalla !== 'dia' ? '' : `
    ${Object.keys(estado.dias).length === 0 ? primeraVez() : ''}
    ${tarjetaDelDia({ hoy, fecha, estado, editable, guarda, mensaje: mensajePara('dia', mensaje) })}
    ${estado.dias[fecha] ? tarjetaDeDetalle({ fecha, estado, editable, mensaje: mensajePara('detalle', mensaje) }) : ''}
    ${tarjetaDeTomas({ hoy, ahora, fecha, estado, editable, borrador, mensaje: mensajePara('tomas', mensaje) })}
    ${tarjetaDeHuecos({ hoy, fecha, estado })}`}
    ${navegacion(pantalla)}`;
}

/**
 * Las cuatro pantallas, en una barra fija **abajo**, como en Viajecor: en un
 * teléfono sostenido con una mano, arriba es donde el pulgar no llega (D-033).
 * Van siempre a la vista: un menú escondido es una pantalla que nadie
 * encuentra. "Resumen" agrupa el mes y la evolución.
 */
export const PESTANIAS = [
  ['dia', 'Día', '●'],
  ['resumen', 'Resumen', '▦'],
  ['tratamientos', 'Tratamientos', '℞'],
  ['datos', 'Datos', '⇅'],
];

/** La pestaña de la barra que corresponde a una pantalla. */
export const pestaniaDe = (pantalla) => (pantalla === 'mes' || pantalla === 'evolucion' ? 'resumen' : pantalla);

function navegacion(actual) {
  const elegida = pestaniaDe(actual);
  return `
    <nav class="barra-pantallas" aria-label="Pantallas">
      ${PESTANIAS.map(([clave, nombre, icono]) => `<button type="button" class="pestania" data-accion="ir-a-pantalla" data-pantalla="${clave}"
        aria-current="${clave === elegida ? 'page' : 'false'}"><span class="icono" aria-hidden="true">${icono}</span><span>${nombre}</span></button>`).join('')}
    </nav>`;
}

/** Dentro de Resumen, el mes o la evolución: dos vistas de los mismos datos. */
function navegacionDelResumen(actual) {
  return `
    <nav class="pestanias" aria-label="Qué resumen">
      ${[['mes', 'Mes'], ['evolucion', 'Evolución']].map(([clave, nombre]) => `<button type="button" data-accion="ir-a-pantalla" data-pantalla="${clave}"
        aria-current="${clave === actual ? 'page' : 'false'}">${nombre}</button>`).join('')}
    </nav>`;
}

/**
 * Mientras no haya nada anotado, una invitación a las instrucciones (CU-14).
 * Con el primer día anotado desaparece; las instrucciones quedan en Datos.
 */
function primeraVez() {
  return `
    <section class="tarjeta primera-vez">
      <p>¿Es la primera vez? Tocá cuánto te duele hoy y listo. Para todo lo demás:</p>
      <button type="button" class="secundario chico" data-accion="ver-instrucciones">Cómo se usa</button>
    </section>`;
}

/** El mensaje, solo en la tarjeta donde se tocó. Sin lugar, va en la del día. */
function mensajePara(lugar, mensaje) {
  return (mensaje?.lugar ?? 'dia') === lugar ? mensaje : null;
}

function tarjetaDelDia({ hoy, fecha, estado, editable, guarda, mensaje }) {
  const dia = estado.dias[fecha];
  const esHoy = fecha === hoy;
  const botones = [];
  for (let nivel = SIN_DOLOR; nivel <= NIVEL_MAXIMO; nivel += 1) {
    const elegido = dia?.nivel === nivel;
    botones.push(`
        <button type="button" class="nivel nivel-${nivel}" data-accion="nivel" data-nivel="${nivel}"
          aria-pressed="${elegido}"${editable ? '' : ' disabled'}
          aria-label="${nivel === SIN_DOLOR ? 'Sin dolor' : `Nivel ${nivel}`}">
          <span class="numero">${nivel}</span>${nivel === SIN_DOLOR ? '<span class="rotulo">sin dolor</span>' : ''}
        </button>`);
  }
  return `
    <section class="tarjeta dia">
      <nav class="fechas" aria-label="Elegir el día">
        <button type="button" class="flecha" data-accion="ir-a-fecha" data-flecha="anterior" data-fecha="${sumarDias(fecha, -1)}"
          aria-label="Día anterior">‹</button>
        <div class="fecha-actual">
          <p class="cuando">${escapar(cuando(hoy, fecha))}</p>
          <h2>${escapar(formatearFechaLarga(fecha))}</h2>
        </div>
        <button type="button" class="flecha" data-accion="ir-a-fecha" data-flecha="siguiente" data-fecha="${sumarDias(fecha, 1)}"
          aria-label="Día siguiente"${esHoy ? ' disabled' : ''}>›</button>
      </nav>
      <p class="estado-del-dia">${escapar(estadoEnPalabras(dia, guarda))}</p>
      <div class="niveles" role="group" aria-label="Nivel de dolor">${botones.join('')}
      </div>
      <p class="suave">1 es el dolor más leve que vale la pena anotar; 5, el peor.</p>
      ${dia ? `<button type="button" class="enlace" data-accion="borrar-dia"${editable ? '' : ' disabled'}>Borrar lo anotado este día</button>` : ''}
      ${dibujarMensaje(mensaje)}
      <label class="otra-fecha">Ir a otro día
        <input type="date" data-cambio="fecha" value="${fecha}" max="${hoy}">
      </label>
    </section>`;
}

/** "Hoy", "Ayer" o "Hace N días": la fecha larga sola obliga a hacer la cuenta. */
function cuando(hoy, fecha) {
  const atras = diasEntre(fecha, hoy);
  if (atras === 0) return 'Hoy';
  if (atras === 1) return 'Ayer';
  return `Hace ${atras} días`;
}

/**
 * Los tres estados de un día (regla 3), en palabras. "Sin anotar" no es "sin
 * dolor", y la pantalla lo dice así.
 */
function estadoEnPalabras(dia, guarda) {
  if (!dia) return 'Sin anotar todavía.';
  const nivel = dia.nivel === SIN_DOLOR ? 'sin dolor' : `nivel ${dia.nivel}`;
  // Un día convertido de la escala vieja lo dice, con su número de entonces
  // (RN-08): un 3 que fue un 5 de 10 no es lo mismo que un 3 elegido hoy.
  const viejo = 'nivelOriginal' in dia ? ` Era ${dia.nivelOriginal} en la escala de 1 a 10.` : '';
  return `Anotado: ${nivel}.${viejo}${guarda ? '' : ' (Este navegador no lo va a guardar.)'}`;
}

/** Horas y síntomas: aparece cuando el día ya tiene nivel, porque sin nivel no hay día. */
function tarjetaDeDetalle({ fecha, estado, editable, mensaje }) {
  const dia = estado.dias[fecha];
  const apagado = editable ? '' : ' disabled';
  const horas = dia.nivel === SIN_DOLOR ? '' : `
      <fieldset class="horas">
        <legend>Horas del dolor</legend>
        <label>Empezó <input type="time" data-cambio="horaInicio" value="${escapar(dia.horaInicio ?? '')}"${apagado}></label>
        <label>Terminó <input type="time" data-cambio="horaFin" value="${escapar(dia.horaFin ?? '')}"${dia.horaInicio ? apagado : ' disabled'}></label>
        ${duracion(dia)}
      </fieldset>`;

  return `
    <section class="tarjeta detalle">
      <h2>Si querés, más detalle</h2>
      ${dibujarMensaje(mensaje)}
      ${horas}
      ${fichas({
    dia, catalogo: estado.sintomas, campo: 'sintomas', clave: 'sintoma', titulo: 'Síntomas', otro: 'Otro síntoma', apagado,
    vacio: 'Todavía no hay ninguno en la lista. El que escribas queda como botón.',
  })}
      ${fichas({
    dia, catalogo: estado.etiquetas, campo: 'etiquetas', clave: 'etiqueta', titulo: 'Etiquetas', otro: 'Otra etiqueta', apagado,
    vacio: 'Lo que quieras cruzar con el dolor: un viaje, una comida, una noche mala. La que escribas queda como botón.',
  })}
      <label class="comentario">Comentario
        <textarea data-cambio="comentario" rows="3"${apagado}>${escapar(dia.comentario ?? '')}</textarea>
      </label>
      <p class="suave">El comentario se guarda al salir del campo.</p>
    </section>`;
}

/**
 * Síntomas y etiquetas: las fichas del catálogo, marcadas las del día, y un
 * campo para escribir una nueva (D-016, D-028). Se dibujan igual porque se
 * usan igual.
 */
function fichas({ dia, catalogo, campo, clave, titulo, otro, vacio, apagado }) {
  const marcados = new Set((dia[campo] ?? []).map(normalizar));
  const botones = catalogo.map((s) => `
        <button type="button" class="ficha" data-accion="${clave}" data-${clave}="${escapar(s)}"
          aria-pressed="${marcados.has(normalizar(s))}"${apagado}>${escapar(s)}</button>`).join('');
  return `
      <fieldset class="${campo}">
        <legend>${titulo}</legend>
        ${botones ? `<div class="fichas">${botones}</div>` : `<p class="suave">${vacio}</p>`}
        <form class="agregar" data-formulario="${clave}">
          <input type="text" name="${clave}" placeholder="${otro}" aria-label="${otro}"
            autocomplete="off" enterkeyhint="done"${apagado}>
          <button type="submit"${apagado}>Agregar</button>
        </form>
      </fieldset>`;
}

function duracion(dia) {
  const minutos = duracionEnMinutos(dia);
  if (minutos === null) return dia.horaInicio ? '<p class="suave">Sin hora de fin: todavía duele, o no te acordás.</p>' : '';
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  const texto = [h > 0 ? `${h} h` : '', m > 0 ? `${m} min` : ''].filter(Boolean).join(' ');
  const cruza = dia.horaFin < dia.horaInicio ? ', pasando la medianoche' : '';
  return `<p class="suave">Duró ${texto}${cruza}.</p>`;
}

/**
 * La medicación de rescate del día (CU-02): lo que ya se tomó, y cómo anotar
 * una toma más. **Un toque en el medicamento la anota**, con la hora y la
 * cantidad que estén puestas arriba.
 *
 * No depende del nivel: una toma no dice cuánto dolió, y se puede anotar en un
 * día todavía sin anotar.
 *
 * La hora viene puesta en la de ahora **solo si el día es hoy**. Para un día
 * pasado, la hora de ahora sería inventada (RN-10): queda vacía, y una toma
 * sin hora es "sin hora".
 *
 * Lo que el usuario ya escribió en la hora o la cantidad (`borrador`) se
 * respeta al redibujar: si una toma falla y la hora vuelve sola a la de ahora,
 * el segundo intento se anota a una hora que nadie eligió.
 */
function tarjetaDeTomas({ hoy, ahora, fecha, estado, editable, borrador, mensaje }) {
  const apagado = editable ? '' : ' disabled';
  const tomas = tomasDelDia(estado, fecha);
  const lista = tomas.length === 0 ? '<p class="suave">Ninguna toma anotada este día.</p>' : `
      <ul class="tomas">${tomas.map((t) => `
        <li><span>${escapar(describirToma(t))}</span>
          <button type="button" class="secundario chico" data-accion="quitar-toma" data-id="${t.id}"
            aria-label="Quitar la toma ${escapar(describirToma(t))}"${apagado}>Quitar</button></li>`).join('')}
      </ul>`;
  const consumos = tomas.reduce((suma, t) => suma + t.cantidad, 0);
  const resumen = tomas.length === 0 ? ''
    : `<p class="suave">${consumos === 1 ? '1 consumo' : `${consumos} consumos`} este día.</p>`;

  const botones = medicamentosDeRescate(estado).map((nombre) => `
          <button type="submit" class="ficha ficha-accion" name="medicamento" value="${escapar(nombre)}"${apagado}>${escapar(nombre)}</button>`).join('');

  return `
    <section class="tarjeta" id="tomas">
      <h2>Medicación de rescate</h2>
      ${dibujarMensaje(mensaje)}
      ${lista}
      ${resumen}
      <fieldset class="nueva-toma">
        <legend>Anotar una toma</legend>
        <div class="campos">
          <label>Hora <input type="time" data-toma="hora" value="${escapar(borrador?.hora ?? (fecha === hoy ? ahora : ''))}"${apagado}></label>
          <label>Cantidad <input type="number" data-toma="cantidad" value="${escapar(borrador?.cantidad ?? '1')}" min="1" step="1" inputmode="numeric"${apagado}></label>
        </div>
        ${fecha === hoy ? '' : '<p class="suave">Si no te acordás la hora, dejala vacía: queda "sin hora".</p>'}
        ${botones ? `<p class="suave">Tocá el medicamento para anotar la toma.</p>
        <form class="fichas" data-formulario="toma">${botones}
        </form>` : ''}
        <form class="agregar" data-formulario="toma-nueva">
          <input type="text" name="medicamento" placeholder="${botones ? 'Otro medicamento' : 'Nombre del medicamento'}"
            aria-label="${botones ? 'Otro medicamento' : 'Nombre del medicamento'}" autocomplete="off" enterkeyhint="done"${apagado}>
          <button type="submit"${apagado}>Anotar</button>
        </form>
      </fieldset>
    </section>`;
}

/**
 * Los días que faltan anotar, para saltar a cualquiera. **Sin regañar**
 * (CU-01): el día que peor duele es el día que no se anota.
 */
function tarjetaDeHuecos({ hoy, fecha, estado }) {
  const faltan = diasSinAnotar(estado, hoy);
  if (faltan.length === 0) return '';
  const botones = faltan.map((f) => `
        <button type="button" class="ficha" data-accion="ir-a-fecha" data-fecha="${f}"
          aria-current="${f === fecha ? 'date' : 'false'}">${escapar(formatearFechaCorta(f))}</button>`).join('');
  return `
    <section class="tarjeta">
      <h2>${faltan.length === 1 ? 'Un día sin anotar' : `${faltan.length} días sin anotar`}</h2>
      <p class="suave">Si te acordás, tocá uno para anotarlo. Si no, quedan en blanco: un día en blanco no cuenta como sin dolor.</p>
      <div class="fichas">${botones}</div>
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
