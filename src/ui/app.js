// La app. Por ahora, el esqueleto (T-001): demuestra que el archivo abre, que
// el guión corre y que la lógica de `core/` llega a la pantalla.

import { fechaLocalISO, formatearFechaLarga } from '../core/fechas.js';
import { escapar } from '../core/html.js';
import { prepararLaWeb } from '../datos/instalacion.js';

function pantallaInicial(version, hoy) {
  return `
    <header class="encabezado">
      <h1>Migrañas</h1>
      <span class="version">v${escapar(version)}</span>
    </header>
    <section class="tarjeta">
      <h2>Hoy es ${escapar(formatearFechaLarga(hoy))}</h2>
      <p class="suave">Esta versión es el esqueleto: abre sin conexión y no guarda
      nada todavía. Anotar el dolor del día llega en las próximas versiones.</p>
    </section>`;
}

function arrancar() {
  const raiz = document.getElementById('app');
  raiz.innerHTML = pantallaInicial(globalThis.__MIGRANAS_VERSION__, fechaLocalISO(new Date()));

  // Primero la app, después las comodidades de la versión publicada. Ninguna
  // lanza errores, y desde el archivo bajado no hacen nada.
  prepararLaWeb(document, navigator, location.protocol);
}

arrancar();
