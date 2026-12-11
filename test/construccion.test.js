// Tests del constructor y sus guardias.
//
// El constructor es el único paso entre `src/` y lo que se abre en el celular,
// y sus fallas tienen una forma particular: **no dan error**. Un módulo
// olvidado o un error de sintaxis producen un archivo del tamaño esperado, con
// la construcción en verde, que abre en blanco.
//
// Las guardias se prueban con `armar`, que trabaja sobre textos: se le dan los
// módulos reales de `src/` rotos **en memoria** (L-004: en el archivo donde el
// error ocurre), sin dejar un archivo roto en el disco mientras otros tests lo
// leen.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { armar, MODULOS, importaciones, nombresDeclarados, aplanarModulo } from '../tools/build.mjs';
import { buscarErrorDeSintaxis } from '../tools/sintaxis.mjs';

const leer = (ruta) => readFile(new URL(`../${ruta}`, import.meta.url), 'utf8');

async function entradaReal() {
  const fuentes = new Map();
  for (const ruta of MODULOS) fuentes.set(ruta, await leer(ruta));
  return {
    version: (await leer('VERSION')).trim(),
    plantilla: await leer('src/plantilla.html'),
    estilos: await leer('src/estilos.css'),
    fuentes,
  };
}

/** La entrada real, con un módulo cambiado por `cambiar(codigo)`. */
async function conUnModuloCambiado(ruta, cambiar) {
  const entrada = await entradaReal();
  assert.ok(entrada.fuentes.has(ruta), `${ruta} no está en MODULOS`);
  entrada.fuentes.set(ruta, cambiar(entrada.fuentes.get(ruta)));
  return entrada;
}

// ── El archivo que está en el repositorio ────────────────────────────────────

test('dist/migranas.html está al día con src/', async () => {
  // Se commitea el archivo construido, porque es lo que el usuario baja. Si
  // alguien cambia src/ y se olvida de construir, el usuario recibe la versión
  // vieja con el número nuevo en el CHANGELOG. Este test lo frena.
  const esperado = armar(await entradaReal());
  const enElRepo = await leer('dist/migranas.html');
  assert.ok(esperado === enElRepo, 'dist/migranas.html quedó viejo: corré node tools/build.mjs');
});

test('la versión tiene su entrada en el CHANGELOG', async () => {
  // El usuario lee la versión arriba a la derecha para saber si el cambio ya le
  // llegó. Un número que se mueve sin decir qué cambió no le sirve.
  const [version, cambios] = await Promise.all([leer('VERSION'), leer('CHANGELOG.md')]);
  const titulo = new RegExp(`^## ${version.trim().replace(/\./g, '\\.')} — \\d{4}-\\d{2}-\\d{2}$`, 'm');
  assert.match(cambios, titulo, `falta la entrada "## ${version.trim()} — AAAA-MM-DD" en CHANGELOG.md`);
});

test('VERSION tiene forma MAYOR.MENOR.PARCHE', async () => {
  assert.match((await leer('VERSION')).trim(), /^\d+\.\d+\.\d+$/);
});

// ── Las guardias, rompiendo los módulos reales ───────────────────────────────

test('un error de sintaxis en un módulo real frena la construcción', async () => {
  const entrada = await conUnModuloCambiado('src/ui/app.js',
    (codigo) => codigo.replace('function arrancar() {', 'function arrancar() {{'));
  assert.throws(() => armar(entrada), /no se puede leer/);
});

test('un módulo de core/ que toca el navegador frena la construcción', async () => {
  const entrada = await conUnModuloCambiado('src/core/fechas.js',
    (codigo) => codigo.replace('const anio = String(', 'window.x = 1;\n  const anio = String('));
  assert.throws(() => armar(entrada), /src\/core\/fechas\.js:\d+ usa "window"/);
});

test('una fuga de red en un módulo real frena la construcción', async () => {
  const entrada = await conUnModuloCambiado('src/ui/app.js',
    (codigo) => codigo.replace('function arrancar() {', 'function arrancar() {\n  fetch(x);'));
  assert.throws(() => armar(entrada), /petición fetch/);
});

