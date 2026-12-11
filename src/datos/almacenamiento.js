// La única puerta a los datos guardados en el teléfono. Patrón traído de
// Viajecor.
//
// Acá vive **la única copia** de lo que el usuario anotó: no hay servidor, no
// hay papelera, no hay historial. Un error de este archivo no da un número mal:
// borra meses de registro. Una regla gobierna todo lo de abajo:
//
//   ANTE LA DUDA, NO SE ESCRIBE.
//
// Si lo guardado no se entiende, la app abre igual, **avisa** y **aparta una
// copia intacta** de lo original antes de que nada pueda escribir encima. Un
// dato ilegible todavía se puede rescatar; uno sobrescrito, no.

import { estadoVacio, VERSION_DEL_MODELO } from '../core/modelo.js';
import { leerGuardado } from '../core/lectura.js';

/** La clave de localStorage donde vive todo. */
export const CLAVE_DATOS = 'migranas:datos';

/** El prefijo de las copias apartadas de lo que no se pudo leer entero. */
export const PREFIJO_RESCATE = 'migranas:rescate:';

/**
 * El almacenamiento del navegador, o uno de mentira que dice la verdad.
 *
 * **Nunca lanza un error al buscarlo.** Hay navegadores donde `localStorage` no
 * falta sino que lanza un error con solo nombrarlo —una ventana privada con el
 * almacenamiento bloqueado—. En Viajecor eso dejó la app en blanco, sin una
 * palabra. Acá se devuelve un almacén que lee vacío y que al escribir falla
 * con un motivo que se entiende.
 */
export function almacenDelNavegador() {
  try {
    if (localStorage) return localStorage;
  } catch {
    // Nombrarlo lanzó un error: el navegador lo tiene bloqueado, o no existe
    // (en Node, nombrar algo que no existe también lanza un error).
  }
  return ALMACEN_BLOQUEADO;
}

export const ALMACEN_BLOQUEADO = {
  length: 0,
  key: () => null,
  getItem: () => null,
  setItem: () => {
    throw new Error('este navegador no deja guardar datos (¿una ventana de incógnito?)');
  },
};

/**
 * Lee lo guardado. **Nunca lanza un error**: que la app no abra porque un dato
 * está raro es el peor resultado posible.
 *
 *   { estado, incidencias, primeraVez, puedeGuardar, rescate }
 *
 * `puedeGuardar` en `false` quiere decir que guardar encima destruiría algo que
 * esta versión no entiende: la app tiene que mostrar los datos pero no
 * escribir. `rescate` es la clave de la copia apartada, si se apartó una.
 */
export function leerEstado(almacen, ahora = new Date()) {
  const incidencias = [];
  const vacio = (extra) => ({ estado: estadoVacio(), incidencias, primeraVez: false, puedeGuardar: true, rescate: null, ...extra });

  let crudo;
  try {
    crudo = almacen.getItem(CLAVE_DATOS);
  } catch (error) {
    incidencias.push(`No se pudo leer el almacenamiento del navegador: ${error.message}.`);
    // No se sabe qué hay: guardar encima podría pisarlo.
    return vacio({ puedeGuardar: false });
  }

  if (crudo === null || crudo === '') return vacio({ primeraVez: true });

  let guardado;
  try {
    guardado = JSON.parse(crudo);
  } catch {
    guardado = null;
  }
  if (guardado === null || typeof guardado !== 'object' || Array.isArray(guardado)) {
    const rescate = apartar(almacen, crudo, ahora, incidencias);
    incidencias.push(
      'Lo que había guardado no se pudo leer. La app arranca vacía, pero lo anterior no se ' +
      'borró: quedó apartado sin tocar.',
    );
    return vacio({ rescate, puedeGuardar: rescate !== null });
  }

  // Datos de una versión MÁS NUEVA de la app: esta no sabe qué significan, y
  // guardar encima los destruiría. Se abre sin datos y sin guardar.
  if (Number.isInteger(guardado.version) && guardado.version > VERSION_DEL_MODELO) {
    incidencias.push(
      `Estos datos los guardó una versión más nueva de la app (formato ${guardado.version}; ` +
      `esta entiende hasta el ${VERSION_DEL_MODELO}). No se tocaron. Abrí la versión nueva.`,
    );
    return vacio({ puedeGuardar: false });
  }

  const lectura = leerGuardado(guardado);
  incidencias.push(...lectura.incidencias);

  // Si algo quedó afuera, lo original se aparta ANTES de que el primer guardado
  // lo pise: lo descartado se puede volver a mirar.
  let rescate = null;
  if (lectura.descartados > 0) {
    rescate = apartar(almacen, crudo, ahora, incidencias);
    if (rescate) incidencias.push('Lo que había guardado, entero y sin tocar, quedó apartado por las dudas.');
  }

  return {
    estado: lectura.estado,
    incidencias,
    primeraVez: false,
    puedeGuardar: lectura.descartados === 0 || rescate !== null,
    rescate,
  };
}

