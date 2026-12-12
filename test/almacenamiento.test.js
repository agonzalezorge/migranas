// Guardar y leer del teléfono, con un almacén de prueba que imita a
// localStorage. Se prueba sobre todo lo que sale mal, porque es donde se
// pierden datos.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  leerEstado, guardarEstado, puedeGuardarAlgo, almacenDelNavegador, clavesDeRescate,
  CLAVE_DATOS, PREFIJO_RESCATE, ALMACEN_BLOQUEADO,
} from '../src/datos/almacenamiento.js';
import { estadoVacio, anotarDia, VERSION_DEL_MODELO } from '../src/core/modelo.js';

/** Un almacén en memoria con la misma interfaz que localStorage. */
function almacenDePrueba(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => { datos.set(clave, String(valor)); },
    removeItem: (clave) => { datos.delete(clave); },
    get length() { return datos.size; },
    key: (i) => [...datos.keys()][i] ?? null,
  };
}

const AHORA = new Date(Date.UTC(2026, 11, 11, 15, 0, 0));
const conUnDia = () => anotarDia(estadoVacio(), '2026-12-11', { nivel: 3 }).estado;

test('la primera vez no hay nada: estado vacío, sin avisos, y se puede guardar', () => {
  const lectura = leerEstado(almacenDePrueba(), AHORA);
  assert.deepEqual(lectura.estado, estadoVacio());
  assert.deepEqual(lectura.incidencias, []);
  assert.equal(lectura.primeraVez, true);
  assert.equal(lectura.puedeGuardar, true);
  assert.equal(lectura.rescate, null);
});

test('una cadena vacía también es la primera vez', () => {
  assert.equal(leerEstado(almacenDePrueba({ [CLAVE_DATOS]: '' }), AHORA).primeraVez, true);
});

test('lo que se guarda se lee igual: ida y vuelta', () => {
  const almacen = almacenDePrueba();
  assert.deepEqual(guardarEstado(almacen, conUnDia()), { ok: true });
  const lectura = leerEstado(almacen, AHORA);
  assert.deepEqual(lectura.estado, conUnDia());
  assert.deepEqual(lectura.incidencias, []);
  assert.equal(lectura.primeraVez, false);
  assert.equal(lectura.puedeGuardar, true);
});

test('lo que no es JSON se aparta sin tocar, y la app abre vacía', () => {
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: '{esto no es json' });
  const lectura = leerEstado(almacen, AHORA);

  assert.deepEqual(lectura.estado, estadoVacio());
  assert.equal(lectura.rescate, `${PREFIJO_RESCATE}2026-12-11T15:00:00.000Z`);
  assert.equal(almacen.datos.get(lectura.rescate), '{esto no es json', 'la copia es exacta');
  assert.equal(almacen.datos.get(CLAVE_DATOS), '{esto no es json', 'lo original no se tocó');
  assert.match(lectura.incidencias.join(), /no se pudo leer.*no se borró/);
  assert.equal(lectura.puedeGuardar, true, 'con la copia apartada, guardar ya no pierde nada');
});

test('lo que es JSON pero no un estado también se aparta', () => {
  for (const crudo of ['[1,2]', '"hola"', '42', 'null']) {
    const lectura = leerEstado(almacenDePrueba({ [CLAVE_DATOS]: crudo }), AHORA);
    assert.notEqual(lectura.rescate, null, crudo);
    assert.deepEqual(lectura.estado, estadoVacio());
  }
});

test('si no se puede apartar la copia, la app no guarda: no pisa lo que no entendió', () => {
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: 'roto' });
  almacen.setItem = () => { throw new Error('lleno'); };
  const lectura = leerEstado(almacen, AHORA);
  assert.equal(lectura.rescate, null);
  assert.equal(lectura.puedeGuardar, false);
  assert.match(lectura.incidencias.join(), /No se pudo apartar una copia.*no va a guardar nada/);
});

test('si un registro quedó afuera, lo original se aparta antes de cualquier guardado', () => {
  const guardado = conUnDia();
  guardado.dias['2026-12-10'] = { nivel: 9 };
  const crudo = JSON.stringify(guardado);
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: crudo });

  const lectura = leerEstado(almacen, AHORA);
  assert.deepEqual(Object.keys(lectura.estado.dias), ['2026-12-11']);
  assert.equal(almacen.datos.get(lectura.rescate), crudo, 'lo descartado se puede volver a mirar');
  assert.match(lectura.incidencias.join(' '), /quedó afuera.*quedó apartado/);
  assert.equal(lectura.puedeGuardar, true);
});