test('un módulo importado que no está en la lista frena la construcción', async () => {
  const entrada = await conUnModuloCambiado('src/ui/app.js',
    (codigo) => `import { algo } from '../core/inexistente.js';\n${codigo}`);
  assert.throws(() => armar(entrada), /importa src\/core\/inexistente\.js, que no está en MODULOS/);
});

test('un módulo que importa a otro que va después en la lista frena la construcción', async () => {
  const entrada = await entradaReal();
  const alReves = new Map([...entrada.fuentes].reverse());
  assert.throws(() => armar({ ...entrada, fuentes: alReves }), /está después/);
});

test('dos módulos que declaran el mismo nombre frenan la construcción', async () => {
  const entrada = await conUnModuloCambiado('src/ui/app.js',
    (codigo) => `${codigo}\nfunction diaDeLaSemana() {}\n`);
  assert.throws(() => armar(entrada), /Nombre repetido: "diaDeLaSemana"/);
});

test('la entrada real, sin romper nada, construye', async () => {
  // El control de los tests de arriba: si esto fallara, todos ellos pasarían
  // por el motivo equivocado.
  const entrada = await entradaReal();
  assert.doesNotThrow(() => armar(entrada));
  assert.match(armar(entrada), /<title>Migrañas<\/title>/);
});

test('el constructor llena los dos huecos de la plantilla', async () => {
  const html = armar(await entradaReal());
  assert.doesNotMatch(html, /\{\{ESTILOS\}\}|\{\{GUION\}\}/);
  assert.match(html, /--fondo:/, 'faltan los estilos');
  assert.match(html, /function formatearFechaLarga/, 'falta el guión');
});

// ── Las herramientas del constructor ─────────────────────────────────────────

test('aplanar quita import y export pero deja el código', () => {
  const plano = aplanarModulo(
    "import { a } from './a.js';\nexport function f() {}\nexport const b = 1;\nexport { f };\nconst c = 2;"
  );
  assert.equal(plano.trim().split('\n').filter(Boolean).join('|'), 'function f() {}|const b = 1;|const c = 2;');
});

test('las importaciones se resuelven contra la carpeta del módulo', () => {
  assert.deepEqual(
    importaciones("import { x } from '../core/fechas.js';\nimport { y } from './vecino.js';", 'src/ui/app.js'),
    ['src/core/fechas.js', 'src/ui/vecino.js'],
  );
});

test('las importaciones de Node no cuentan como módulos de src/', () => {
  // Un test puede importar `node:fs`; un módulo de src/ no debería, pero si lo
  // hiciera, el error tiene que ser el del navegador al abrir, no una ruta
  // inventada como "src/ui/node:fs".
  assert.deepEqual(importaciones("import { readFile } from 'node:fs';", 'src/ui/app.js'), []);
});

test('los nombres declarados incluyen funciones, constantes y clases', () => {
  assert.deepEqual(
    nombresDeclarados('function f() {}\nconst A = 1;\nlet b;\nclass C {}\nasync function g() {}\n  const adentro = 1;'),
    ['f', 'A', 'b', 'C', 'g'],
  );
});

test('la guardia de sintaxis acepta lo legible y rechaza lo roto', () => {
  assert.equal(buscarErrorDeSintaxis('const a = 1; function f() { return a; }'), null);
  for (const roto of ['const roto = ;', 'function f( { }', 'const a = {', 'const s = "sin cerrar;']) {
    assert.notEqual(buscarErrorDeSintaxis(roto), null, `no detectó: ${roto}`);
  }
});

test('la guardia de sintaxis no ejecuta lo que revisa', () => {
  globalThis.__tocado = false;
  assert.equal(buscarErrorDeSintaxis('globalThis.__tocado = true;'), null);
  assert.equal(globalThis.__tocado, false, 'la guardia ejecutó el código');
  delete globalThis.__tocado;
});
