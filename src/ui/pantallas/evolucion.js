// La evolución mes a mes (CU-06): tres gráficos chicos, uno arriba del otro,
// con los mismos meses abajo — el promedio de dolor, los días con más de 3 y
// los días con medicación de rescate (T-026), que es otra forma de ver el dolor.
//
// ── Por qué dos gráficos y no dos líneas en uno ─────────────────────────────
//
// El promedio va de 0 a 5 y los días con más de 3 de 0 a 31. En un mismo dibujo
// hacen falta dos escalas, y entonces dónde se cruzan las líneas depende de
// cómo se eligió cada escala, no de los datos: el ojo compara alturas que no
// se pueden comparar. Uno arriba del otro, cada uno con su escala, y con los
// meses alineados, se lee cada línea sola y se ve si suben juntas (D-026).
//
// ── Tramos rectos, no curvas ────────────────────────────────────────────────
//
// Un promedio mensual es un número por mes. Una curva suave dibuja valores
// entre un mes y otro que no existen; un tramo recto solo une dos puntos.
//
// ── Los tres casos de un mes ────────────────────────────────────────────────
//
//   · completo: punto lleno.
//   · incompleto (o en curso): punto hueco. Sus números son los de los días
//     anotados, y la lectura dice cuántos faltan (RN-02).
//   · sin ningún día anotado: **sin punto y con la línea cortada**. Bajar a 0
//     diría "no dolió", que es justo lo que no se sabe (regla 3).
//
// El dibujo es texto: no toca el navegador, se prueba con `node --test`.

import { escapar } from '../../core/html.js';
import { formatearMes } from '../../core/fechas.js';
import { formatearDecimal } from '../../core/mes.js';
import { evolucion } from '../../core/evolucion.js';
import { FAMILIAS } from '../../core/modelo.js';
import { capitalizar, cuentasDeGrupos } from './mes.js';

/** El tamaño del dibujo, en unidades del `viewBox`; en pantalla se estira al ancho. */
export const ANCHO = 280;
const ALTO_GRAFICO = 110;
const ARRIBA = 8;
const IZQUIERDA = 28;
const DERECHA = 8;
const MARGEN = 10;
const ABAJO = ARRIBA + ALTO_GRAFICO;
const ALTO_TOTAL = ABAJO + 22;

// Lo que ocupa una etiqueta del eje sin pisar a la de al lado. Una etiqueta ("nov 26") mide unos 36 de ancho en las unidades del dibujo.
// La primera y la última se apoyan hacia adentro (para no salirse), así que
// entre una de ellas y su vecina, centrada, hacen falta 36 + 18 = 54: con 44,
// seis meses se pisaban en las puntas (L-033).
export const SEPARACION_ETIQUETAS = 56;

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

/** `nov 26`: lo que entra debajo de un punto. */
export const mesCorto = (mes) => `${MESES_CORTOS[Number(mes.slice(5)) - 1]} ${mes.slice(2, 4)}`;

const aCentesimos = (n) => Math.round(n * 100) / 100;

/** La posición horizontal del mes `i` de `n`. Con uno solo, al medio. */
export function posicionX(i, n) {
  const desde = IZQUIERDA + MARGEN;
  const hasta = ANCHO - DERECHA - MARGEN;
  return aCentesimos(n === 1 ? (desde + hasta) / 2 : desde + (i * (hasta - desde)) / (n - 1));
}

/**
 * Qué meses llevan su nombre escrito abajo: **siempre el primero y el
 * último**, y en el medio, cada tantos como para que no se pisen. Sin tope de
 * meses (regla 4): con muchos, las etiquetas se ralean; los puntos siguen
 * estando todos.
 */
export function indicesConEtiqueta(n) {
  if (n === 0) return [];
  // Con un mes, la cuenta de abajo dividiría por cero. Saldría bien igual (da
  // infinito), pero de casualidad: mejor decirlo.
  if (n === 1) return [0];
  const cada = Math.ceil(SEPARACION_ETIQUETAS / (posicionX(1, n) - posicionX(0, n)));
  const indices = [];
  for (let i = 0; i < n; i += cada) indices.push(i);
  // La última etiqueta del bucle queda a menos de `cada` meses del final: se
  // corre al último mes, que así queda siempre con nombre y lejos de la de al
  // lado. La primera nunca es la que se corre: el dibujo tiene lugar para
  // cinco etiquetas, así que el bucle siempre deja al menos dos.
  indices[indices.length - 1] = n - 1;
  return indices;
}

/**
 * Hasta dónde llega el eje de los días con más de 3, y cada cuánto una marca.
 * **Siempre desde 0**: un eje que empieza en 8 hace que pasar de 9 a 12 días
 * parezca el triple.
 */
