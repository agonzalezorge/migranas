// El respaldo (CU-11): bajar los datos a un archivo y volver a cargarlos.
//
// Esta no es una función más: **es la única copia que el usuario va a tener
// fuera del teléfono**. Los datos viven en un solo navegador, sin servidor y
// sin papelera; borrar los datos del navegador se lleva meses de registro.
// Patrón traído de Viajecor, con tres reglas:
//
//   1. **Se respalda todo**, no lo que se está mirando.
//   2. **El archivo se lee sin la app**: JSON con sangría y nombres en
//      castellano. Si dentro de cinco años la app no abre, el registro se
//      sigue entendiendo con cualquier editor de texto.
//   3. **Cargar un respaldo primero muestra qué va a pasar**, con números, y
//      recién después cambia algo.
//
// Este archivo no toca el navegador (regla 2 de CLAUDE.md): arma y lee texto.
// Descargar y guardar es cosa de `ui/app.js` y `datos/almacenamiento.js`.

import { VERSION_DEL_MODELO } from './modelo.js';
import { leerGuardado } from './lectura.js';
import { esFecha } from './fechas.js';

/**
 * `migranas-2026-12-11.json`. La fecha va en formato AAAA-MM-DD para que
 * varios respaldos en una carpeta queden en orden al ordenarlos por nombre.
 */
export function nombreDelRespaldo(fecha) {
  return `migranas-${fecha}.json`;
}

/**
 * El contenido del archivo. Lleva, además de los datos, de dónde salió y
 * cuándo: un archivo encontrado dentro de tres años tiene que explicarse solo.
 */
export function contenidoDelRespaldo(estado, { fecha, versionApp }) {
  const respaldo = {
    // Estos tres campos son para quien lea el archivo; al cargarlo, solo se
    // muestran en la previa.
    aplicacion: 'Migrañas',
    exportado: fecha,
    versionApp,
    ...estado,
  };
  return `${JSON.stringify(respaldo, null, 2)}\n`;
}

/**
 * Lee el texto de un archivo de respaldo. **Nunca lanza un error**: devuelve
 * `{ error }` con un motivo que se entiende, o lo leído.
 *
 * Lo leído pasa por **la misma puerta que lo guardado en el teléfono**
 * (`leerGuardado`): un archivo editado a mano no puede meter nada que la app no
 * aceptaría, y lo que no se entiende queda afuera con aviso, igual que al abrir.
 */
export function leerRespaldo(texto) {
  if (typeof texto !== 'string' || texto.trim() === '') return { error: 'El archivo está vacío.' };

  let leido;
  try {
    leido = JSON.parse(texto);
  } catch {
    return { error: 'Este archivo no es un respaldo de Migrañas: no se pudo leer como JSON. ¿Se copió a medias?' };
  }
  if (leido === null || typeof leido !== 'object' || Array.isArray(leido)) {
    return { error: 'Este archivo no tiene la forma de un respaldo de Migrañas.' };
  }
  if (leido.dias === undefined || !Number.isInteger(leido.version)) {
    return {
      error: 'Este archivo no tiene días ni versión, así que no parece un respaldo de Migrañas. ' +
        'Los respaldos se llaman migranas-AAAA-MM-DD.json.',
    };
  }
  if (leido.version > VERSION_DEL_MODELO) {
    return {
      error: `Este respaldo lo hizo una versión más nueva de la app (formato ${leido.version}; ` +
        `esta entiende hasta el ${VERSION_DEL_MODELO}). Abrí la app actualizada para cargarlo.`,
    };
  }

  // `leerGuardado` arma el estado solo con los campos que conoce: los que el
  // archivo trae para quien lo lea (`aplicacion`, `exportado`...) no entran.
  const lectura = leerGuardado(leido);
  return {
    estado: lectura.estado,
    incidencias: lectura.incidencias,
    exportado: esFecha(leido.exportado) ? leido.exportado : null,
    versionApp: typeof leido.versionApp === 'string' ? leido.versionApp : null,
  };
}

/**
 * Qué pasaría si se carga el respaldo, **sin cambiar nada**: es lo que se le
 * muestra al usuario antes de que decida.
 *
 * Cargar un respaldo **reemplaza** lo que hay (D-019). Por eso el número que
 * más importa es `sePierden`: los días que hay ahora en el teléfono y el
 * archivo no tiene. Es el que nadie mira y el que más duele.
 */
export function previsualizar(actual, leido) {
  const ahora = actual.dias;
  const delArchivo = leido.estado.dias;
  const fechasAhora = Object.keys(ahora);
  return {
    diasEnArchivo: Object.keys(delArchivo).length,
    diasAhora: fechasAhora.length,
    sePierden: fechasAhora.filter((f) => !(f in delArchivo)).sort(),
    cambian: fechasAhora.filter((f) => f in delArchivo && !mismoDia(ahora[f], delArchivo[f])).sort(),
    tomas: leido.estado.tomas.length,
    tratamientos: leido.estado.tratamientos.length,
    exportado: leido.exportado,
    versionApp: leido.versionApp,
    incidencias: leido.incidencias,
  };
}

/**
 * ¿Dicen lo mismo dos días? Compara campo por campo y no el texto entero: el
 * mismo día puede tener los campos en otro orden, y eso no es un cambio. Vale
 * también adentro de cada horario (T-023): `{ fin, inicio }` dice lo mismo que
 * `{ inicio, fin }`. El orden de una lista, en cambio, sí es un dato.
 */
function mismoDia(a, b) {
  // Una lista también es un objeto, con claves 0, 1, 2...: ordenarlas por
  // clave la deja en su orden, y así no necesita un caso aparte.
  const ordenado = (valor) => {
    if (valor === null || typeof valor !== 'object') return valor;
    return Object.keys(valor).sort().map((k) => [k, ordenado(valor[k])]);
  };
  return JSON.stringify(ordenado(a)) === JSON.stringify(ordenado(b));
}
