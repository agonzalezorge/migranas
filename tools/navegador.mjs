// La guardia de `core/` — regla 2 de CLAUDE.md.
//
// `src/core/` es la lógica pura: modelo, cálculos, recodificación. Si un archivo
// de ahí toca el navegador, deja de poder probarse con `node --test` sin simular
// un navegador, y los cálculos son justamente lo que no puede mentir (RN-02).
// En el navegador nada falla, así que sin esta guardia el error se descubre
// recién cuando un test explota por "document is not defined" — o nunca, si ese
// código no tiene test.

/** Lo que solo existe en un navegador. */
export const COSAS_DEL_NAVEGADOR = [
  'document', 'window', 'localStorage', 'sessionStorage', 'navigator', 'indexedDB',
];

const PATRON = new RegExp(`\\b(${COSAS_DEL_NAVEGADOR.join('|')})\\b`);

/**
 * Quita los comentarios, para que explicar por qué algo NO usa `document` no
 * cuente como usarlo.
 *
 * Es deliberadamente simple: no entiende cadenas de texto. Eso hace que pueda
 * equivocarse para el lado **ruidoso** —una cadena con la palabra `window`
 * frena la construcción— y nunca para el lado callado: no puede borrar código.
 * El único riesgo de callar sería `//` dentro de una cadena, que corta la
 * línea; por eso `//` solo cuenta como comentario al principio de la línea o
 * después de un espacio, y una dirección dentro de una cadena ya la frena
 * antes la guardia de privacidad.
 */
export function sinComentarios(codigo) {
  return codigo
    .replace(/\/\*[\s\S]*?\*\//g, (bloque) => bloque.replace(/[^\n]/g, ' '))
    .replace(/(^|\s)\/\/.*$/gm, '$1');
}

/**
 * Revisa los módulos de `src/core/`. Recibe un mapa `ruta → código fuente` y
 * devuelve la lista de problemas, vacía si no hay ninguno.
 */
export function coreQueTocaElNavegador(fuentes) {
  const problemas = [];
  for (const [ruta, codigo] of fuentes) {
    if (!ruta.startsWith('src/core/')) continue;
    const lineas = sinComentarios(codigo).split('\n');
    lineas.forEach((linea, i) => {
      const encontrado = PATRON.exec(linea);
      if (encontrado) {
        problemas.push(
          `${ruta}:${i + 1} usa "${encontrado[1]}", que solo existe en el navegador. ` +
          `src/core/ tiene que poder correr en Node: movelo a src/datos/ o src/ui/.`
        );
      }
    });
  }
  return problemas;
}