test('si no quedó nada afuera, no se aparta nada', () => {
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: JSON.stringify(conUnDia()) });
  assert.equal(leerEstado(almacen, AHORA).rescate, null);
  assert.equal(almacen.datos.size, 1);
});

test('si algo quedó afuera y no se pudo apartar, no se guarda', () => {
  const guardado = conUnDia();
  guardado.dias['2026-12-10'] = { nivel: 9 };
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: JSON.stringify(guardado) });
  almacen.setItem = () => { throw new Error('lleno'); };
  const lectura = leerEstado(almacen, AHORA);
  assert.equal(lectura.puedeGuardar, false);
  assert.doesNotMatch(lectura.incidencias.join(), /quedó apartado/, 'no dice que apartó lo que no pudo apartar');
});

test('datos de una versión más nueva no se leen ni se pisan', () => {
  const crudo = JSON.stringify({ ...conUnDia(), version: VERSION_DEL_MODELO + 1 });
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: crudo });

  const lectura = leerEstado(almacen, AHORA);
  assert.equal(lectura.puedeGuardar, false);
  assert.deepEqual(lectura.estado, estadoVacio());
  assert.match(lectura.incidencias[0], /versión más nueva/);

  // Y aunque alguien se olvide de mirar `puedeGuardar`, guardar no lo pisa.
  const resultado = guardarEstado(almacen, conUnDia());
  assert.equal(resultado.ok, false);
  assert.match(resultado.error, /más nueva/);
  assert.equal(almacen.datos.get(CLAVE_DATOS), crudo);
});

test('si leer el almacenamiento falla, la app abre y no guarda', () => {
  const almacen = almacenDePrueba();
  almacen.getItem = () => { throw new Error('bloqueado'); };
  const lectura = leerEstado(almacen, AHORA);
  assert.deepEqual(lectura.estado, estadoVacio());
  assert.equal(lectura.puedeGuardar, false);
  assert.match(lectura.incidencias[0], /No se pudo leer el almacenamiento del navegador: bloqueado/);
});

test('un guardado que falla se dice, y si es por espacio, lo dice así', () => {
  const almacen = almacenDePrueba();
  almacen.setItem = () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; };
  assert.deepEqual(guardarEstado(almacen, conUnDia()),
    { ok: false, error: 'No se guardó: el almacenamiento del navegador está lleno.' });

  almacen.setItem = () => { const e = new Error('viejo'); e.code = 22; throw e; };
  assert.match(guardarEstado(almacen, conUnDia()).error, /está lleno/);

  almacen.setItem = () => { throw new Error('otra cosa'); };
  assert.deepEqual(guardarEstado(almacen, conUnDia()), { ok: false, error: 'No se guardó: otra cosa.' });
});

test('guardar encima de algo ilegible no lo impide: ya se apartó al abrir', () => {
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: 'roto' });
  assert.deepEqual(guardarEstado(almacen, conUnDia()), { ok: true });
});

test('el almacén bloqueado lee vacío y explica por qué no guarda', () => {
  assert.equal(ALMACEN_BLOQUEADO.getItem('x'), null);
  assert.throws(() => ALMACEN_BLOQUEADO.setItem('x', '1'), /no deja guardar datos/);
  assert.equal(puedeGuardarAlgo(ALMACEN_BLOQUEADO), false);
  assert.match(guardarEstado(ALMACEN_BLOQUEADO, conUnDia()).error, /no deja guardar datos/);
});

test('sin localStorage, se usa el almacén bloqueado en vez de romper', () => {
  // En Node no hay localStorage: es el mismo caso que un navegador que lo
  // tiene bloqueado.
  assert.equal(typeof localStorage, 'undefined');
  assert.equal(almacenDelNavegador(), ALMACEN_BLOQUEADO);
});

test('si nombrar localStorage lanza un error, tampoco se rompe', () => {
  Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('bloqueado'); }, configurable: true });
  try {
    assert.equal(almacenDelNavegador(), ALMACEN_BLOQUEADO);
  } finally {
    delete globalThis.localStorage;
  }
});

