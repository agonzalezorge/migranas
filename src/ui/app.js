// La app: lo único que junta las piezas con el navegador. Lee lo guardado,
// dibuja la pantalla y pide las comodidades de la versión publicada.
//
// Todo lo que se puede probar sin navegador vive en otro lado —`core/`,
// `datos/` con su almacén de prueba, `ui/pantallas/` que devuelven texto—, y
// por eso este archivo es corto: lo que queda acá solo se puede ver en el
// recorrido por el navegador.

import { fechaLocalISO } from '../core/fechas.js';
import { prepararLaWeb } from '../datos/instalacion.js';
import { almacenDelNavegador, leerEstado, puedeGuardarAlgo } from '../datos/almacenamiento.js';
import { dibujarInicio } from './pantallas/inicio.js';

function arrancar() {
  const almacen = almacenDelNavegador();
  const lectura = leerEstado(almacen);

  document.getElementById('app').innerHTML = dibujarInicio({
    version: globalThis.__MIGRANAS_VERSION__,
    hoy: fechaLocalISO(new Date()),
    lectura,
    guarda: puedeGuardarAlgo(almacen),
  });

  // Primero la app, después las comodidades de la versión publicada. Ninguna
  // lanza errores, y desde el archivo bajado no hacen nada.
  prepararLaWeb(document, navigator, location.protocol);
}

arrancar();