export function escalaDeDias(maximo) {
  const paso = maximo <= 20 ? 5 : 10;
  const techo = Math.max(5, Math.ceil(maximo / paso) * paso);
  const marcas = [];
  for (let v = 0; v <= techo; v += paso) marcas.push(v);
  return { techo, marcas };
}

/** Los tramos de la línea: pedazos de meses seguidos con valor. Un mes sin valor corta. */
export function tramos(valores) {
  const resultado = [];
  let actual = [];
  valores.forEach((v, i) => {
    if (v === null) {
      if (actual.length > 0) resultado.push(actual);
      actual = [];
    } else {
      actual.push(i);
    }
  });
  if (actual.length > 0) resultado.push(actual);
  return resultado;
}

/**
 * Un gráfico. `valores` tiene un número o `null` por mes; `techo` es el valor
 * de arriba del eje, y `marcas`, los que llevan una línea guía.
 */
export function dibujarGrafico({ clave, puntos, valores, techo, marcas, elegido }) {
  const n = puntos.length;
  const x = (i) => posicionX(i, n);
  const y = (v) => aCentesimos(ABAJO - (v / techo) * ALTO_GRAFICO);

  const guias = marcas.map((v) => `
        <line class="guia-eje" x1="${IZQUIERDA}" y1="${y(v)}" x2="${ANCHO - DERECHA}" y2="${y(v)}" />
        <text class="marca-eje valor" x="${IZQUIERDA - 6}" y="${aCentesimos(y(v) + 4)}">${v}</text>`).join('');

  // Un tramo por par de meses vecinos. **Punteado si llega a un mes
  // incompleto**: el mes en curso casi siempre tiene menos días con más de 3 que
  // el anterior, porque todavía no terminó, y una línea llena que baja se lee
  // como una mejora.
  const lineas = tramos(valores).flatMap((t) => t.slice(1).map((i) => {
    const incompleto = !puntos[i - 1].completo || !puntos[i].completo;
    return `
        <line class="traza${incompleto ? ' incompleta' : ''}" x1="${x(i - 1)}" y1="${y(valores[i - 1])}" x2="${x(i)}" y2="${y(valores[i])}" />`;
  })).join('');

  const circulos = valores.map((v, i) => (v === null ? '' : `
        <circle class="punto${puntos[i].completo ? '' : ' incompleto'}${i === elegido ? ' elegido' : ''}"
          cx="${x(i)}" cy="${y(v)}" r="${i === elegido ? 5 : 3.5}" />`)).join('');

  const guia = elegido === null ? '' : `
        <line class="guia-elegido" x1="${x(elegido)}" y1="${ARRIBA}" x2="${x(elegido)}" y2="${ABAJO}" />`;

  const etiquetas = indicesConEtiqueta(n).map((i) => {
    let donde = 'medio';
    if (n > 1 && i === 0) donde = 'inicio';
    if (n > 1 && i === n - 1) donde = 'fin';
    return `
        <text class="marca-eje mes ${donde}" x="${x(i)}" y="${ABAJO + 16}">${mesCorto(puntos[i].mes)}</text>`;
  }).join('');

  // Una franja por mes, de mitad a mitad entre vecinos: tocar cerca de un mes
  // lo elige, sin tener que acertarle al punto con el dedo.
  const mitad = n === 1 ? (ANCHO - IZQUIERDA - DERECHA) / 2 : (posicionX(1, n) - posicionX(0, n)) / 2;
  const zonas = puntos.map((p, i) => `
        <rect class="zona" data-accion="elegir-mes-evolucion" data-mes="${p.mes}"
          x="${aCentesimos(Math.max(IZQUIERDA, x(i) - mitad))}" y="0"
          width="${aCentesimos(Math.min(ANCHO - DERECHA, x(i) + mitad) - Math.max(IZQUIERDA, x(i) - mitad))}" height="${ABAJO}" />`).join('');

  // El dibujo va oculto para un lector de pantalla: lo mismo está, en palabras,
  // en la lectura de abajo y en la tabla.
  return `
      <svg class="grafico ${clave}" viewBox="0 0 ${ANCHO} ${ALTO_TOTAL}" aria-hidden="true">
        ${guias}
        <line class="eje" x1="${IZQUIERDA}" y1="${ABAJO}" x2="${ANCHO - DERECHA}" y2="${ABAJO}" />
        ${guia}${lineas}${circulos}${etiquetas}${zonas}
      </svg>`;
}

