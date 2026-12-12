// Arma la app, dos veces, desde src/. Traído de Viajecor.
//
//   - dist/migranas.html: un archivo autocontenido que se abre desde el disco,
//     sin conexión y sin servidor. Se commitea.
//   - public/: lo que Vercel publica (D-013). La MISMA app, byte a byte, como
//     index.html, más el trabajador de servicio, el manifiesto y el ícono. No se
//     commitea: lo genera este mismo build cuando Vercel despliega.
//
// Por qué existe este paso: el navegador bloquea los módulos de JavaScript
// cuando la página se abre desde file://. Para tener el código partido en
// archivos (que se puedan testear con Node) y a la vez un entregable de un solo
// archivo, hay que pegarlo todo al construir.
//
// Uso:  node tools/build.mjs

import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buscarFugas, buscarFugasDelServicio } from './privacidad.mjs';
import { iconoComoDataUri, pngDelIcono } from './icono.mjs';
import { manifiesto } from './manifiesto.mjs';
import { buscarErrorDeSintaxis } from './sintaxis.mjs';
import { coreQueTocaElNavegador } from './navegador.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// Orden de concatenación: cada archivo puede usar lo que definieron los
// anteriores. core/ primero (no depende de nada), después datos/, después ui/.
// Al agregar un módulo nuevo, agregarlo acá en la posición que le corresponde:
// si te olvidás, la construcción falla y te lo dice.
export const MODULOS = [
  'src/core/fechas.js',
  'src/core/texto.js',
  'src/core/escala.js',
  'src/core/html.js',
  'src/core/modelo.js',
  'src/core/lectura.js',
  'src/core/anotar.js',
  'src/core/respaldo.js',
  'src/core/mes.js',
  'src/core/importar.js',
  'src/core/tratamientos.js',
  'src/core/comparar.js',
  'src/core/medicacion.js',
  'src/core/reglas.js',
  'src/core/evolucion.js',
  'src/core/semana.js',
  'src/core/etiquetas.js',
  'src/core/rejilla.js',
  'src/datos/instalacion.js',
  'src/datos/almacenamiento.js',
  'src/datos/xml.js',
  'src/datos/zip.js',
  'src/datos/libro.js',
  'src/ui/pantallas/mensaje.js',
  'src/ui/pantallas/datos.js',
  'src/ui/pantallas/mes.js',
  'src/ui/pantallas/importar.js',
  'src/ui/pantallas/tratamientos.js',
  'src/ui/pantallas/evolucion.js',
  'src/ui/pantallas/semana.js',
  'src/ui/pantallas/etiquetas.js',
  'src/ui/pantallas/rejilla.js',
  'src/ui/pantallas/instrucciones.js',
  'src/ui/pantallas/inicio.js',
  'src/ui/app.js',
];

// Quita las líneas `import ... from '...'` y la palabra `export`. Los archivos
// de src/ se escriben como módulos de verdad para que los tests de Node los
// puedan importar; el archivo construido no los necesita porque queda todo
// junto en el mismo ámbito.
export function aplanarModulo(codigo) {
  return codigo
    .replace(/^\s*import\s[^;]*?;\s*$/gm, '')
    .replace(/^(\s*)export\s+(?=(const|let|var|function|class|async)\b)/gm, '$1')
    .replace(/^\s*export\s*\{[^}]*\}\s*;?\s*$/gm, '');
}

// Con todos los módulos en el mismo ámbito, dos archivos que declaren el mismo
// nombre producen un error recién al abrir la app en el navegador. Detectarlo
// acá convierte ese error tardío en un error de construcción.
export function nombresDeclarados(codigo) {
  const nombres = [];
  const patron = /^(?:const|let|var|function|class|async function)\s+([A-Za-z_$][\w$]*)/gm;
  let coincidencia;
  while ((coincidencia = patron.exec(codigo)) !== null) nombres.push(coincidencia[1]);
  return nombres;
}

/**
 * Las rutas que un módulo importa, resueltas contra la raíz del proyecto.
 *
 * Sirve para comprobar que la lista de arriba esté completa. Sin esto, importar
 * un archivo y olvidarse de agregarlo a MODULOS construye un `dist/` que se
 * rompe recién al abrirlo, con un error que no dice de dónde viene.
 */
export function importaciones(codigo, rutaDelModulo) {
  const patron = /^\s*import\s[^;]*?\sfrom\s*['"]([^'"]+)['"]\s*;?\s*$/gm;
  const rutas = [];
  let coincidencia;
  while ((coincidencia = patron.exec(codigo)) !== null) {
    const destino = coincidencia[1];
    if (!destino.startsWith('.')) continue;
    const carpeta = rutaDelModulo.split('/').slice(0, -1).join('/');
    rutas.push(posix.normalize(`${carpeta}/${destino}`));
  }
  return rutas;
}

/**
 * Arma el HTML a partir de los textos, sin tocar el disco. Lanza un error con
 * el motivo si alguna guardia no pasa. Separado de `construir` para que los
 * tests puedan darle un módulo roto **sin romper un archivo de verdad** mientras
 * otros tests lo leen.
 */
