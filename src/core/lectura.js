// Leer un estado guardado: lo que se entiende entra, lo que no, se dice.
//
// Lo guardado en el teléfono es **la única copia** de los datos del usuario: no
// hay servidor ni papelera. Puede llegar raro por muchos caminos —un respaldo
// editado a mano, una versión vieja de la app, un error nuestro— y la lectura
// tiene que sobrevivir a todos sin perder lo que sí está bien.
//
// La regla, heredada de Viajecor: **cada registro se revisa por separado**. Un
// día roto se deja afuera **con aviso**, y los otros doscientos entran. Las dos
// alternativas son peores: tirar todo por un día roto pierde doscientos días
// buenos, y dejarlo afuera en silencio cambia un promedio sin que nadie se
// entere.
//
// Este archivo no toca el navegador (regla 2): recibe lo ya leído y devuelve
// el estado limpio más la lista de lo que pasó. Guardar y apartar copias es
// cosa de `datos/almacenamiento.js`.

import {
  estadoVacio, validarDia, validarToma, validarTratamiento, sePisan, TIPOS_DE_MEDICAMENTO,
  nombreDeFamilia, familiaPorNombre, validarReglas, FAMILIAS,
} from './modelo.js';
import { normalizar } from './texto.js';
import { esFecha } from './fechas.js';

/**
 * Un día guardado con la forma 1 tenía dos horas sueltas, `horaInicio` y
 * `horaFin`; desde la 2 tiene una lista de horarios (T-023). La conversión no
 * pierde nada: el par viejo pasa a ser el primer y único horario.
 *
 * Se aplica a cualquier día que traiga las horas viejas, diga la versión que
 * diga: un día así solo se entiende de esta manera. Un fin sin inicio se
 * convierte igual, en un horario sin inicio, y la validación lo rechaza con
 * su motivo, como antes.
 */
export function horariosDeLaVersion1(dia) {
  if (dia === null || typeof dia !== 'object' || Array.isArray(dia)) return dia;
  if (!('horaInicio' in dia) && !('horaFin' in dia)) return dia;
  const { horaInicio, horaFin, ...resto } = dia;
  if ('horarios' in dia) return dia;
  const horario = {};
  if (horaInicio !== undefined && horaInicio !== null && horaInicio !== '') horario.inicio = horaInicio;
  if (horaFin !== undefined && horaFin !== null && horaFin !== '') horario.fin = horaFin;
  return Object.keys(horario).length === 0 ? resto : { ...resto, horarios: [horario] };
}

/**
 * Revisa un estado guardado y devuelve uno limpio.
 *
 *   { estado, incidencias, descartados }
 *
 * `incidencias` son textos para mostrarle al usuario. `descartados` cuenta los
 * registros que quedaron afuera: si es mayor que cero, quien llama tiene que
 * apartar una copia de lo original antes de guardar encima.
 *
 * Supone que la versión no es más nueva que la de esta app: eso se mira antes,
 * porque un estado del futuro no se revisa, se deja sin tocar.
 */
