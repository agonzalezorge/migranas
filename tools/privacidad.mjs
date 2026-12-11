// La guardia de privacidad — RN-06, regla 1 de CLAUDE.md. Traída de Viajecor.
//
// Toda la app se apoya en una promesa: no le habla a nadie. Acá hay datos de
// salud. Una promesa que depende de que nadie se olvide nunca no es una
// promesa: esto la vuelve comprobable. Si en el archivo construido aparece
// cualquier forma de sacar un dato, **la construcción falla** y no se genera.
//
// Vive en su propio archivo porque el constructor y el test tienen que usar
// exactamente la misma lista.
//
// Diferencia con Viajecor: allá hay una lista de excepciones para los espacios
// de nombres del formato .xlsx, que hacen falta para ESCRIBIR planillas. Acá
// todavía no se escribe ninguna, y una excepción que no hace falta es una
// puerta abierta sin motivo. Si T-009 la necesita, entra con su decisión.

/**
 * Formas de que un dato salga del dispositivo. Cada una tiene un nombre en
 * castellano porque el mensaje de error lo lee una persona.
 */
export const FORMAS_DE_SALIR = [
  ['una dirección de internet', /\bhttps?:\/\//i],
  ['una dirección sin protocolo', /["'(=]\s*\/\/[a-z0-9-]+\.[a-z]/i],
  ['una petición fetch', /\bfetch\s*\(/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['un WebSocket', /\bWebSocket\b/],
  ['un EventSource', /\bEventSource\b/],
  ['sendBeacon', /\bsendBeacon\b/],
  ['una carga dinámica de módulo', /\bimport\s*\(/],
  ['un trabajador traído de afuera', /\bnew\s+(?:Shared)?Worker\s*\(/],
  ['un formulario que se envía a algún lado', /<form[^>]*\baction\s*=/i],
  ['un script traído de afuera', /<script[^>]*\bsrc\s*=/i],
  ['una hoja de estilos externa', /<link[^>]*\brel\s*=\s*["']?stylesheet/i],
  ['un @import de estilos', /@import\b/i],
  ['un url() de estilos que no es data:', /url\(\s*["']?(?!data:)/i],
  ['una imagen externa', /<img[^>]*\bsrc\s*=\s*["'](?!data:)/i],
  ['un marco que carga otra página', /<iframe\b/i],
  ['un ícono traído de afuera', /<link[^>]*\brel\s*=\s*["']?(?:apple-touch-)?icon[^>]*\bhref\s*=\s*["'](?!data:)/i],
];

/**
 * Busca formas de sacar datos en el archivo construido.
 *
 * Devuelve el motivo en castellano, o `null` si el archivo está limpio.
 */
export function buscarFugas(html) {
  for (const [descripcion, patron] of FORMAS_DE_SALIR) {
    const encontrado = html.match(patron);
    if (encontrado) {
      return `El archivo construido contiene ${descripcion} ("${encontrado[0]}"), que ` +
        `permitiría que un dato salga del dispositivo. La app no hace ninguna petición ` +
        `de red (RN-06).`;
    }
  }
  return null;
}
