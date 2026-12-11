// La promesa central: ningún dato sale del dispositivo (RN-06). La lista de lo
// prohibido vive en tools/privacidad.mjs y la usan el constructor y este test.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { buscarFugas } from '../tools/privacidad.mjs';

const leerConstruido = () => readFile(new URL('../dist/migranas.html', import.meta.url), 'utf8');

test('el archivo construido no tiene ninguna forma de mandar datos afuera', async () => {
  assert.equal(buscarFugas(await leerConstruido()), null);
});

test('la guardia rechaza cada forma de sacar datos', () => {
  const sucios = [
    ['una dirección', '<p>ver https://ejemplo.com</p>'],
    ['una dirección sin protocolo', 'const u = "//ejemplo.com/x";'],
    ['un fetch', 'const datos = fetch("/api");'],
    ['XMLHttpRequest', 'new XMLHttpRequest();'],
    ['un WebSocket', 'new WebSocket(ws);'],
    ['un EventSource', 'new EventSource(x);'],
    ['sendBeacon', 'navigator.sendBeacon(x, y);'],
    ['una carga dinámica', 'await import(ruta);'],
    ['un trabajador', 'new Worker("w.js");'],
    ['un formulario que se envía', '<form action="/guardar">'],
    ['un script externo', '<script src="app.js"></script>'],
    ['una hoja de estilos externa', '<link rel="stylesheet" href="x.css">'],
    ['un @import', '@import "fuente.css";'],
    ['un url() de estilos', 'body { background: url(fondo.png); }'],
    ['un URL() de estilos en mayúsculas', 'body { background: URL("fondo.png"); }'],
    ['un url() después de una coma', 'body { background: none,url(fondo.png); }'],
    ['una imagen externa', '<img src="foto.png">'],
    ['un iframe', '<iframe></iframe>'],
    ['un ícono externo', '<link rel="icon" href="/favicon.ico">'],
  ];

  for (const [que, html] of sucios) {
    assert.notEqual(buscarFugas(html), null, `la guardia dejó pasar ${que}`);
  }
});

test('lo que viaja dentro del archivo sí se acepta', () => {
  assert.equal(buscarFugas('<img src="data:image/png;base64,iVBORw0KGgo=">'), null);
  assert.equal(buscarFugas('<link rel="icon" href="data:,">'), null);
  assert.equal(buscarFugas('body { background: url(data:image/png;base64,AAA); }'), null);
  // El respaldo se arma en la memoria del teléfono: no es una salida.
  assert.equal(buscarFugas('enlace.href = URL.createObjectURL(archivo); URL.revokeObjectURL(enlace.href);'), null);
});

test('la guardia muerde sobre el archivo real, no solo sobre ejemplos inventados', async () => {
  // L-004: una guardia se prueba rompiendo algo en el lugar donde el error
  // ocurre. Se toma el archivo construido de verdad y se le mete una fuga en el
  // medio del guión —en memoria, sin escribir nada al disco—.
  const html = await leerConstruido();
  const corte = html.indexOf('function arrancar');
  assert.ok(corte > 0, 'no se encontró el guión de la app en el archivo construido');

  const conFuga = `${html.slice(0, corte)}fetch(datos);\n${html.slice(corte)}`;
  assert.match(String(buscarFugas(conFuga)), /petición fetch/);
});

test('el archivo construido lleva la versión del archivo VERSION', async () => {
  const html = await leerConstruido();
  const version = (await readFile(new URL('../VERSION', import.meta.url), 'utf8')).trim();
  assert.ok(html.includes(`__MIGRANAS_VERSION__ = ${JSON.stringify(version)}`),
    `el archivo construido no dice la versión ${version}: hay que correr el build`);
});