export function leerGuardado(guardado) {
  const incidencias = [];
  const estado = estadoVacio();
  let descartados = 0;

  const descartar = (cuantos, que, detalle) => {
    if (cuantos === 0) return;
    descartados += cuantos;
    const uno = cuantos === 1;
    incidencias.push(
      `${uno ? 'Un registro' : `${cuantos} registros`} de ${que} ` +
      `${uno ? 'no se pudo leer y quedó afuera' : 'no se pudieron leer y quedaron afuera'}. ` +
      `Detalle: ${detalle.join(' · ')}`,
    );
  };

  if (!Number.isInteger(guardado.version)) {
    incidencias.push('Los datos no decían con qué versión se guardaron; se leyeron como la actual.');
  }

  // ── El catálogo de medicamentos, antes que las tomas y los tratamientos ──
  //
  // Las tomas y los tratamientos nombran un medicamento del catálogo. Si el
  // catálogo se leyera después, no habría contra qué comparar.
  const malosMedicamentos = [];
  const maximosViejos = [];
  for (const [i, m] of comoLista(guardado.medicamentos, 'medicamentos', incidencias).entries()) {
    const problema = problemaDeMedicamento(m);
    if (problema) { malosMedicamentos.push(`#${i + 1}: ${problema}`); continue; }
    if (estado.medicamentos.some((otro) => normalizar(otro.nombre) === normalizar(m.nombre))) {
      malosMedicamentos.push(`#${i + 1}: "${m.nombre}" está repetido`);
      continue;
    }
    estado.medicamentos.push({ nombre: m.nombre, tipo: m.tipo, familia: familiaLeida(m) });
    // Un crónico no tiene reglas de rescate: su máximo no pasa a ninguna parte.
    if (m.tipo === 'rescate') maximosViejos.push({ nombre: m.nombre, maximo: m.maximoMensual ?? null, familia: familiaLeida(m) });
  }
  descartar(malosMedicamentos.length, 'medicamentos', malosMedicamentos);

  // ── Las reglas de cada familia ──
  //
  // Lo guardado antes de T-025 no las trae: tenía un máximo de días por mes
  // en cada medicamento, y pasa a su familia.
  if (guardado.reglas === undefined) {
    estado.reglas = reglasDeLosMaximos(maximosViejos, incidencias);
  } else if (guardado.reglas === null || typeof guardado.reglas !== 'object' || Array.isArray(guardado.reglas)) {
    descartar(1, 'reglas', ['no tienen forma de reglas']);
  } else {
    const malas = [];
    for (const [familia, reglas] of Object.entries(guardado.reglas)) {
      if (nombreDeFamilia(familia) === null) { malas.push(`"${familia}" no es una familia`); continue; }
      const propias = sinLaReglaVieja(guardado.version, familia, reglas, incidencias);
      const errores = validarReglas(propias);
      if (errores.length > 0) { malas.push(`${nombreDeFamilia(familia)}: ${errores.join(' ')}`); continue; }
      if (Object.keys(propias).length > 0) estado.reglas[familia] = { ...propias };
    }
    descartar(malas.length, 'reglas', malas);
  }

  // ── Los catálogos de síntomas y de etiquetas ──
  //
  // Un respaldo de antes de las etiquetas (T-014) no trae la suya: se lee como
  // una lista vacía, y se completa con las de los días, más abajo.
  for (const [campo, nombre] of [['sintomas', 'síntomas'], ['etiquetas', 'etiquetas']]) {
    const malos = [];
    for (const [i, s] of comoLista(guardado[campo], nombre, incidencias).entries()) {
      if (typeof s !== 'string' || normalizar(s) === '') { malos.push(`#${i + 1}: está vacío`); continue; }
      if (estado[campo].some((otro) => normalizar(otro) === normalizar(s))) {
        malos.push(`#${i + 1}: "${s}" está repetido`);
        continue;
      }
      estado[campo].push(s);
    }
    descartar(malos.length, nombre, malos);
  }

  // ── Los días ──
  const malosDias = [];
  const dias = guardado.dias;
  if (dias !== undefined && (dias === null || typeof dias !== 'object' || Array.isArray(dias))) {
    incidencias.push('Los días guardados no tenían forma de lista de días y no se pudieron leer.');
    descartados += 1;
  } else {
    for (const [fecha, guardadoDelDia] of Object.entries(dias ?? {})) {
      const dia = horariosDeLaVersion1(guardadoDelDia);
      const errores = validarDia(fecha, dia);
      if (errores.length > 0) { malosDias.push(`${fecha}: ${errores.join(' ')}`); continue; }
      // Un síntoma o una etiqueta de un día que no está en su catálogo se
      // agrega: el día es el dato, y el catálogo se reconstruye a partir de él.
      for (const campo of ['sintomas', 'etiquetas']) {
        for (const escrito of dia[campo] ?? []) {
          if (!estado[campo].some((s) => normalizar(s) === normalizar(escrito))) estado[campo].push(escrito);
        }
      }
      estado.dias[fecha] = dia;
    }
  }
  descartar(malosDias.length, 'días', malosDias);

  // ── Tomas y tratamientos ──
  const idsVistos = new Set();
  const problemaDeId = (id) => {
    if (!Number.isInteger(id) || id < 1) return 'no tiene un id válido';
    if (idsVistos.has(id)) return `el id ${id} está repetido`;
    return null;
  };

  const malasTomas = [];
  for (const [i, t] of comoLista(guardado.tomas, 'tomas', incidencias).entries()) {
    const problema = noEsObjeto(t) ?? problemaDeId(t.id) ?? primero(validarToma(t));
    const catalogo = problema ? null : enElCatalogo(estado, t.medicamento, 'rescate');
    if (problema || catalogo.problema) { malasTomas.push(`#${i + 1}: ${problema ?? catalogo.problema}`); continue; }
    idsVistos.add(t.id);
    estado.tomas.push({ id: t.id, fecha: t.fecha, hora: t.hora, medicamento: catalogo.nombre, cantidad: t.cantidad });
  }
  descartar(malasTomas.length, 'tomas', malasTomas);

  const malosTratamientos = [];
  for (const [i, t] of comoLista(guardado.tratamientos, 'tratamientos', incidencias).entries()) {
    const problema = noEsObjeto(t) ?? problemaDeId(t.id) ?? primero(validarTratamiento(t));
    const catalogo = problema ? null : enElCatalogo(estado, t.medicamento, 'crónico');
    // Dos períodos del mismo medicamento no se pisan (D-005): el primero que se
    // leyó se queda, el otro se aparta con aviso.
    const pisado = problema || catalogo.problema ? null
      : estado.tratamientos.find((otro) => otro.medicamento === catalogo.nombre && sePisan(otro, t));
    const motivo = problema ?? catalogo.problema
      ?? (pisado ? `se pisa con ${pisado.medicamento} ${pisado.dosis}, desde el ${pisado.inicio}` : null);
    if (motivo) { malosTratamientos.push(`#${i + 1}: ${motivo}`); continue; }
    idsVistos.add(t.id);
    estado.tratamientos.push({ id: t.id, medicamento: catalogo.nombre, dosis: t.dosis, inicio: t.inicio, fin: t.fin });
  }
  descartar(malosTratamientos.length, 'tratamientos', malosTratamientos);

  // La fecha de la recodificación: si no es una fecha, se dice y queda sin
  // fecha. Los días convertidos siguen teniendo su `nivelOriginal`, que es el
  // dato; esto es solo cuándo pasó.
  if (guardado.recodificadoEl !== undefined && guardado.recodificadoEl !== null) {
    if (esFecha(guardado.recodificadoEl)) estado.recodificadoEl = guardado.recodificadoEl;
    else incidencias.push(`La fecha de la conversión de la escala vieja ("${guardado.recodificadoEl}") no es una fecha; quedó sin fecha.`);
  }

  // El próximo id tiene que ser mayor que todos los que hay, diga lo que diga
  // lo guardado: un id repetido haría que borrar una toma borre otra.
  const mayor = Math.max(0, ...idsVistos);
  const guardadoSiguiente = Number.isInteger(guardado.siguienteId) ? guardado.siguienteId : 1;
  estado.siguienteId = Math.max(mayor + 1, guardadoSiguiente);

  return { estado, incidencias, descartados };
}