test('un localStorage nulo también es el almacén bloqueado', () => {
  globalThis.localStorage = null;
  try {
    assert.equal(almacenDelNavegador(), ALMACEN_BLOQUEADO);
  } finally {
    delete globalThis.localStorage;
  }
});

test('guardar encima de lo que guardó esta misma versión, se puede', () => {
  const almacen = almacenDePrueba();
  assert.deepEqual(guardarEstado(almacen, estadoVacio()), { ok: true });
  assert.deepEqual(guardarEstado(almacen, conUnDia()), { ok: true });
  assert.deepEqual(leerEstado(almacen, AHORA).estado, conUnDia());
});

test('con localStorage disponible, se usa', () => {
  const falso = almacenDePrueba();
  globalThis.localStorage = falso;
  try {
    assert.equal(almacenDelNavegador(), falso);
  } finally {
    delete globalThis.localStorage;
  }
});

test('poder guardar se prueba escribiendo, y no deja rastro', () => {
  const almacen = almacenDePrueba();
  assert.equal(puedeGuardarAlgo(almacen), true);
  assert.equal(almacen.datos.size, 0);
});

test('abrir la app muchas veces con lo mismo roto aparta una sola copia', () => {
  // Hasta que se guarde algo encima, cada apertura encuentra lo mismo: sin
  // esto, cada vez se apartaba otra copia igual, hasta llenar el almacenamiento.
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: 'roto' });
  const primera = leerEstado(almacen, AHORA);
  const segunda = leerEstado(almacen, new Date(AHORA.getTime() + 60_000));
  assert.equal(segunda.rescate, primera.rescate);
  assert.equal(segunda.puedeGuardar, true);
  assert.match(segunda.incidencias.join(), /quedó apartado/);
  assert.deepEqual(clavesDeRescate(almacen), [primera.rescate]);
});

test('si lo roto cambia, se aparta otra copia y la anterior queda', () => {
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: 'roto' });
  const primera = leerEstado(almacen, AHORA).rescate;
  almacen.setItem(CLAVE_DATOS, 'roto de otra forma');
  const segunda = leerEstado(almacen, new Date(AHORA.getTime() + 60_000)).rescate;
  assert.notEqual(segunda, primera);
  assert.deepEqual(clavesDeRescate(almacen), [primera, segunda]);
  assert.equal(almacen.getItem(segunda), 'roto de otra forma');
});

test('las copias apartadas se listan en orden y sin mezclar otras claves', () => {
  const almacen = almacenDePrueba({
    [`${PREFIJO_RESCATE}2026-12-11T10:00:00.000Z`]: 'b', otra: 'x', [CLAVE_DATOS]: '{}',
    [`${PREFIJO_RESCATE}2026-12-01T10:00:00.000Z`]: 'a',
  });
  assert.deepEqual(clavesDeRescate(almacen), [`${PREFIJO_RESCATE}2026-12-01T10:00:00.000Z`, `${PREFIJO_RESCATE}2026-12-11T10:00:00.000Z`]);
  assert.deepEqual(clavesDeRescate(ALMACEN_BLOQUEADO), []);
});

// ── Cargar un respaldo ───────────────────────────────────────────────────────

import { reemplazarConRespaldo, anotarRespaldo, leerUltimoRespaldo, CLAVE_ULTIMO_RESPALDO } from '../src/datos/almacenamiento.js';

test('cargar un respaldo aparta lo que había, entero, antes de reemplazarlo', () => {
  const antes = JSON.stringify(conUnDia());
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: antes });
  const nuevo = anotarDia(estadoVacio(), '2026-12-01', { nivel: 1 }).estado;
  const r = reemplazarConRespaldo(almacen, nuevo, AHORA);
  assert.deepEqual(r, { ok: true, rescate: `${PREFIJO_RESCATE}2026-12-11T15:00:00.000Z` });
  assert.equal(almacen.getItem(r.rescate), antes);
  assert.deepEqual(leerEstado(almacen, AHORA).estado, nuevo);
});

