// Normalizar texto para comparar — RN-03, L-002.
//
// `Ibuprofeno` e `ibuprofeno ` se ven iguales en la pantalla y, sin esto, son
// dos medicamentos distintos para cualquier conteo. La regla: **se guarda como
// el usuario lo escribió, se compara normalizado**. Nunca se guarda la forma
// normalizada: "dormi mal" no es lo que nadie escribió.

/**
 * La forma de comparar un texto: sin tildes, en minúsculas, sin espacios al
 * principio ni al final, y con un solo espacio entre palabras.
 *
 * La eñe se conserva: "año" y "ano" no son la misma palabra, y `NFD` la
 * partiría en una n y una virgulilla que el paso de las tildes borraría.
 */
export function normalizar(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .replace(/ñ/g, '\u0000')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\u0000/g, 'ñ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** ¿Dos textos son el mismo para agrupar? */
export function mismoTexto(a, b) {
  return normalizar(a) === normalizar(b);
}
