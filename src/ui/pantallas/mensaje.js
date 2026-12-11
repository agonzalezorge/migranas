// Un mensaje de la app, en la tarjeta donde se tocó. Aparte porque lo usan
// varias pantallas, y el botón "Deshacer" tiene que verse igual en todas.

import { escapar } from '../../core/html.js';

/**
 * Un mensaje, con "Deshacer" si lo que dice es algo que se sacó (D-021). El
 * botón va pegado al aviso: se deshace lo que se está leyendo, no otra cosa.
 */
export function dibujarMensaje(mensaje) {
  if (!mensaje) return '';
  const rol = mensaje.tipo === 'error' ? 'alert' : 'status';
  if (!mensaje.deshacer) return `<p class="mensaje mensaje-${mensaje.tipo}" role="${rol}">${escapar(mensaje.texto)}</p>`;
  return `<div class="mensaje mensaje-${mensaje.tipo} con-deshacer" role="${rol}">
        <p>${escapar(mensaje.texto)}</p>
        <button type="button" class="secundario chico" data-accion="deshacer">Deshacer</button>
      </div>`;
}
