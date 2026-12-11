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
//
// Esta guardia mira el código. En la app publicada hay una segunda defensa, del
// otro lado: la política de seguridad de `vercel.json`, que el navegador hace
// cumplir aunque el código pidiera salir (D-013).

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
  // `url(` suelto, no pegado a otra palabra: `URL.createObjectURL(` arma un
  // archivo en la memoria del teléfono (el respaldo) y no sale a ningún lado.
  ['un url() de estilos que no es data:', /(?<![\w$.])url\(\s*["']?(?!data:)/i],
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

// ── El trabajador de servicio: otras reglas, por una buena razón ─────────────
//
// `src/servicio.js` **tiene que** pedir esta misma página para guardarla: es su
// trabajo. Pasarlo por la guardia de arriba lo frenaría por hacer aquello para
// lo que existe. Lo que sí se vigila es que **no hable con nadie más**. Es una
// lista propia y corta en vez de una excepción metida en la otra: dos reglas
// escritas aparte se pueden leer; una regla con un agujero adentro, no.

export const FORMAS_DE_SALIR_DEL_SERVICIO = [
  ['una dirección de internet', /\bhttps?:\/\//i],
  ['una dirección sin protocolo', /["'(=]\s*\/\/[a-z0-9-]+\.[a-z]/i],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['un WebSocket', /\bWebSocket\b/],
  ['un EventSource', /\bEventSource\b/],
  ['sendBeacon', /\bsendBeacon\b/],
  ['un script traído de afuera', /\bimportScripts\s*\(/],
  ['una carga dinámica de módulo', /\bimport\s*\(/],
];

/** Busca formas de sacar datos en el trabajador de servicio. */
export function buscarFugasDelServicio(codigo) {
  for (const [nombre, patron] of FORMAS_DE_SALIR_DEL_SERVICIO) {
    const encontrado = codigo.match(patron);
    if (encontrado) {
      return `El trabajador de servicio tiene ${nombre}: "${encontrado[0]}". ` +
        `Solo puede pedir esta misma página; hablar con cualquier otro lado ` +
        `rompería lo único que esta app promete (RN-06).`;
    }
  }
  return null;
}