/** Una lista guardada, o `[]` con aviso si lo que hay no es una lista. */
function comoLista(valor, nombre, incidencias) {
  if (valor === undefined) return [];
  if (!Array.isArray(valor)) {
    incidencias.push(`La lista de ${nombre} guardada no era una lista y no se pudo leer.`);
    return [];
  }
  return valor;
}

const primero = (errores) => errores[0] ?? null;

function noEsObjeto(valor) {
  return valor === null || typeof valor !== 'object' || Array.isArray(valor) ? 'no tiene la forma esperada' : null;
}

function problemaDeMedicamento(m) {
  if (noEsObjeto(m)) return noEsObjeto(m);
  if (typeof m.nombre !== 'string' || normalizar(m.nombre) === '') return 'no tiene nombre';
  if (!TIPOS_DE_MEDICAMENTO.includes(m.tipo)) return `el tipo "${m.tipo}" no es rescate ni crónico`;
  // El máximo por medicamento es de la forma 3 o anterior: se revisa igual,
  // porque se pasa a la familia.
  if (m.maximoMensual !== undefined && m.maximoMensual !== null
    && !(Number.isInteger(m.maximoMensual) && m.maximoMensual >= 1 && m.maximoMensual <= 31)) {
    return `el máximo mensual "${m.maximoMensual}" no es un número de días`;
  }
  if (m.familia !== undefined && m.familia !== null) {
    if (nombreDeFamilia(m.familia) === null) return `la familia "${m.familia}" no es una de las tres`;
    if (m.tipo !== 'rescate') return 'es crónico y tiene familia: solo los de rescate la tienen';
  }
  return null;
}

