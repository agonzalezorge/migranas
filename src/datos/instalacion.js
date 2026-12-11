// Lo que la app le pide al navegador para portarse como una app. Traído de
// Viajecor.
//
// Tres pedidos, todos opcionales y todos pueden recibir un no:
//
//   1. **Que guarde una copia de la página** (el trabajador de servicio), para
//      que abra sin conexión.
//   2. **Que no borre los datos para hacer lugar** (`storage.persist()`).
//   3. **Que la trate como una app** (el manifiesto): ícono, nombre y color en
//      la pantalla de inicio, sin la barra del navegador.
//
// ── Por qué está acá y no en `ui/` ───────────────────────────────────────────
//
// Es acceso al navegador, como el almacenamiento: no dibuja nada. Y recibe el
// `navigator` y el documento en vez de tomarlos del ámbito, que es lo que
// permite probarlo con un doble en `node --test`.
//
// ── Ninguno puede romper la app ──────────────────────────────────────────────
//
// Un navegador viejo no tiene estas cosas, uno en ventana privada las niega, y
// `file://` no admite trabajadores de servicio. Las tres son respuestas
// legítimas, así que **nada de esto lanza errores**: devuelve qué pasó y la app
// sigue igual. Lo único que se pierde es abrir sin conexión.

/** Dónde vive el trabajador de servicio, servido desde la raíz del sitio. */
export const RUTA_DEL_SERVICIO = '/sw.js';

/** Dónde vive el manifiesto. */
export const RUTA_DEL_MANIFIESTO = '/manifest.webmanifest';

const esWeb = (protocolo) => protocolo === 'http:' || protocolo === 'https:';

/**
 * Registra el trabajador de servicio, si este navegador puede.
 *
 * **Solo con `http:` o `https:`.** Desde `file://` el navegador no los admite, y
 * ahí no hace falta: el archivo ya está en el disco.
 */
export function registrarServicio(navegador, protocolo) {
  if (!esWeb(protocolo)) return { pedido: false, motivo: 'archivo' };
  if (!navegador?.serviceWorker?.register) return { pedido: false, motivo: 'no lo tiene' };

  try {
    const promesa = navegador.serviceWorker.register(RUTA_DEL_SERVICIO);
    // Si falla, no hay nada que decirle al usuario: la app funciona igual,
    // solo que necesita red para abrir.
    promesa?.catch?.(() => {});
    return { pedido: true, motivo: null };
  } catch {
    return { pedido: false, motivo: 'falló' };
  }
}

/**
 * Le pide al navegador que no borre los datos para hacer lugar.
 *
 * Sin esto, un teléfono con poco espacio puede tirar lo guardado por este sitio
 * sin avisar. Chrome suele concederlo a los sitios agregados a la pantalla de
 * inicio.
 *
 * Devuelve `'sí'`, `'no'` o `'no se sabe'`. La pantalla de respaldo (T-005) lo
 * va a mostrar, para que el usuario sepa si el respaldo es su única red.
 */
export async function pedirPersistencia(navegador) {
  // Un navegador sin `storage` o sin `persist` hace lanzar un error adentro
  // del `try`, y eso ya es "no se sabe": no hace falta preguntarlo antes.
  const almacen = navegador?.storage;
  try {
    // Si ya está concedido, `persisted()` lo dice sin volver a pedir nada.
    if (almacen.persisted && await almacen.persisted()) return 'sí';
    return await almacen.persist() ? 'sí' : 'no';
  } catch {
    return 'no se sabe';
  }
}

/**
 * Cuelga el enlace al manifiesto, solo en la app publicada.
 *
 * **No está escrito en el HTML** a propósito: el archivo bajado es uno solo y no
 * tiene al lado ningún manifiesto. Pedirlo desde `file://` sería un error en la
 * consola. Así, el archivo bajado y el publicado son el MISMO archivo, byte a
 * byte, y lo que cambia es lo que la app hace al arrancar según dónde esté.
 */
export function enlazarManifiesto(documento, protocolo) {
  if (!esWeb(protocolo)) return false;
  if (documento.querySelector('link[rel="manifest"]')) return false;

  const enlace = documento.createElement('link');
  enlace.rel = 'manifest';
  enlace.href = RUTA_DEL_MANIFIESTO;
  documento.head.appendChild(enlace);
  return true;
}

/**
 * Las tres comodidades de la app publicada, en el orden en que se piden.
 *
 * Una sola función para que `app.js` haga una sola llamada, y para que lo que
 * se pide —y que no se olvide ninguno— se pueda probar con dobles en vez de
 * solo mirándolo en un teléfono. Devuelve la promesa de la persistencia, que
 * nunca se rechaza.
 */
export function prepararLaWeb(documento, navegador, protocolo) {
  registrarServicio(navegador, protocolo);
  enlazarManifiesto(documento, protocolo);
  return pedirPersistencia(navegador);
}

