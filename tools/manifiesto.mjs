// El manifiesto de la app publicada. Traído de Viajecor.
//
// Es lo que hace que, al agregarla a la pantalla de inicio de un Android, el
// ícono tenga el nombre y el color de la app, y que se abra **sin la barra del
// navegador**, como cualquier otra app del teléfono.
//
// Tiene además un efecto que no se ve: Chrome concede el almacenamiento
// permanente —el que evita que borre los datos para hacer lugar— sobre todo a
// los sitios que el usuario agregó a su pantalla de inicio.
//
// Se genera en vez de guardarse escrito porque lleva adentro la versión.

/** El azul de `--acento`, el mismo del ícono. */
export const COLOR = '#2370cd';

export function manifiesto(version) {
  return {
    name: 'Migrañas',
    short_name: 'Migrañas',
    description: 'Registro diario de dolor de cabeza, en tu dispositivo y sin conexión.',
    version,
    start_url: '/',
    scope: '/',
    // `standalone`: sin barra de direcciones; le dejaría menos lugar a la rejilla.
    display: 'standalone',
    orientation: 'portrait',
    background_color: COLOR,
    theme_color: COLOR,
    lang: 'es',
    icons: [
      {
        src: '/icono.png',
        sizes: '180x180',
        type: 'image/png',
        // Android recorta el ícono con la forma del teléfono; con fondo liso y
        // la "M" centrada, recortarlo no le come nada.
        purpose: 'any maskable',
      },
    ],
  };
}
