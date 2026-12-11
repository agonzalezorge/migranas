// Escapar texto antes de meterlo en una pantalla.
//
// Las pantallas se arman como texto HTML. Un comentario del día que diga
// `<b>` o `"` se mostraría roto —o peor, se ejecutaría— si entrara tal cual.
// Vive en core/ y no en ui/ porque no toca el navegador y así se puede testear.

/** Escapa texto para meterlo en HTML, dentro de una etiqueta o de un atributo. */
export function escapar(texto) {
  return String(texto)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
