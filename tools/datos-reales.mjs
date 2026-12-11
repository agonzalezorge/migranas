// La guardia de los datos reales — RN-09, regla 7 de CLAUDE.md.
//
// El repositorio es público y los datos son de salud. `.gitignore` deja afuera
// las planillas y los respaldos, pero un `git add -f`, un archivo renombrado o
// una carpeta nueva lo saltean sin aviso. Esta comprobación mira la lista de
// archivos que git va a subir y frena si alguno tiene forma de dato real.
//
// No puede saber si un número dentro de un documento es tuyo: eso sigue siendo
// la regla 7. Lo que sí puede es impedir que un archivo entero de datos se
// cuele, que es el error más fácil de cometer y el más caro.

/** Formas de archivo que, en este proyecto, solo pueden ser datos del usuario. */
export const FORMAS_DE_DATO = [
  ['una planilla de Excel', /\.xls[xmb]?$/i],
  ['una planilla de LibreOffice', /\.ods$/i],
  ['un CSV', /\.csv$/i],
  ['un respaldo de la app', /(^|\/)(respaldo|migranas)[^/]*\.json$/i],
];

/**
 * Recibe la lista de rutas que git sigue o seguiría, y devuelve un problema por
 * cada una que tiene forma de dato real.
 */
export function archivosConDatosReales(rutas) {
  const problemas = [];
  for (const ruta of rutas) {
    const forma = FORMAS_DE_DATO.find(([, patron]) => patron.test(ruta));
    if (forma) {
      problemas.push(`${ruta} parece ${forma[0]}. El repositorio es público: los datos ` +
        `del usuario no entran en él (RN-09). Sacalo con "git rm --cached".`);
    }
  }
  return problemas;
}
