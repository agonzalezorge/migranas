// RN-09: el repositorio es público, los datos del usuario no entran en él.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { archivosConDatosReales } from '../tools/datos-reales.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

test('git no sigue ni va a subir ningún archivo con forma de dato real', async () => {
  // `--others --exclude-standard` suma los archivos nuevos que todavía no se
  // agregaron pero que `git add -A` agregaría: el error se frena antes del
  // commit, no después.
  const { stdout } = await promisify(execFile)(
    'git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: RAIZ },
  );
  const rutas = stdout.split('\n').filter(Boolean);
  assert.ok(rutas.includes('package.json'), 'git ls-files no devolvió la lista esperada');
  assert.deepEqual(archivosConDatosReales(rutas), []);
});

test('se detecta cada forma de dato real, en cualquier carpeta', () => {
  for (const ruta of [
    'Migrañas - 2026.xlsx', 'docs/datos.XLSX', 'viejo.xls', 'a/b/planilla.xlsm',
    'planilla.ods', 'export.csv', 'respaldo-2026-12-11.json', 'descargas/migranas-respaldo.json',
  ]) {
    assert.equal(archivosConDatosReales([ruta]).length, 1, `no detectó ${ruta}`);
  }
});

test('los archivos del proyecto no se confunden con datos', () => {
  assert.deepEqual(archivosConDatosReales([
    'package.json', 'src/core/fechas.js', 'docs/PRODUCTO.md', 'test/fixtures/sintetico.json',
  ]), []);
});

test('.gitignore deja afuera las planillas, los respaldos y lo que genera el build', async () => {
  // Es la red de abajo: la guardia de arriba es la que frena, esto evita que
  // `git status` ni siquiera los ofrezca.
  const ignorados = await readFile(new URL('../.gitignore', import.meta.url), 'utf8');
  for (const patron of ['public/', '*.xlsx', '*.xls', '*.csv', 'respaldo*.json', 'migranas-*.json']) {
    assert.ok(ignorados.split('\n').includes(patron), `falta ${patron} en .gitignore`);
  }
});
