// Lo que la app le pide al navegador para portarse como app. Todo es opcional
// y todo puede recibir un no: lo que se prueba es que ninguna respuesta rompa
// nada, porque lo peor sería que la app dejara de abrir por una comodidad.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  registrarServicio, pedirPersistencia, enlazarManifiesto, prepararLaWeb,
  RUTA_DEL_SERVICIO, RUTA_DEL_MANIFIESTO,
} from '../src/datos/instalacion.js';
import { readFile } from 'node:fs/promises';

// ── El trabajador de servicio ────────────────────────────────────────────────

test('desde un archivo no se registra: ahí no hace falta ni se puede', () => {
  let intentos = 0;
  const navegador = { serviceWorker: { register: () => { intentos += 1; } } };
  assert.deepEqual(registrarServicio(navegador, 'file:'), { pedido: false, motivo: 'archivo' });
  assert.equal(intentos, 0);
});

test('por http y por https sí, y siempre a la misma dirección', () => {
  for (const protocolo of ['http:', 'https:']) {
    const pedidas = [];
    const navegador = { serviceWorker: { register: (r) => { pedidas.push(r); return { catch: () => {} }; } } };
    assert.deepEqual(registrarServicio(navegador, protocolo), { pedido: true, motivo: null });
    assert.deepEqual(pedidas, [RUTA_DEL_SERVICIO]);
  }
});

test('un navegador que no los tiene no rompe nada', () => {
  assert.deepEqual(registrarServicio(undefined, 'https:'), { pedido: false, motivo: 'no lo tiene' });
  assert.deepEqual(registrarServicio({}, 'https:'), { pedido: false, motivo: 'no lo tiene' });
  assert.deepEqual(registrarServicio({ serviceWorker: {} }, 'https:'), { pedido: false, motivo: 'no lo tiene' });
});

test('si registrar lanza un error, la app sigue', () => {
  const navegador = { serviceWorker: { register: () => { throw new Error('no se puede'); } } };
  assert.deepEqual(registrarServicio(navegador, 'https:'), { pedido: false, motivo: 'falló' });
});

test('si la promesa se rompe después, no queda un error suelto', async () => {
  // Una promesa rechazada sin `catch` hace fallar este test: Node la reporta.
  const navegador = { serviceWorker: { register: () => Promise.reject(new Error('nada')) } };
  assert.equal(registrarServicio(navegador, 'https:').pedido, true);
  await new Promise((seguir) => setTimeout(seguir, 5));
});

// ── El almacenamiento permanente ─────────────────────────────────────────────

test('si ya estaba concedido, no se vuelve a pedir', async () => {
  let pedidos = 0;
  const navegador = { storage: { persisted: async () => true, persist: async () => { pedidos += 1; return true; } } };
  assert.equal(await pedirPersistencia(navegador), 'sí');
  assert.equal(pedidos, 0);
});

test('si no estaba, se pide, y la respuesta se dice tal cual', async () => {
  assert.equal(await pedirPersistencia({ storage: { persisted: async () => false, persist: async () => true } }), 'sí');
  assert.equal(await pedirPersistencia({ storage: { persisted: async () => false, persist: async () => false } }), 'no');
  assert.equal(await pedirPersistencia({ storage: { persist: async () => true } }), 'sí');
});

test('un navegador que no sabe contestar da "no se sabe", no un "no"', async () => {
  // Decir "no" cuando no se sabe es afirmar algo que no se comprobó.
  assert.equal(await pedirPersistencia(undefined), 'no se sabe');
  assert.equal(await pedirPersistencia({ storage: {} }), 'no se sabe');
  assert.equal(await pedirPersistencia({ storage: { persist: async () => { throw new Error('x'); } } }), 'no se sabe');
});

// ── El manifiesto ────────────────────────────────────────────────────────────

function documentoDePrueba() {
  const agregados = [];
  return {
    agregados,
    head: { appendChild: (nodo) => agregados.push(nodo) },
    createElement: (etiqueta) => ({ etiqueta }),
    querySelector: (selector) =>
      (selector === 'link[rel="manifest"]' ? agregados.find((n) => n.rel === 'manifest') ?? null : null),
  };
}

test('en la web se cuelga el manifiesto, una sola vez', () => {
  const documento = documentoDePrueba();
  assert.equal(enlazarManifiesto(documento, 'https:'), true);
  assert.equal(enlazarManifiesto(documento, 'https:'), false);
  assert.deepEqual(documento.agregados, [{ etiqueta: 'link', rel: 'manifest', href: RUTA_DEL_MANIFIESTO }]);
});

test('desde un archivo no se cuelga nada', () => {
  const documento = documentoDePrueba();
  assert.equal(enlazarManifiesto(documento, 'file:'), false);
  assert.deepEqual(documento.agregados, []);
});

// ── Las tres juntas ──────────────────────────────────────────────────────────

test('en la web se piden las tres cosas', async () => {
  const documento = documentoDePrueba();
  const registrados = [];
  const navegador = {
    serviceWorker: { register: (r) => { registrados.push(r); return Promise.resolve(); } },
    storage: { persisted: async () => false, persist: async () => true },
  };
  assert.equal(await prepararLaWeb(documento, navegador, 'https:'), 'sí');
  assert.deepEqual(registrados, [RUTA_DEL_SERVICIO]);
  assert.equal(documento.agregados.length, 1);
});

test('desde un archivo no se registra ni se cuelga nada, y nada se rompe', async () => {
  const documento = documentoDePrueba();
  let registros = 0;
  const navegador = { serviceWorker: { register: () => { registros += 1; } } };
  assert.equal(await prepararLaWeb(documento, navegador, 'file:'), 'no se sabe');
  assert.equal(registros, 0);
  assert.deepEqual(documento.agregados, []);
});

test('la app las pide al arrancar', async () => {
  // Comprobación de humo: app.js no se puede importar en Node (dibuja al
  // cargarse), así que se lee y se exige la llamada. Que funcione de verdad se
  // ve en el recorrido por el navegador.
  const app = await readFile(new URL('../src/ui/app.js', import.meta.url), 'utf8');
  assert.match(app, /^\s+prepararLaWeb\(document, navigator, location\.protocol\)\.then\(/m);
});