/**
 * El mes que se mira: el elegido, si existe; si no, **el último con algo
 * anotado**, para que la lectura diga algo desde que se abre la pantalla.
 */
export function mesElegido(puntos, elegido) {
  const i = puntos.findIndex((p) => p.mes === elegido);
  if (i >= 0) return i;
  for (let j = puntos.length - 1; j >= 0; j -= 1) if (puntos[j].anotados > 0) return j;
  return puntos.length - 1;
}

const dias = (n) => (n === 1 ? '1 día' : `${n} días`);
const consumos = (n) => (n === 1 ? '1 consumo' : `${n} consumos`);

/**
 * La medicación de rescate del mes elegido, por familia (T-026). En un mes sin
 * días anotados no se dice "ninguna toma", por lo mismo que no hay cero de
 * dolor: no se sabe. Las tomas que sí estén, se muestran igual.
 */
function rescateDelMes(p) {
  if (p.rescate.length === 0) {
    return p.anotados === 0 ? '' : '<p class="suave">Ninguna toma de rescate anotada este mes.</p>';
  }
  const conRescate = p.diasConRescate === null ? ''
    : `
          <li><span>Días con medicación</span><strong>${p.diasConRescate}</strong></li>`;
  const familias = p.rescate.map((g) => `
          <li><span>${escapar(g.nombre)}${g.familia === null ? ' (sin familia)' : ''}</span><strong>${dias(g.dias)} · ${consumos(g.consumos)}</strong></li>`).join('');
  return `
        <h4>Medicación de rescate</h4>
        <ul class="cuentas">${conRescate}${familias}
        </ul>`;
}

/** Lo que dice el mes elegido, en palabras. Es lo que pide CU-06 al tocar un punto. */
function lectura(puntos, i) {
  const p = puntos[i];
  const anterior = puntos[i - 1]?.mes ?? null;
  const siguiente = puntos[i + 1]?.mes ?? null;
  const flecha = (mes, cual, texto, simbolo) => `<button type="button" class="flecha" data-accion="elegir-mes-evolucion"
          data-flecha="${cual}" data-mes="${mes ?? ''}" aria-label="${texto}"${mes === null ? ' disabled' : ''}>${simbolo}</button>`;

  let numeros;
  if (p.anotados === 0) {
    numeros = '<p>Sin días anotados: no hay promedio ni cuentas. No es un mes de ceros.</p>';
  } else {
    numeros = `
        <ul class="cuentas">
          <li><span>Promedio</span><strong>${formatearDecimal(p.promedio)}</strong></li>
          ${cuentasDeGrupos(p.grupos)}
          <li><span>Días anotados</span><strong>${p.anotados}</strong></li>
        </ul>`;
  }
  let estadoDelMes = 'Mes completo: todos los días anotados.';
  if (p.enCurso) estadoDelMes = 'Mes en curso: incompleto.';
  else if (!p.completo) estadoDelMes = 'Mes incompleto.';
  const faltan = p.sinAnotar === 0 ? '' : ` ${p.sinAnotar === 1 ? 'Falta 1 día' : `Faltan ${p.sinAnotar} días`}, que no entran
        en las cuentas, ni como cero ni como nada.`;
  const convertidos = p.convertidos === 0 ? '' : `<p class="suave">${p.convertidos === p.anotados ? 'Este mes se anotó'
    : `${dias(p.convertidos)} de este mes se ${p.convertidos === 1 ? 'anotó' : 'anotaron'}`} en la escala de 1 a 10 y se convirtió a la de 1 a 5.</p>`;

  return `
      <div class="lectura" aria-live="polite">
        <nav class="fechas" aria-label="Elegir el mes del gráfico">
          ${flecha(anterior, 'evolucion-anterior', 'Mes anterior', '‹')}
          <div class="fecha-actual"><h3>${escapar(capitalizar(formatearMes(p.mes)))}</h3></div>
          ${flecha(siguiente, 'evolucion-siguiente', 'Mes siguiente', '›')}
        </nav>
        ${numeros}
        ${rescateDelMes(p)}
        ${p.anotados === 0 ? '' : `<p class="suave">${estadoDelMes}${faltan}</p>`}
        ${convertidos}
        <button type="button" class="secundario" data-accion="ver-mes" data-mes="${p.mes}">Ver el calendario de este mes</button>
      </div>`;
}

/** Cómo se llama cada familia en la cabecera de la tabla, donde no entra entera. */
const FAMILIA_CORTA = { antiinflamatorios: 'Antiinf.', triptanes: 'Tript.', analgesicos: 'Analg.' };