/**
 * Hasta la forma 4 había una regla de **consumos** en 7 días (`porSemana`). En
 * la 5 la reemplaza la de **días** con consumo en 7 días (T-029), y una no se
 * convierte en la otra: cuatro pastillas pueden ser uno, dos o cuatro días.
 * Se saca, y se dice cuál era para que el usuario fije la nueva (D-042).
 */
function sinLaReglaVieja(version, familia, reglas, incidencias) {
  if (version >= 5 || reglas === null || typeof reglas !== 'object' || !('porSemana' in reglas)) return reglas;
  const { porSemana, ...resto } = reglas;
  incidencias.push(`${nombreDeFamilia(familia)} tenía la regla de ${porSemana} consumos en 7 días. Esa regla ya no existe: ahora la de 7 días cuenta días con consumo. Fijala en Tratamientos.`);
  return resto;
}

/**
 * Las reglas de las familias a partir de los máximos por medicamento de la
 * forma 3 o anterior (D-038). **Solo cuando no hay duda**: si todos los
 * medicamentos de una familia que tenían máximo decían el mismo número, ese es
 * el de la familia. Si decían números distintos, o el medicamento no tiene
 * familia, no se elige uno: se dice, para que lo fije el usuario. Elegir el
 * menor o el mayor sería decidir algo que le dijo su médico.
 */
function reglasDeLosMaximos(maximos, incidencias) {
  const reglas = {};
  for (const { clave, nombre } of FAMILIAS) {
    const valores = [...new Set(maximos.filter((m) => m.familia === clave && m.maximo !== null).map((m) => m.maximo))];
    if (valores.length === 1) reglas[clave] = { diasPorMes: valores[0] };
    if (valores.length > 1) {
      incidencias.push(
        `El máximo de días por mes ahora es de cada familia, y en ${nombre} había máximos distintos ` +
        `(${valores.sort((a, b) => a - b).join(' y ')} días). Fijalo en Tratamientos.`,
      );
    }
  }
  for (const m of maximos.filter((x) => x.familia === null && x.maximo !== null)) {
    incidencias.push(
      `"${m.nombre}" tenía un máximo de ${m.maximo} días por mes. Ahora el máximo es de cada familia: ` +
      'elegí su familia y fijalo en Tratamientos.',
    );
  }
  return reglas;
}

/**
 * La familia de un medicamento leído. Uno guardado antes de las familias
 * (forma 2 o anterior) no la trae: si se llama como una familia —el de cada
 * columna del Excel— queda en ella; si no, sin familia, para que el usuario
 * la elija. Una familia guardada, aunque sea `null`, no se toca: es lo que
 * eligió el usuario.
 */
function familiaLeida(m) {
  if (m.familia !== undefined) return m.familia;
  return m.tipo === 'rescate' ? familiaPorNombre(m.nombre) : null;
}

/**
 * El nombre con que una toma o un tratamiento tiene que nombrar a su
 * medicamento: el del catálogo, del tipo que corresponde (L-002). Uno que falta
 * se agrega al catálogo: la toma es el dato, y perderla por un catálogo
 * incompleto sería al revés.
 *
 * Devuelve `{ nombre }` o `{ problema }`.
 */
function enElCatalogo(estado, nombre, tipo) {
  const existente = estado.medicamentos.find((m) => normalizar(m.nombre) === normalizar(nombre));
  if (!existente) {
    const limpio = nombre.trim();
    estado.medicamentos.push({ nombre: limpio, tipo, familia: tipo === 'rescate' ? familiaPorNombre(limpio) : null });
    return { nombre: limpio };
  }
  if (existente.tipo !== tipo) return { problema: `"${nombre}" está en el catálogo como ${existente.tipo}, no ${tipo}` };
  return { nombre: existente.nombre };
}
