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
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

import {
  armar, armarServicio, MODULOS, importaciones, nombresDeclarados, aplanarModulo,
} from '../tools/build.mjs';
import { buscarErrorDeSintaxis } from '../tools/sintaxis.mjs';
import { buscarFugas, buscarFugasDelServicio } from '../tools/privacidad.mjs';
import { iconoComoDataUri } from '../tools/icono.mjs';
import { manifiesto, COLOR } from '../tools/manifiesto.mjs';

const leer = (ruta) => readFile(new URL(`../${ruta}`, import.meta.url), 'utf8');

async function entradaReal() {
  const fuentes = new Map();
  for (const ruta of MODULOS) fuentes.set(ruta, await leer(ruta));
  return {
    version: (await leer('VERSION')).trim(),
    plantilla: await leer('src/plantilla.html'),
    estilos: await leer('src/estilos.css'),
    fuentes,
    icono: iconoComoDataUri(),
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

test('el constructor llena los huecos de la plantilla', async () => {
  const html = armar(await entradaReal());
  assert.doesNotMatch(html, /\{\{ESTILOS\}\}|\{\{GUION\}\}|\{\{ICONO\}\}/);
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


// ── La versión publicada (D-013) ─────────────────────────────────────────────

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

/**
 * Corre el build de verdad, una vez, sobre un public/ vacío. Se borra antes
 * porque si no, un archivo que el build dejó de escribir seguiría ahí, viejo,
 * y los tests de abajo lo darían por bueno. Ningún otro archivo de tests lee
 * public/, así que borrarlo no le pisa nada a nadie.
 */
let construido = null;
const construir = () => (construido ??= rm(join(RAIZ, 'public'), { recursive: true, force: true })
  .then(() => promisify(execFile)('node', ['tools/build.mjs'], { cwd: RAIZ })));

test('el build deja la MISMA app en public/, byte a byte', async () => {
  // Si public/index.html se editara aparte, serían dos apps con el mismo
  // nombre y no habría forma de saber cuál se está usando.
  await construir();
  const [enDist, publicada] = await Promise.all([leer('dist/migranas.html'), leer('public/index.html')]);
  assert.ok(enDist === publicada, 'public/index.html no es igual a dist/migranas.html');
});

test('lo publicado incluye el trabajador de servicio, el manifiesto y el ícono', async () => {
  // Si faltara cualquiera, la app seguiría andando —esa es la trampa—: dejaría
  // de abrir sin conexión sin que nada se rompa ni avise.
  await construir();
  const version = (await leer('VERSION')).trim();
  const sw = await leer('public/sw.js');
  assert.ok(sw.includes(`'migranas-${version}'`),
    'la versión va en el nombre de la caché: es lo que tira la copia vieja al publicar');
  assert.doesNotMatch(sw, /\{\{VERSION\}\}/);
  assert.equal(buscarFugasDelServicio(sw), null);

  const m = JSON.parse(await leer('public/manifest.webmanifest'));
  assert.equal(m.version, version);

  const icono = await readFile(new URL('../public/icono.png', import.meta.url));
  assert.deepEqual([...icono.subarray(1, 4)], [0x50, 0x4e, 0x47]);
});

test('la app publicada tampoco pide nada a internet', async () => {
  await construir();
  assert.equal(buscarFugas(await leer('public/index.html')), null);
});

test('el HTML no menciona el manifiesto: lo cuelga la app solo si está en la web', async () => {
  // Desde el disco no hay ningún manifiesto al lado: pedirlo sería un error en
  // la consola, en el archivo bajado.
  const html = await leer('dist/migranas.html');
  assert.doesNotMatch(html, /<link[^>]*rel="manifest"/);
  assert.doesNotMatch(html, /<script[^>]*src=/);
});

test('un trabajador de servicio que habla con otro sitio frena la construcción', async () => {
  // L-004: se rompe el archivo real, en memoria.
  const real = await leer('src/servicio.js');
  assert.doesNotThrow(() => armarServicio(real, '1.0.0'));
  assert.throws(
    () => armarServicio(real.replace("cache.add('/')", "cache.add('https://otro.sitio/')"), '1.0.0'),
    /dirección de internet/,
  );
  assert.throws(() => armarServicio(real.replace("self.addEventListener('install', (evento) => {", "self.addEventListener('install', (evento) => {{"), '1.0.0'),
    /no se puede leer/);
});

test('la guardia del servicio rechaza cada forma de hablar con otro lado', () => {
  for (const sucio of [
    'fetch("https://x.com")', 'cache.add("//x.com/a")', 'new XMLHttpRequest()', 'new WebSocket(u)',
    'new EventSource(u)', 'navigator.sendBeacon(u)', 'importScripts("x.js")', 'import("x.js")',
  ]) {
    assert.notEqual(buscarFugasDelServicio(sucio), null, `dejó pasar: ${sucio}`);
  }
  // Y lo que es su trabajo sí pasa: pedir esta misma página.
  assert.equal(buscarFugasDelServicio("fetch(pedido); cache.add('/');"), null);
});

test('el ícono es un PNG de verdad, cuadrado y del tamaño que pide iOS', () => {
  const uri = iconoComoDataUri();
  assert.ok(uri.startsWith('data:image/png;base64,'));
  const png = Buffer.from(uri.slice('data:image/png;base64,'.length), 'base64');
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.subarray(12, 16).toString('ascii'), 'IHDR');
  assert.equal(png.readUInt32BE(16), 180, 'ancho');
  assert.equal(png.readUInt32BE(20), 180, 'alto');
  assert.equal(png.subarray(png.length - 8, png.length - 4).toString('ascii'), 'IEND');
});

test('el archivo construido lleva el ícono adentro, también el de Apple', async () => {
  const html = await leer('dist/migranas.html');
  assert.match(html, /<link rel="icon" href="data:image\/png;base64,[A-Za-z0-9+/=]+">/);
  assert.match(html, /<link rel="apple-touch-icon" href="data:image\/png;base64,[A-Za-z0-9+/=]+">/);
});

test('el manifiesto lleva lo que Android necesita, con el color de la app', async () => {
  const m = manifiesto('9.9.9');
  assert.equal(m.name, 'Migrañas');
  assert.equal(m.start_url, '/');
  assert.equal(m.display, 'standalone');
  assert.equal(m.version, '9.9.9');
  assert.equal(m.icons[0].src, '/icono.png');
  // El color está escrito en tres lugares (estilos, plantilla, manifiesto):
  // este test es lo que impide que dejen de coincidir.
  const [estilos, plantilla] = await Promise.all([leer('src/estilos.css'), leer('src/plantilla.html')]);
  assert.ok(estilos.includes(`--acento: ${COLOR};`), 'el acento de los estilos no es el del manifiesto');
  assert.ok(plantilla.includes(`<meta name="theme-color" content="${COLOR}">`), 'theme-color distinto');
});

// ── vercel.json: la promesa de cero red, hecha cumplir por el navegador ──────

const leerVercel = async () => JSON.parse(await leer('vercel.json'));

test('la política publicada prohíbe salir a internet y permite lo que la app necesita', async () => {
  // Es la única parte del proyecto que el navegador HACE CUMPLIR: la guardia
  // mira el código; esta cabecera le prohíbe al navegador conectarse aunque el
  // código lo pidiera. Si alguien la aflojara para arreglar algo, esto se pone
  // en rojo.
  const config = await leerVercel();
  const csp = config.headers.find((h) => h.source === '/(.*)')
    .headers.find((h) => h.key === 'Content-Security-Policy').value;

  assert.match(csp, /default-src 'none'/, 'lo que no está permitido, no se permite');
  assert.match(csp, /connect-src 'none'/, 'ni fetch, ni XHR, ni WebSocket');
  assert.match(csp, /form-action 'none'/, 'ningún formulario se envía a ningún lado');
  assert.match(csp, /script-src 'unsafe-inline'/);
  assert.match(csp, /style-src 'unsafe-inline'/);
  assert.match(csp, /img-src data:/);
  assert.doesNotMatch(csp, /https?:/);
  assert.doesNotMatch(csp, /\*/);
});

test('el trabajador de servicio solo puede hablar con este mismo sitio', async () => {
  const config = await leerVercel();
  const csp = config.headers.find((h) => h.source === '/sw.js')
    .headers.find((h) => h.key === 'Content-Security-Policy').value;
  assert.match(csp, /connect-src 'self'/);
  assert.doesNotMatch(csp, /https?:|\*/);
});

test('la configuración de publicación apunta a lo que el build genera', async () => {
  // El primer despliegue de Viajecor falló por esto: Vercel corrió el build y
  // después buscó una carpeta que no existía.
  const config = await leerVercel();
  assert.equal(config.outputDirectory, 'public');
  assert.equal(config.buildCommand, 'node tools/build.mjs');
  assert.match(await leer('tools/build.mjs'), /'public\/index\.html'/);
});
