// El modelo de datos: qué se guarda, qué forma tiene y qué no puede pasar.
//
// ── Las cuatro cosas que se guardan ──────────────────────────────────────────
//
//   días           el nivel de dolor de una fecha, con comentario y etiquetas
//   tomas          cada vez que se tomó un medicamento de rescate
//   tratamientos   un medicamento crónico en una dosis, durante un período
//   medicamentos   el catálogo: nombre, si es de rescate o crónico, su máximo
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

import { esFecha, sumarDias } from './fechas.js';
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
    siguienteId: 1,
  };
}

const fallo = (errores) => ({ ok: false, errores });
const exito = (estado, extra = {}) => ({ ok: true, estado, ...extra });

/** Los campos que tiene un día además de la fecha, que es su clave. */
const CAMPOS_DEL_DIA = ['nivel', 'nivelOriginal', 'comentario', 'etiquetas'];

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

  if ('comentario' in dia && typeof dia.comentario !== 'string') {
    errores.push('El comentario tiene que ser texto.');
  }

  if ('etiquetas' in dia) errores.push(...validarEtiquetas(dia.etiquetas));

  return errores;
}

function validarEtiquetas(etiquetas) {
  if (!Array.isArray(etiquetas)) return ['Las etiquetas tienen que ser una lista.'];
  const errores = [];
  const vistas = new Set();
  for (const etiqueta of etiquetas) {
    if (typeof etiqueta !== 'string' || normalizar(etiqueta) === '') {
      errores.push('Hay una etiqueta vacía.');
      continue;
    }
    const clave = normalizar(etiqueta);
    if (vistas.has(clave)) errores.push(`La etiqueta "${etiqueta}" está repetida.`);
    vistas.add(clave);
  }
  return errores;
}

/**
 * Limpia lo que escribió el usuario sin cambiar lo que dijo: saca espacios de
 * los bordes, descarta etiquetas vacías y repetidas (la primera forma gana) y
 * borra un comentario vacío. Las mayúsculas y las tildes quedan como estaban.
 */
function limpiarDia(dia) {
  const limpio = { ...dia };
  if ('comentario' in limpio) {
    if (typeof limpio.comentario === 'string' && limpio.comentario.trim() === '') delete limpio.comentario;
  }
  if (Array.isArray(limpio.etiquetas)) {
    const vistas = new Set();
    limpio.etiquetas = limpio.etiquetas
      .map((e) => (typeof e === 'string' ? e.trim() : e))
      .filter((e) => {
        if (typeof e !== 'string' || e === '') return false;
        const clave = normalizar(e);
        if (vistas.has(clave)) return false;
        vistas.add(clave);
        return true;
      });
    if (limpio.etiquetas.length === 0) delete limpio.etiquetas;
  }
  return limpio;
}

/**
 * Anota un día, o corrige uno ya anotado.
 *
 * Si el día ya estaba, los campos nuevos se suman a los que tenía: corregir el
 * nivel no borra el comentario. Para sacar un comentario se manda vacío.
 *
 * **El nivel es obligatorio la primera vez.** Anotar solo un comentario en un
 * día sin anotar falla, en vez de crear un día con algún nivel inventado.
 */
export function anotarDia(estado, fecha, datos) {
  const anterior = estado.dias[fecha];
  const dia = limpiarDia({ ...anterior, ...datos });
  const errores = validarDia(fecha, dia);
  if (errores.length > 0) return fallo(errores);

  return exito({ ...estado, dias: { ...estado.dias, [fecha]: dia } });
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

const PATRON_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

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
function sePisan(a, b) {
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
    return fallo([`Se pisa con ${pisado.medicamento} ${pisado.dosis}, desde el ${pisado.inicio}. ` +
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
    return fallo([`La dosis nueva tiene que empezar después del ${anterior.inicio}, cuando empezó la anterior.`]);
  }
  if (anterior.fin !== null && desde > anterior.fin) {
    return fallo([`Ese período terminó el ${anterior.fin}: no se le puede cambiar la dosis el ${desde}.`]);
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