/**
 * Los mismos números, en una tabla: para leerlos de corrido o copiarlos para la consulta.
 *
 * Al final, los días con medicación de rescate y los consumos de cada familia
 * que tenga alguna toma en todo el período (T-026). Los medicamentos sin
 * familia no tienen columna: serían una por nombre, y están en la lectura.
 */
function tabla(puntos) {
  const familias = FAMILIAS.filter((f) => puntos.some((p) => p.rescate.some((g) => g.familia === f.clave)));
  const consumosDe = (p, clave) => p.rescate.find((g) => g.familia === clave)?.consumos ?? 0;
  const filas = puntos.map((p) => `
            <tr>
              <th scope="row">${mesCorto(p.mes)}${p.completo ? '' : ' *'}</th>
              <td>${p.anotados === 0 ? '—' : formatearDecimal(p.promedio)}</td>
              <td>${p.anotados === 0 ? '—' : p.grupos.debajo}</td>
              <td>${p.anotados === 0 ? '—' : p.grupos.tres}</td>
              <td>${p.anotados === 0 ? '—' : p.grupos.encima}</td>
              <td>${p.anotados}</td>
              <td>${p.sinAnotar}</td>
              <td>${p.diasConRescate ?? '—'}</td>${familias.map((f) => `
              <td>${consumosDe(p, f.clave)}</td>`).join('')}
            </tr>`).join('');
  return `
      <details class="tabla-evolucion">
        <summary>Ver los números en una tabla</summary>
        <div class="desliza">
          <table>
            <thead><tr><th scope="col">Mes</th><th scope="col">Promedio</th><th scope="col"><abbr title="Días con menos de 3">&lt;&nbsp;3</abbr></th><th scope="col"><abbr title="Días con 3">3</abbr></th><th scope="col"><abbr title="Días con más de 3">&gt;&nbsp;3</abbr></th>
              <th scope="col">Anotados</th><th scope="col">Faltan</th>
              <th scope="col"><abbr title="Días con medicación de rescate">Rescate</abbr></th>${familias.map((f) => `
              <th scope="col"><abbr title="Consumos de ${f.nombre}">${FAMILIA_CORTA[f.clave]}</abbr></th>`).join('')}</tr></thead>
            <tbody>${filas}
            </tbody>
          </table>
        </div>
        <p class="suave">* Mes incompleto: sus números son los de los días anotados.
        Rescate: días con medicación de rescate; después, los consumos de cada familia.</p>
      </details>`;
}

/**
 * @param {object} datos
 * @param {string} datos.hoy
 * @param {object} datos.estado
 * @param {string|null} datos.mesEvolucion  el mes elegido en el gráfico, AAAA-MM
 */
export function dibujarEvolucion({ hoy, estado, mesEvolucion = null }) {
  const puntos = evolucion(estado, hoy);
  if (puntos.length === 0) {
    return `
    <section class="tarjeta evolucion" id="evolucion">
      <h2>Evolución mes a mes</h2>
      <p>Todavía no hay días anotados: el gráfico aparece con el primero.</p>
    </section>`;
  }
  const elegido = mesElegido(puntos, mesEvolucion);
  const promedios = puntos.map((p) => p.promedio);
  const masDeTres = puntos.map((p) => p.grupos?.encima ?? null);
  // Siempre hay al menos un mes con valor: la serie empieza en uno anotado.
  const escala = escalaDeDias(Math.max(...masDeTres.filter((v) => v !== null)));
  const conRescate = puntos.map((p) => p.diasConRescate);
  const escalaRescate = escalaDeDias(Math.max(...conRescate.filter((v) => v !== null)));
  return `
    <section class="tarjeta evolucion" id="evolucion">
      <h2>Evolución mes a mes</h2>
      <p class="leyenda suave">
        <span class="item"><span class="punto-leyenda" aria-hidden="true"></span> mes completo</span>
        <span class="item"><span class="punto-leyenda incompleto" aria-hidden="true"></span> incompleto</span>
        <span class="item">sin punto: ningún día anotado</span>
      </p>
      <h3>Promedio de dolor</h3>
      ${dibujarGrafico({ clave: 'promedio', puntos, valores: promedios, techo: 5, marcas: [0, 1, 2, 3, 4, 5], elegido })}
      <h3>Días con más de 3</h3>
      ${dibujarGrafico({ clave: 'mas-de-tres', puntos, valores: masDeTres, ...escala, elegido })}
      <h3>Días con medicación de rescate</h3>
      ${dibujarGrafico({ clave: 'rescate', puntos, valores: conRescate, ...escalaRescate, elegido })}
      ${lectura(puntos, elegido)}
      ${tabla(puntos)}
    </section>`;
}
