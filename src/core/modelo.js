// El modelo de datos: qué se guarda, qué forma tiene y qué no puede pasar.
//
// ── Las cuatro cosas que se guardan ──────────────────────────────────────────
//
//   días           el nivel de dolor de una fecha, con horas, síntomas,
//                  comentario y etiquetas
//   tomas          cada vez que se tomó un medicamento de rescate
//   tratamientos   un medicamento crónico en una dosis, durante un período
//   medicamentos   el catálogo: nombre, si es de rescate o crónico, su máximo
//   síntomas       el catálogo de los botones de síntomas
//
// ── Cómo se escribe ──────────────────────────────────────────────────────────
//
// Ninguna función modifica el estado que recibe: devuelven uno nuevo. Así una
// operación que falla a mitad de camino no deja nada a medio cambiar, y
// "deshacer" (CU-13) es tan simple como volver al estado anterior.
//
// Las que pueden fallar devuelven `{ ok: true, estado }` o
// `{ ok: false, errores: [...] }`, con los errores escritos para una persona.
// No lanzan: un dato mal cargado es algo que pasa, no una excepción.

import { esFecha, sumarDias, formatearFechaNumerica } from './fechas.js';
import { esNivel, esEscalaVieja, recodificar, SIN_DOLOR } from './escala.js';
import { normalizar } from './texto.js';

/**
 * La versión de la forma de los datos. Sube cuando la forma cambia, y la lectura
 * (T-003) usa este número para saber qué migración aplicar a un estado viejo.
 */
export const VERSION_DEL_MODELO = 1;

/** Los dos tipos de medicamento. Separados porque se cuentan distinto (CU-03). */
export const TIPOS_DE_MEDICAMENTO = ['rescate', 'crónico'];

/**
 * El estado de alguien que todavía no anotó nada.
 *
 * **No tiene ningún día.** Ni con 0 ni con nada: un día sin anotar es la
 * ausencia del registro (RN-02). Si este estado naciera con los días del mes en
 * 0, todos los promedios dirían que estás mejor de lo que estás.
 *
 * Los días son un objeto con la fecha como clave, y no una lista, para que "hay
 * como mucho un día por fecha" no sea una regla que haya que cuidar: es la forma
 * del dato, y no se puede romper.
 */
export function estadoVacio() {
  return {
    version: VERSION_DEL_MODELO,
    dias: {},
    tomas: [],
    tratamientos: [],
    medicamentos: [],
    sintomas: [],
    // Como los síntomas: una etiqueta escrita una vez queda como botón (D-028).
    etiquetas: [],
    siguienteId: 1,
    // La fecha en que se convirtieron los días de la escala vieja (RN-08), o
    // `null` si nunca. Que quede escrito es lo que permite decir, al lado de un
    // promedio de junio, que ese número viene de una conversión.
    recodificadoEl: null,
  };
}

const fallo = (errores) => ({ ok: false, errores });
const exito = (estado, extra = {}) => ({ ok: true, estado, ...extra });

/** Los campos que tiene un día además de la fecha, que es su clave. */
const CAMPOS_DEL_DIA = [
  'nivel', 'nivelOriginal', 'horaInicio', 'horaFin', 'sintomas', 'comentario', 'etiquetas',
];