test('si no había nada, se carga sin apartar nada', () => {
  for (const inicial of [{}, { [CLAVE_DATOS]: '' }]) {
    const almacen = almacenDePrueba(inicial);
    assert.deepEqual(reemplazarConRespaldo(almacen, conUnDia(), AHORA), { ok: true, rescate: null });
    assert.deepEqual(clavesDeRescate(almacen), []);
  }
});

test('si no se puede apartar lo que había, no se carga nada', () => {
  const antes = JSON.stringify(conUnDia());
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: antes });
  const escribir = almacen.setItem;
  almacen.setItem = (clave, valor) => {
    if (clave.startsWith(PREFIJO_RESCATE)) throw new Error('lleno');
    escribir(clave, valor);
  };
  const r = reemplazarConRespaldo(almacen, estadoVacio(), AHORA);
  assert.equal(r.ok, false);
  assert.match(r.error, /no se pudo apartar una copia/);
  assert.equal(almacen.getItem(CLAVE_DATOS), antes, 'lo que había sigue igual');
});

test('si leer lo que hay falla, no se carga nada', () => {
  const almacen = almacenDePrueba();
  almacen.getItem = () => { throw new Error('bloqueado'); };
  let escrito = false;
  almacen.setItem = () => { escrito = true; };
  const r = reemplazarConRespaldo(almacen, conUnDia(), AHORA);
  assert.match(r.error, /no se pudo leer lo que hay guardado \(bloqueado\)/);
  assert.equal(escrito, false);
});

test('si guardar lo nuevo falla, se dice, y lo apartado queda', () => {
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: JSON.stringify(conUnDia()) });
  const escribir = almacen.setItem;
  almacen.setItem = (clave, valor) => {
    if (clave === CLAVE_DATOS) { const e = new Error('q'); e.name = 'QuotaExceededError'; throw e; }
    escribir(clave, valor);
  };
  const r = reemplazarConRespaldo(almacen, estadoVacio(), AHORA);
  assert.deepEqual(r, { ok: false, error: 'No se guardó: el almacenamiento del navegador está lleno.' });
  assert.equal(clavesDeRescate(almacen).length, 1);
});

test('cargar el mismo respaldo dos veces no aparta dos copias iguales', () => {
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: JSON.stringify(conUnDia()) });
  reemplazarConRespaldo(almacen, conUnDia(), AHORA);
  reemplazarConRespaldo(almacen, conUnDia(), new Date(AHORA.getTime() + 60_000));
  assert.equal(clavesDeRescate(almacen).length, 1);
});

test('el día del último respaldo se anota y se lee', () => {
  const almacen = almacenDePrueba();
  assert.equal(leerUltimoRespaldo(almacen), null);
  assert.equal(anotarRespaldo(almacen, '2026-12-11'), true);
  assert.equal(leerUltimoRespaldo(almacen), '2026-12-11');
  assert.equal(almacen.getItem(CLAVE_ULTIMO_RESPALDO), '2026-12-11');
});

test('un último respaldo raro, o un almacén que falla, es "nunca"', () => {
  assert.equal(leerUltimoRespaldo(almacenDePrueba({ [CLAVE_ULTIMO_RESPALDO]: 'ayer' })), null);
  const roto = almacenDePrueba();
  roto.getItem = () => { throw new Error('x'); };
  assert.equal(leerUltimoRespaldo(roto), null);
  assert.equal(anotarRespaldo(ALMACEN_BLOQUEADO, '2026-12-11'), false);
});

test('lo guardado con la forma 1 se abre con las horas convertidas y se puede seguir guardando (T-023)', () => {
  const viejo = { ...estadoVacio(), version: 1, dias: { '2026-12-11': { nivel: 3, horaInicio: '09:00', horaFin: '10:00' } } };
  const almacen = almacenDePrueba({ [CLAVE_DATOS]: JSON.stringify(viejo) });
  const lectura = leerEstado(almacen, AHORA);
  assert.deepEqual(lectura.estado.dias['2026-12-11'], { nivel: 3, horarios: [{ inicio: '09:00', fin: '10:00' }] });
  assert.equal(lectura.puedeGuardar, true);
  assert.equal(lectura.rescate, null, 'no se descartó nada: no hace falta apartar una copia');
  assert.deepEqual(guardarEstado(almacen, lectura.estado), { ok: true });
  assert.equal(JSON.parse(almacen.getItem(CLAVE_DATOS)).version, VERSION_DEL_MODELO);
});
