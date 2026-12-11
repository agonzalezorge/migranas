// La guardia de sintaxis — traída de Viajecor.
//
// Un error de sintaxis en cualquier módulo de `src/` genera un
// `dist/migranas.html` perfecto a la vista: la construcción sale con éxito, el
// archivo pesa lo esperado, y la app **abre en blanco** en el celular. El
// navegador no ejecuta nada de un guión que no puede leer, y no lo dice en
// ningún lado que el usuario mire.
//
// Vive en su propio archivo para que el constructor y el test usen
// **exactamente la misma función**: dos copias de una regla terminan diciendo
// cosas distintas.

/**
 * Comprueba que un texto sea JavaScript legible. Devuelve el mensaje del error
 * si no lo es, o `null` si está bien.
 *
 * `new Function` **compila y no ejecuta**: no hay ningún efecto, solo la
 * comprobación. No prueba que el código haga lo correcto —para eso están los
 * tests y el recorrido por el navegador— pero sí que no esté roto de la forma
 * más tonta y más cara.
 */
export function buscarErrorDeSintaxis(guion) {
  try {
    // eslint-disable-next-line no-new-func
    new Function(guion);
    return null;
  } catch (error) {
    return `El guión no se puede leer: ${error.message}\n  Hay un error de sintaxis en algún módulo de src/.`;
  }
}
