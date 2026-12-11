// El ícono de la app, dibujado acá. Traído de Viajecor, con otro dibujo.
//
// ── Por qué se dibuja en vez de guardarse ────────────────────────────────────
//
// La app no pide nada a internet (RN-06), así que el ícono no puede ser un
// archivo que se busca: va adentro del HTML, como `data:`. Un bloque de base64
// pegado a mano en la plantilla sería algo que nadie puede volver a tocar; esto
// es un programa que se lee, y cambiar el color o el trazo es cambiar dos
// números y reconstruir.
//
// ── Por qué hace falta ───────────────────────────────────────────────────────
//
//  1. Sin ícono, el navegador pide `/favicon.ico` al servidor en cada visita.
//  2. "Agregar a la pantalla de inicio" usa este ícono; sin él, el teléfono pone
//     una captura de la pantalla.
//
// El PNG se arma a mano —cabecera, píxeles, CRC— porque el proyecto no tiene
// dependencias y un PNG sin filtros es un formato corto de escribir.
//
// El dibujo es una "M" blanca sobre el azul del paso 3 de la rampa del dolor
// (PRODUCTO §8), el mismo `--acento` de los estilos. Blanco sobre ese azul pasa
// 4,5:1, que es lo que ya se midió para el número de las celdas.

import { deflateSync } from 'node:zlib';

const LADO = 180;                       // lo que pide iOS para el ícono grande
const FONDO = [0x23, 0x70, 0xcd];       // --acento: #2370cd, el paso 3 de la rampa
const TINTA = [0xff, 0xff, 0xff];       // blanco
const GROSOR = 16;

function crc32(datos) {
  let c = 0xffffffff;
  for (const byte of datos) {
    c ^= byte;
    for (let i = 0; i < 8; i += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function trozo(tipo, datos) {
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const suma = Buffer.alloc(4);
  suma.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, suma]);
}

/** Los píxeles: el fondo azul y una "M" de cuatro trazos. */
function dibujar() {
  const px = Array.from({ length: LADO }, () => Array.from({ length: LADO }, () => FONDO));

  const trazo = (x0, y0, x1, y1) => {
    const pasos = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 3;
    for (let i = 0; i <= pasos; i += 1) {
      const t = i / pasos;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      for (let dy = -GROSOR; dy <= GROSOR; dy += 1) {
        for (let dx = -GROSOR; dx <= GROSOR; dx += 1) {
          // Redondo, no cuadrado: el trazo termina en punta y no en escalón.
          if (dx * dx + dy * dy > (GROSOR / 2) ** 2) continue;
          const x = Math.round(cx + dx);
          const y = Math.round(cy + dy);
          if (x >= 0 && x < LADO && y >= 0 && y < LADO) px[y][x] = TINTA;
        }
      }
    }
  };

  trazo(46, 132, 46, 50);
  trazo(46, 50, 90, 106);
  trazo(90, 106, 134, 50);
  trazo(134, 50, 134, 132);
  return px;
}

/** El ícono como PNG, para el archivo que pide el manifiesto. */
export function pngDelIcono() {
  const px = dibujar();

  // Cada fila lleva adelante su byte de filtro; el 0 es "sin filtro".
  const crudo = Buffer.concat(px.map((fila) =>
    Buffer.concat([Buffer.from([0]), Buffer.from(fila.flat())])));

  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(LADO, 0);
  cabecera.writeUInt32BE(LADO, 4);
  cabecera[8] = 8;   // ocho bits por canal
  cabecera[9] = 2;   // color verdadero, sin canal alfa

  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo('IHDR', cabecera),
    trozo('IDAT', deflateSync(crudo, { level: 9 })),
    trozo('IEND', Buffer.alloc(0)),
  ]);

  return png;
}

/** El mismo ícono como `data:` URI, para meterlo dentro del HTML. */
export function iconoComoDataUri() {
  return `data:image/png;base64,${pngDelIcono().toString('base64')}`;
}