/** Una hora del día, `HH:MM`, de 00:00 a 23:59. */
const PATRON_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Los minutos desde la medianoche de una hora `HH:MM`. */
function minutos(hora) {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Cuánto duró el dolor de un día, en minutos, o `null` si no se anotaron las
 * dos horas.
 *
 * **Si la hora de fin es anterior a la de inicio, el dolor cruzó la
 * medianoche** (de 22:00 a 03:00 son 5 horas): es la única lectura en la que
 * esas dos horas tienen sentido juntas. El dolor queda anotado en el día en que
 * empezó.
 */
export function duracionEnMinutos(dia) {
  if (!dia?.horaInicio || !dia?.horaFin) return null;
  // Sumar un día entero y quedarse con el resto hace las dos cosas en una
  // cuenta: si el fin es después, el día sumado se descarta; si es antes,
  // queda contado.
  const UN_DIA = 24 * 60;
  return (minutos(dia.horaFin) - minutos(dia.horaInicio) + UN_DIA) % UN_DIA;
}

// ── Días ─────────────────────────────────────────────────────────────────────

/**
 * Revisa un día. Devuelve la lista de problemas, vacía si está bien.
 *
 * `nivelOriginal` existe solo en los días que vinieron de la escala vieja: es
 * el valor 1-10 que se anotó entonces. Se guarda para que la recodificación
 * (RN-08) no destruya el dato original: si algún día la tabla se corrige, el
 * historial se puede volver a convertir sin el Excel.
 */
export function validarDia(fecha, dia) {
  const errores = [];
  if (!esFecha(fecha)) errores.push(`"${fecha}" no es una fecha válida.`);
  if (dia === null || typeof dia !== 'object' || Array.isArray(dia)) {
    return [...errores, 'El día no tiene forma de día.'];
  }

  for (const campo of Object.keys(dia)) {
    if (!CAMPOS_DEL_DIA.includes(campo)) errores.push(`El día tiene un campo desconocido: "${campo}".`);
  }

  // El nivel es obligatorio y no tiene valor por defecto. Es la regla 3 de
  // CLAUDE.md: un día sin nivel no es un día sin dolor, es un día sin anotar,
  // y esos no se guardan.
  if (!('nivel' in dia)) {
    errores.push('Falta el nivel de dolor. Un día sin nivel es un día sin anotar, y no se guarda.');
  } else if (!esNivel(dia.nivel)) {
    errores.push(`El nivel tiene que ser un entero de ${SIN_DOLOR} a 5, y es "${dia.nivel}".`);
  }

  if ('nivelOriginal' in dia) {
    if (esFecha(fecha) && !esEscalaVieja(fecha)) {
      errores.push('Solo los días de la escala vieja tienen nivel original.');
    } else {
      let convertido = null;
      try { convertido = recodificar(dia.nivelOriginal); } catch (error) { errores.push(`Nivel original: ${error.message}.`); }
      if (convertido !== null && convertido !== dia.nivel) {
        errores.push(`El nivel original ${dia.nivelOriginal} se convierte en ${convertido}, no en ${dia.nivel}.`);
      }
    }
  }

  errores.push(...validarHoras(dia));

  if ('comentario' in dia && typeof dia.comentario !== 'string') {
    errores.push('El comentario tiene que ser texto.');
  }

  if ('sintomas' in dia) errores.push(...validarLista(dia.sintomas, 'síntoma', 'Los síntomas'));
  if ('etiquetas' in dia) errores.push(...validarLista(dia.etiquetas, 'etiqueta', 'Las etiquetas'));

  return errores;
}

/**
 * Las horas del dolor: de inicio y de fin, en `HH:MM`. Se puede anotar solo el
 * inicio —todavía duele, o no te acordás cuándo paró—, pero no solo el fin: un
 * dolor que termina sin haber empezado no se puede leer.
 */
function validarHoras(dia) {
  const errores = [];
  for (const [campo, nombre] of [['horaInicio', 'de inicio'], ['horaFin', 'de fin']]) {
    if (campo in dia && !PATRON_HORA.test(String(dia[campo]))) {
      errores.push(`La hora ${nombre} tiene que ser HH:MM, y es "${dia[campo]}".`);
    }
  }
  if ('horaFin' in dia && !('horaInicio' in dia)) {
    errores.push('Hay hora de fin sin hora de inicio.');
  }
  if ('horaInicio' in dia && 'horaFin' in dia && dia.horaInicio === dia.horaFin) {
    errores.push('La hora de inicio y la de fin son la misma.');
  }
  // Un día sin dolor no tiene un dolor al que ponerle horas: con horas, alguno
  // de los dos datos está mal, y no se puede saber cuál. Alcanza con mirar el
  // inicio: un fin sin inicio ya se rechazó arriba.
  if (dia.nivel === SIN_DOLOR && 'horaInicio' in dia) {
    errores.push('Un día sin dolor no tiene horas de dolor.');
  }
  return errores;
}

/** Una lista de textos sin vacíos ni repetidos al normalizar (RN-03). */
function validarLista(lista, cada, todas) {
  if (!Array.isArray(lista)) return [`${todas} tienen que ser una lista.`];
  const errores = [];
  const vistas = new Set();
  for (const elemento of lista) {
    if (typeof elemento !== 'string' || normalizar(elemento) === '') {
      errores.push(`Hay un${cada === 'etiqueta' ? 'a' : ''} ${cada} vací${cada === 'etiqueta' ? 'a' : 'o'}.`);
      continue;
    }
    const clave = normalizar(elemento);
    if (vistas.has(clave)) errores.push(`${cada === 'etiqueta' ? 'La' : 'El'} ${cada} "${elemento}" está repetid${cada === 'etiqueta' ? 'a' : 'o'}.`);
    vistas.add(clave);
  }
  return errores;
}

/** Saca espacios de los bordes, vacíos y repetidos de una lista de textos. */
function limpiarLista(lista) {
  const vistas = new Set();
  return lista
    .map((e) => (typeof e === 'string' ? e.trim() : e))
    .filter((e) => {
      if (typeof e !== 'string' || e === '') return false;
      const clave = normalizar(e);
      if (vistas.has(clave)) return false;
      vistas.add(clave);
      return true;
    });
}

/**
 * Limpia lo que escribió el usuario sin cambiar lo que dijo: saca espacios de
 * los bordes, descarta etiquetas y síntomas vacíos y repetidos (la primera
 * forma gana), y saca un comentario vacío o una hora vacía. Las mayúsculas y
 * las tildes quedan como estaban.
 */
function limpiarDia(dia) {
  const limpio = { ...dia };
  if (typeof limpio.comentario === 'string' && limpio.comentario.trim() === '') delete limpio.comentario;
  for (const campo of ['horaInicio', 'horaFin']) {
    if (limpio[campo] === null || limpio[campo] === '') delete limpio[campo];
  }
  for (const campo of ['sintomas', 'etiquetas']) {
    if (!Array.isArray(limpio[campo])) continue;
    limpio[campo] = limpiarLista(limpio[campo]);
    if (limpio[campo].length === 0) delete limpio[campo];
  }
  return limpio;
}

/**
 * Anota un día, o corrige uno ya anotado.
 *
 * Si el día ya estaba, los campos nuevos se suman a los que tenía: corregir el
 * nivel no borra el comentario. Para sacar un comentario o una hora se manda
 * vacío; para sacar los síntomas, una lista vacía.
 *
 * **El nivel es obligatorio la primera vez.** Anotar solo un comentario en un
 * día sin anotar falla, en vez de crear un día con algún nivel inventado.
 *
 * Un síntoma que no estaba en el catálogo entra en él, y desde ahí es un botón
 * más. Uno que ya estaba escrito de otra forma se guarda con la forma del
 * catálogo (L-002).
 */
export function anotarDia(estado, fecha, datos) {
  const anterior = estado.dias[fecha];
  const dia = limpiarDia({ ...anterior, ...datos });
  const errores = validarDia(fecha, dia);
  if (errores.length > 0) return fallo(errores);

  // Síntomas y etiquetas, igual: lo que no estaba en su catálogo entra; lo que
  // estaba escrito de otra forma se guarda con la forma del catálogo.
  const catalogos = { sintomas: estado.sintomas, etiquetas: estado.etiquetas };
  for (const campo of ['sintomas', 'etiquetas']) {
    if (!dia[campo]) continue;
    dia[campo] = dia[campo].map((escrito) => {
      const existente = catalogos[campo].find((s) => normalizar(s) === normalizar(escrito));
      if (existente) return existente;
      catalogos[campo] = [...catalogos[campo], escrito];
      return escrito;
    });
  }

  return exito({ ...estado, ...catalogos, dias: { ...estado.dias, [fecha]: dia } });
}

/**
 * Agrega un síntoma al catálogo, para que aparezca como botón aunque todavía
 * no se haya usado en ningún día. Si ya estaba, lo dice (L-005).
 */
export function agregarSintoma(estado, nombre) {
  if (typeof nombre !== 'string' || normalizar(nombre) === '') return fallo(['Falta el nombre del síntoma.']);
  const existente = estado.sintomas.find((s) => normalizar(s) === normalizar(nombre));
  if (existente) return fallo([`"${existente}" ya está en la lista.`]);
  return exito({ ...estado, sintomas: [...estado.sintomas, nombre.trim()] });
}

/** Borra un día: vuelve a quedar sin anotar. */
export function borrarDia(estado, fecha) {
  if (!(fecha in estado.dias)) return fallo([`El ${fecha} no estaba anotado.`]);
  const dias = { ...estado.dias };
  delete dias[fecha];
  return exito({ ...estado, dias });
}

/**
 * Cuál de los tres estados tiene una fecha (regla 3): `sin anotar`,
 * `sin dolor` o `con dolor`. Los tres se distinguen en el dato, no solo en la
 * pantalla.
 */
export function estadoDelDia(estado, fecha) {
  const dia = estado.dias[fecha];
  if (dia === undefined) return { tipo: 'sin anotar' };
  return { tipo: dia.nivel === SIN_DOLOR ? 'sin dolor' : 'con dolor', dia };
}

// ── Medicamentos ─────────────────────────────────────────────────────────────

/** El medicamento del catálogo con ese nombre, comparado normalizado, o `null`. */
export function buscarMedicamento(estado, nombre) {
  const clave = normalizar(nombre);
  return estado.medicamentos.find((m) => normalizar(m.nombre) === clave) ?? null;
}

/**
 * Devuelve el estado con ese medicamento en el catálogo, agregándolo si no
 * estaba. Si ya estaba con otra forma de escribirlo, se usa la que ya estaba
 * (L-002): la segunda vez gana la forma que ya existe.
 */
function asegurarMedicamento(estado, nombre, tipo) {
  const existente = buscarMedicamento(estado, nombre);
  if (existente) {
    if (existente.tipo !== tipo) {
      return fallo([`"${existente.nombre}" está en el catálogo como medicamento ${existente.tipo}, no ${tipo}.`]);
    }
    return exito(estado, { medicamento: existente });
  }
  const medicamento = { nombre: nombre.trim(), tipo, maximoMensual: null };
  return exito({ ...estado, medicamentos: [...estado.medicamentos, medicamento] }, { medicamento });
}

/**
 * Fija el máximo de días por mes de un medicamento, o lo saca con `null`.
 *
 * Lo fija el usuario con lo que le dijo su médico (RN-07): la app no trae
 * ninguno de fábrica.
 */
export function fijarMaximoMensual(estado, nombre, maximo) {
  const medicamento = buscarMedicamento(estado, nombre);
  if (!medicamento) return fallo([`"${nombre}" no está en el catálogo.`]);
  if (maximo !== null && !(Number.isInteger(maximo) && maximo >= 1 && maximo <= 31)) {
    return fallo([`El máximo tiene que ser un número de días entre 1 y 31, y es "${maximo}".`]);
  }
  return exito({
    ...estado,
    medicamentos: estado.medicamentos.map((m) => (m === medicamento ? { ...m, maximoMensual: maximo } : m)),
  });
}

// ── Tomas ────────────────────────────────────────────────────────────────────

/**
 * Revisa una toma. `hora` es `HH:MM` o `null`: las tomas importadas del Excel
 * no tienen hora, porque el Excel nunca la tuvo (RN-10), y no se inventa.
 */
export function validarToma(toma) {
  const errores = [];
  if (!esFecha(toma.fecha)) errores.push(`"${toma.fecha}" no es una fecha válida.`);
  if (toma.hora !== null && !PATRON_HORA.test(String(toma.hora))) {
    errores.push(`"${toma.hora}" no es una hora HH:MM. Si no se sabe, queda sin hora.`);
  }
  if (typeof toma.medicamento !== 'string' || toma.medicamento.trim() === '') {
    errores.push('Falta el medicamento.');
  }
  if (!Number.isInteger(toma.cantidad) || toma.cantidad < 1) {
    errores.push(`La cantidad tiene que ser un entero de 1 en adelante, y es "${toma.cantidad}".`);
  }
  return errores;
}

/**
 * Anota una toma de rescate. El medicamento, si no estaba, entra al catálogo
 * (CU-02). La cantidad, si no se dice, es 1.
 *
 * La cantidad son unidades: dos pastillas juntas son una toma de cantidad 2, y
 * **cuentan como dos consumos** (decidido por el usuario, D-016). Lo que
 * cuenta "días con medicación" son las fechas; lo que cuenta "consumos" es la
 * suma de las cantidades.
 *
 * **No crea ni toca el día.** Tomar un medicamento no dice cuánto dolió: un día
 * con una toma y sin nivel sigue sin anotar.
 */
export function agregarToma(estado, { fecha, hora = null, medicamento, cantidad = 1 }) {
  const errores = validarToma({ fecha, hora, medicamento, cantidad });
  if (errores.length > 0) return fallo(errores);

  const catalogo = asegurarMedicamento(estado, medicamento, 'rescate');
  if (!catalogo.ok) return catalogo;

  const id = estado.siguienteId;
  const toma = { id, fecha, hora, medicamento: catalogo.medicamento.nombre, cantidad };
  return exito({
    ...catalogo.estado,
    tomas: [...catalogo.estado.tomas, toma],
    siguienteId: id + 1,
  }, { id });
}

/** Quita una toma por su id. El medicamento queda en el catálogo. */
export function borrarToma(estado, id) {
  const toma = estado.tomas.find((t) => t.id === id);
  if (!toma) return fallo([`No hay ninguna toma con el id ${id}.`]);
  return exito({ ...estado, tomas: estado.tomas.filter((t) => t !== toma) }, { toma });
}

// ── Tratamientos ─────────────────────────────────────────────────────────────

/** Revisa un tratamiento: un medicamento crónico en una dosis, durante un período. */
export function validarTratamiento(tratamiento) {
  const errores = [];
  if (typeof tratamiento.medicamento !== 'string' || tratamiento.medicamento.trim() === '') {
    errores.push('Falta el medicamento.');
  }
  if (typeof tratamiento.dosis !== 'string' || tratamiento.dosis.trim() === '') {
    errores.push('Falta la dosis.');
  }
  if (!esFecha(tratamiento.inicio)) errores.push(`"${tratamiento.inicio}" no es una fecha de inicio válida.`);
  if (tratamiento.fin !== null) {
    if (!esFecha(tratamiento.fin)) errores.push(`"${tratamiento.fin}" no es una fecha de fin válida.`);
    else if (esFecha(tratamiento.inicio) && tratamiento.fin < tratamiento.inicio) {
      errores.push('El tratamiento termina antes de empezar.');
    }
  }
  return errores;
}

/** ¿Se pisan dos períodos? `fin: null` es "sigue abierto". */
export function sePisan(a, b) {
  const finA = a.fin ?? '9999-12-31';
  const finB = b.fin ?? '9999-12-31';
  return a.inicio <= finB && b.inicio <= finA;
}

/**
 * Agrega un período de tratamiento. `fin` es `null` si sigue abierto.
 *
 * Dos períodos del mismo medicamento no se pueden pisar: un cambio de dosis
 * cierra uno y abre otro (D-005), y dos dosis a la vez dejarían a CU-09 sin
 * saber con cuál comparar.
 */
export function agregarTratamiento(estado, { medicamento, dosis, inicio, fin = null }) {
  const nuevo = { medicamento, dosis, inicio, fin };
  const errores = validarTratamiento(nuevo);
  if (errores.length > 0) return fallo(errores);

  const catalogo = asegurarMedicamento(estado, medicamento, 'crónico');
  if (!catalogo.ok) return catalogo;
  const nombre = catalogo.medicamento.nombre;

  const pisado = estado.tratamientos.find((t) => normalizar(t.medicamento) === normalizar(nombre) && sePisan(t, nuevo));
  if (pisado) {
    return fallo([`Se pisa con ${pisado.medicamento} ${pisado.dosis}, desde el ${formatearFechaNumerica(pisado.inicio)}. ` +
      'Si cambió la dosis, usá "cambiar dosis".']);
  }

  const id = estado.siguienteId;
  const tratamiento = { id, medicamento: nombre, dosis: dosis.trim(), inicio, fin };
  return exito({
    ...catalogo.estado,
    tratamientos: [...catalogo.estado.tratamientos, tratamiento],
    siguienteId: id + 1,
  }, { id });
}

/**
 * Fija cuándo terminó un período, o lo reabre con `null`. Sirve para "lo
 * dejé" y para corregir una fecha mal cargada.
 *
 * El período corregido se revisa entero: no puede terminar antes de empezar
 * ni pisarse con otro período del mismo medicamento (D-005).
 */
export function fijarFinDeTratamiento(estado, id, fin) {
  const anterior = estado.tratamientos.find((t) => t.id === id);
  if (!anterior) return fallo(['Ese tratamiento no existe.']);
  const corregido = { ...anterior, fin };
  const errores = validarTratamiento(corregido);
  if (errores.length > 0) return fallo(errores);
  const pisado = estado.tratamientos.find((t) => t.id !== id && t.medicamento === anterior.medicamento && sePisan(t, corregido));
  if (pisado) {
    return fallo([`Así se pisaría con ${pisado.medicamento} ${pisado.dosis}, desde el ${formatearFechaNumerica(pisado.inicio)}.`]);
  }
  return exito({ ...estado, tratamientos: estado.tratamientos.map((t) => (t.id === id ? corregido : t)) });
}

/** Quita un período por su id. El medicamento queda en el catálogo. */
export function borrarTratamiento(estado, id) {
  const tratamiento = estado.tratamientos.find((t) => t.id === id);
  if (!tratamiento) return fallo(['Ese tratamiento no existe.']);
  return exito({ ...estado, tratamientos: estado.tratamientos.filter((t) => t !== tratamiento) }, { tratamiento });
}

/**
 * Cambia la dosis de un tratamiento desde una fecha: cierra el período el día
 * anterior y abre uno nuevo con la dosis nueva, que termina cuando terminaba el
 * viejo (CU-03, D-005). Es lo que hace que cargar una titulación no sea
 * tedioso.
 */
export function cambiarDosis(estado, id, { dosis, desde }) {
  const anterior = estado.tratamientos.find((t) => t.id === id);
  if (!anterior) return fallo(['Ese tratamiento no existe.']);
  if (!esFecha(desde)) return fallo([`"${desde}" no es una fecha válida.`]);
  if (desde <= anterior.inicio) {
    return fallo([`La dosis nueva tiene que empezar después del ${formatearFechaNumerica(anterior.inicio)}, cuando empezó la anterior.`]);
  }
  if (anterior.fin !== null && desde > anterior.fin) {
    return fallo([`Ese período terminó el ${formatearFechaNumerica(anterior.fin)}: no se le puede cambiar la dosis el ${formatearFechaNumerica(desde)}.`]);
  }
  if (typeof dosis !== 'string' || dosis.trim() === '') return fallo(['Falta la dosis.']);

  const id2 = estado.siguienteId;
  const cerrado = { ...anterior, fin: sumarDias(desde, -1) };
  const nuevo = { id: id2, medicamento: anterior.medicamento, dosis: dosis.trim(), inicio: desde, fin: anterior.fin };
  return exito({
    ...estado,
    tratamientos: [...estado.tratamientos.map((t) => (t.id === id ? cerrado : t)), nuevo],
    siguienteId: id2 + 1,
  }, { id: id2 });
}
