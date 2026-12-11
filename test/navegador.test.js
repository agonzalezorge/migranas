// La guardia de core/ (regla 2) y su herramienta, que también necesita sus
// propios tests (L-004).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

import { coreQueTocaElNavegador, sinComentarios, COSAS_DEL_NAVEGADOR } from '../tools/navegador.mjs';

test('ningún archivo de src/core/ toca el navegador — todos, no solo los de MODULOS', async () => {
  // L-006: se recorre la carpeta, no una lista. Un archivo nuevo que todavía no
  // entró al constructor también tiene que cumplir.
  const carpeta = new URL('../src/core/', import.meta.url);
  const fuentes = new Map();
  for (const nombre of await readdir(carpeta)) {
    if (nombre.endsWith('.js')) fuentes.set(`src/core/${nombre}`, await readFile(new URL(nombre, carpeta), 'utf8'));
  }
  assert.ok(fuentes.size > 0, 'no se encontró ningún archivo en src/core/');
  assert.deepEqual(coreQueTocaElNavegador(fuentes), []);
});

test('cada cosa del navegador se detecta, y dice archivo y línea', () => {
  for (const cosa of COSAS_DEL_NAVEGADOR) {
    const problemas = coreQueTocaElNavegador(new Map([['src/core/x.js', `const a = 1;\nconst b = ${cosa}.algo;`]]));
    assert.equal(problemas.length, 1, cosa);
    assert.match(problemas[0], new RegExp(`src/core/x\\.js:2 usa "${cosa}"`));
  }
});

test('fuera de core/ el navegador está permitido', () => {
  assert.deepEqual(coreQueTocaElNavegador(new Map([['src/ui/app.js', 'document.body;']])), []);
});

test('mencionar el navegador en un comentario no cuenta', () => {
  const codigo = '// no usa document\n/* ni window,\n   ni localStorage */\nconst a = 1; // ni navigator';
  assert.deepEqual(coreQueTocaElNavegador(new Map([['src/core/x.js', codigo]])), []);
});

test('quitar comentarios no borra código, ni cambia los números de línea', () => {
  const codigo = 'const a = 1; /* uno\ndos */ const b = window;\nconst c = 3; // nota';
  const limpio = sinComentarios(codigo);
  assert.equal(limpio.split('\n').length, 3);
  assert.match(limpio, /const b = window;/);
  assert.match(limpio, /const c = 3;/);
  assert.deepEqual(
    coreQueTocaElNavegador(new Map([['src/core/x.js', codigo]])).map((p) => p.split(' ')[0]),
    ['src/core/x.js:2'],
  );
});

test('una palabra que solo contiene el nombre no cuenta', () => {
  assert.deepEqual(coreQueTocaElNavegador(new Map([['src/core/x.js', 'const documentos = 1; const ventanaWindowed = 2;']])), []);
});