export function armar({ version, plantilla, estilos, fuentes, icono }) {
  const rutas = [...fuentes.keys()];
  const enLaLista = new Set(rutas);
  const partes = [];
  const vistos = new Map();

  for (const ruta of rutas) {
    const original = fuentes.get(ruta);

    for (const importada of importaciones(original, ruta)) {
      if (!enLaLista.has(importada)) {
        throw new Error(
          `${ruta} importa ${importada}, que no está en MODULOS. Al concatenar, ese ` +
          `archivo no entraría y la app fallaría recién al abrirla. Agregalo a la lista.`
        );
      }
      if (rutas.indexOf(importada) > rutas.indexOf(ruta)) {
        throw new Error(
          `${ruta} importa ${importada}, que en MODULOS está después. Al concatenar, ` +
          `se usaría antes de existir. Subilo en la lista.`
        );
      }
    }

    const codigo = aplanarModulo(original);
    for (const nombre of nombresDeclarados(codigo)) {
      if (vistos.has(nombre)) {
        throw new Error(
          `Nombre repetido: "${nombre}" se declara en ${vistos.get(nombre)} y en ${ruta}. ` +
          `Al quedar todo en el mismo ámbito, uno pisaría al otro. Renombrá uno de los dos.`
        );
      }
      vistos.set(nombre, ruta);
    }

    partes.push(`// ── ${ruta} ${'─'.repeat(Math.max(0, 60 - ruta.length))}\n${codigo.trim()}`);
  }

  const enCore = coreQueTocaElNavegador(fuentes);
  if (enCore.length > 0) throw new Error(enCore.join('\n'));

  const guion = [
    `'use strict';`,
    `globalThis.__MIGRANAS_VERSION__ = ${JSON.stringify(version)};`,
    ...partes,
  ].join('\n\n');

  const roto = buscarErrorDeSintaxis(guion);
  if (roto) throw new Error(roto);

  const html = plantilla
    .replaceAll('/*{{ICONO}}*/', () => icono)
    .replace('/*{{ESTILOS}}*/', () => estilos.trim())
    .replace('/*{{GUION}}*/', () => `(function () {\n${guion}\n})();`);

  const fuga = buscarFugas(html);
  if (fuga) throw new Error(fuga);

  return html;
}

/**
 * Prepara el trabajador de servicio con la versión adentro, o lanza un error si
 * no pasa su guardia. La versión va en el nombre de la caché: es lo que hace
 * que, al publicar una versión nueva, el navegador tire la copia vieja.
 */
export function armarServicio(servicio, version) {
  const fuga = buscarFugasDelServicio(servicio);
  if (fuga) throw new Error(fuga);
  const roto = buscarErrorDeSintaxis(servicio);
  if (roto) throw new Error(`El trabajador de servicio no se puede leer: ${roto}`);
  return servicio.replaceAll('{{VERSION}}', () => version);
}

/**
 * Escribe un archivo de una sola vez: primero a uno temporal, después lo
 * renombra. Renombrar es atómico, así que quien lo lea en ese momento ve el
 * archivo viejo entero o el nuevo entero, nunca uno a medio escribir. Importa
 * porque `node --test` corre los archivos de test en paralelo, y uno construye
 * mientras otro lee `dist/`.
 */
async function escribir(ruta, contenido) {
  const temporal = `${ruta}.${process.pid}.tmp`;
  await writeFile(temporal, contenido);
  await rename(temporal, ruta);
}

async function construir() {
  const leer = (ruta) => readFile(join(RAIZ, ruta), 'utf8');
  const fuentes = new Map();
  for (const ruta of MODULOS) fuentes.set(ruta, await leer(ruta));

  const version = (await leer('VERSION')).trim();
  const html = armar({
    version,
    plantilla: await leer('src/plantilla.html'),
    estilos: await leer('src/estilos.css'),
    fuentes,
    icono: iconoComoDataUri(),
  });
  const servicio = armarServicio(await leer('src/servicio.js'), version);

  await mkdir(join(RAIZ, 'dist'), { recursive: true });
  await escribir(join(RAIZ, 'dist/migranas.html'), html);

  // La misma app en public/, que es lo que Vercel publica. Es una copia escrita
  // por el build, nunca a mano: dos archivos editados por separado serían dos
  // apps distintas con el mismo nombre.
  await mkdir(join(RAIZ, 'public'), { recursive: true });
  await escribir(join(RAIZ, 'public/index.html'), html);
  await escribir(join(RAIZ, 'public/sw.js'), servicio);
  await escribir(join(RAIZ, 'public/manifest.webmanifest'),
    JSON.stringify(manifiesto(version), null, 2) + '\n');
  await escribir(join(RAIZ, 'public/icono.png'), pngDelIcono());

  const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`dist/migranas.html + public/ — v${version} — ${kb} kB — ${MODULOS.length} módulo(s)`);
}

// Solo se construye al correr el archivo, no al importarlo desde un test.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  construir().catch((error) => {
    console.error(`\nNo se pudo construir:\n  ${error.message}\n`);
    process.exit(1);
  });
}