/**
 * Guarda el estado. Devuelve `{ ok: true }` o `{ ok: false, error }` con un
 * motivo para mostrar: **un guardado que falla se dice**, porque el usuario
 * cree que anotó algo que se va a perder.
 *
 * Antes de escribir, mira lo que hay: si lo guardó una versión más nueva de la
 * app, no lo pisa, aunque quien llama se haya olvidado de `puedeGuardar`.
 */
export function guardarEstado(almacen, estado) {
  try {
    const actual = JSON.parse(almacen.getItem(CLAVE_DATOS) ?? 'null');
    if (Number.isInteger(actual?.version) && actual.version > VERSION_DEL_MODELO) {
      return { ok: false, error: 'Lo guardado es de una versión más nueva de la app, y no se pisa.' };
    }
  } catch {
    // Si lo que hay no se puede leer, `leerEstado` ya lo apartó al abrir.
  }

  try {
    almacen.setItem(CLAVE_DATOS, JSON.stringify(estado));
    return { ok: true };
  } catch (error) {
    const lleno = error?.name === 'QuotaExceededError' || error?.code === 22;
    return {
      ok: false,
      error: lleno
        ? 'No se guardó: el almacenamiento del navegador está lleno.'
        : `No se guardó: ${error.message}.`,
    };
  }
}

/**
 * Aparta una copia de lo guardado, con la fecha y hora en la clave.
 *
 * Si ya hay una copia apartada **idéntica**, se reusa esa: mientras lo roto
 * siga ahí, cada vez que se abre la app se encuentra lo mismo, y apartarlo de
 * nuevo llenaría el almacenamiento con copias iguales hasta que guardar falle.
 */
function apartar(almacen, crudo, ahora, incidencias) {
  const yaApartada = clavesDeRescate(almacen).find((clave) => almacen.getItem(clave) === crudo);
  if (yaApartada) return yaApartada;
  const clave = `${PREFIJO_RESCATE}${ahora.toISOString()}`;
  try {
    almacen.setItem(clave, crudo);
    return clave;
  } catch (error) {
    incidencias.push(
      `No se pudo apartar una copia de lo que no se entendió (${error.message}). ` +
      'Para no pisarlo, la app no va a guardar nada.',
    );
    return null;
  }
}

/** Las claves de las copias apartadas, de la más vieja a la más nueva. */
export function clavesDeRescate(almacen) {
  const claves = [];
  for (let i = 0; i < almacen.length; i += 1) {
    const clave = almacen.key(i);
    if (clave?.startsWith(PREFIJO_RESCATE)) claves.push(clave);
  }
  return claves.sort();
}

/**
 * ¿Este navegador puede guardar? Se prueba de verdad, escribiendo y borrando
 * una clave de prueba: hay navegadores que tienen `localStorage` y fallan
 * recién al escribir.
 */
export function puedeGuardarAlgo(almacen) {
  const prueba = 'migranas:prueba';
  try {
    almacen.setItem(prueba, '1');
    almacen.removeItem?.(prueba);
    return true;
  } catch {
    return false;
  }
}

/**
 * Carga un respaldo **en lugar de** lo que hay (D-019). Antes de escribir,
 * aparta lo que había, entero: si el archivo era el equivocado, lo anterior
 * todavía está y se puede bajar desde la sección de respaldo.
 *
 * Si hay algo guardado y no se puede apartar, **no reemplaza**: ante la duda,
 * no se escribe.
 *
 * Devuelve `{ ok: true, rescate }` (la clave de lo apartado, o `null` si no
 * había nada) o `{ ok: false, error }`.
 */
export function reemplazarConRespaldo(almacen, estado, ahora = new Date()) {
  let crudo;
  try {
    crudo = almacen.getItem(CLAVE_DATOS);
  } catch (error) {
    return { ok: false, error: `No se cargó: no se pudo leer lo que hay guardado (${error.message}).` };
  }

  let rescate = null;
  if (crudo !== null && crudo !== '') {
    const problemas = [];
    rescate = apartar(almacen, crudo, ahora, problemas);
    if (rescate === null) {
      return { ok: false, error: 'No se cargó: no se pudo apartar una copia de lo que hay ahora, y reemplazarlo sin copia no tiene vuelta atrás.' };
    }
  }

  const guardado = guardarEstado(almacen, estado);
  if (!guardado.ok) return guardado;
  return { ok: true, rescate };
}

/** Dónde se anota el día del último respaldo bajado. Es un dato del teléfono, no del registro: no va dentro del respaldo. */
export const CLAVE_ULTIMO_RESPALDO = 'migranas:ultimo-respaldo';

/**
 * Anota que hoy se bajó un respaldo. Sin este dato no hay forma de decir
 * "hace tres semanas que no bajás uno". Si no se puede anotar, no pasa nada
 * grave: el respaldo ya se bajó.
 */
export function anotarRespaldo(almacen, fecha) {
  try {
    almacen.setItem(CLAVE_ULTIMO_RESPALDO, fecha);
    return true;
  } catch {
    return false;
  }
}

/** El día del último respaldo, o `null` si nunca se bajó uno (o no se sabe). */
export function leerUltimoRespaldo(almacen) {
  try {
    const fecha = almacen.getItem(CLAVE_ULTIMO_RESPALDO);
    return /^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '') ? fecha : null;
  } catch {
    return null;
  }
}
