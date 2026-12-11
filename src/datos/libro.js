// Leer las hojas de un `.xlsx` — T-009, CU-12. Traído de Viajecor.
//
// Devuelve las celdas de cada hoja, con su fila, su columna y su valor ya
// interpretado. No sabe nada de dolores ni de tomas: eso lo decide
// `core/importar.js`. Acá termina el formato y empieza el significado.
//
// ── Las tres cosas que un .xlsx esconde ─────────────────────────────────────
//
//   1. **El texto no está en la hoja.** Excel guarda cada texto una sola vez en
//      `xl/sharedStrings.xml` y en la celda pone un número que es su posición en
//      esa lista. Una celda con `t="s"` y `<v>4</v>` no dice «4»: dice «el
//      cuarto texto». Sin resolver eso, el día de la semana de cada fila se
//      leería como un número.
//   2. **Las pestañas no están en orden de archivo.** El nombre que se ve
//      ("Junio") está en `workbook.xml`, y el archivo con las celdas se busca
//      cruzando con `workbook.xml.rels`. Que `sheet2.xml` sea la segunda
//      pestaña es una casualidad que ningún programa promete.
//   3. **Las celdas vacías no existen.** Si la fila 7 no tiene nada en la
//      columna E, no hay ninguna celda E7: hay un hueco. Por eso cada celda se
//      guarda con su letra de columna, y no por su posición en la fila.
//
// Lo que se sacó de la versión de Viajecor: las fechas como número de serie.
// Este Excel no tiene ninguna celda de fecha (la fecha se arma con la hoja y el
// número de día, PRODUCTO §10), y código que nadie usa es código que nadie
// prueba.

import { leerZip } from './zip.js';
import { recorrerXml } from './xml.js';

/**
 * Abre un libro y devuelve todas sus hojas, en el orden de las pestañas:
 * `{ hojas: [{ nombre, filas }] }`, o `{ error }` con un motivo en castellano.
 *
 * `filas` es un `Map` de número de fila a `Map` de letra de columna a valor
 * (número, texto o booleano).
 *
 * **Nunca tira**: quien la llama es alguien que eligió un archivo en su
 * teléfono, y pudo haber elegido cualquier cosa.
 */
export async function leerLibro(bytes) {
  const zip = await leerZip(bytes);
  if (zip.error) return { error: zip.error };

  const hojas = hojasDelLibro(zip.entradas).filter((h) => zip.entradas.has(h.ruta));
  if (hojas.length === 0) {
    return {
      error: 'Este archivo no tiene ninguna hoja de cálculo adentro. ' +
        '¿Puede ser que sea un documento de otro programa, o un .xlsx dañado?',
    };
  }

  const textos = leerTextosCompartidos(zip.entradas.get('xl/sharedStrings.xml'));
  return {
    hojas: hojas.map((h) => ({ nombre: h.nombre, filas: leerCeldas(zip.entradas.get(h.ruta), textos) })),
  };
}

/**
 * Las hojas del libro, con su nombre y dónde está cada una. Ver el punto 2 de
 * arriba: son dos archivos y hay que cruzarlos. `workbook.xml` dice
 * nombre → `r:id`, y `workbook.xml.rels` dice `r:id` → archivo.
 */
export function hojasDelLibro(entradas) {
  const libro = entradas.get('xl/workbook.xml');
  const relaciones = entradas.get('xl/_rels/workbook.xml.rels');
  if (!libro || !relaciones) return [];

  const porId = new Map();
  recorrerXml(relaciones, {
    alAbrir(nombre, atributos) {
      if (nombre !== 'Relationship') return;
      const destino = String(atributos.Target ?? '');
      // El destino puede venir relativo (`worksheets/sheet1.xml`) o absoluto
      // (`/xl/worksheets/sheet1.xml`): las dos formas son válidas y las
      // escriben programas distintos.
      const ruta = destino.startsWith('/') ? destino.slice(1) : `xl/${destino.replace(/^\.?\//, '')}`;
      porId.set(atributos.Id, ruta);
    },
  });

  const hojas = [];
  recorrerXml(libro, {
    alAbrir(nombre, atributos) {
      if (nombre !== 'sheet') return;
      const ruta = porId.get(atributos['r:id']);
      if (ruta) hojas.push({ nombre: String(atributos.name ?? ''), ruta });
    },
  });
  return hojas;
}

/** La lista de textos compartidos, en orden. Ver el punto 1 de arriba. */
export function leerTextosCompartidos(xml) {
  const textos = [];
  if (!xml) return textos;

  let enFonetica = false;
  let juntando = '';

  recorrerXml(xml, {
    alAbrir(nombre) {
      if (nombre === 'si') juntando = '';
      if (nombre === 'rPh') enFonetica = true;
    },
    alTexto(texto) {
      // Se acumula: un mismo texto puede venir partido en varios `<t>` cuando
      // tiene partes con formatos distintos —una palabra en negrita—, y quedarse
      // con el último trozo perdería el resto. Menos la guía fonética
      // (`<rPh>`), que trae su propio `<t>` y no es el texto de la celda.
      if (!enFonetica) juntando += texto;
    },
    alCerrar(nombre) {
      if (nombre === 'rPh') enFonetica = false;
      if (nombre === 'si') textos.push(juntando);
    },
  });

  return textos;
}

/** La letra de columna de una referencia: `AN17` → `AN`. */
export function columnaDe(referencia) {
  return /^([A-Z]+)/.exec(referencia)?.[1] ?? '';
}

/** El número de fila de una referencia: `AN17` → `17`. */
export function filaDe(referencia) {
  return Number(/(\d+)$/.exec(referencia)?.[1] ?? 0);
}

/** Recorre las celdas de la hoja y las agrupa por fila. */
function leerCeldas(xml, textos) {
  const filas = new Map();

  let referencia = '';
  let tipo = '';
  let juntando = '';
  let dentroDeValor = false;

  recorrerXml(xml, {
    alAbrir(nombre, at) {
      if (nombre === 'c') {
        referencia = at.r ?? '';
        tipo = at.t ?? 'n';
        juntando = '';
        return;
      }
      // Solo `<v>` (el valor) y `<t>` (el texto de una celda `inlineStr`). La
      // fórmula, `<f>`, también trae texto, y no es el valor: `SUM(E2:E15)` no
      // es un consumo.
      if (nombre === 'v' || nombre === 't') dentroDeValor = true;
    },
    alTexto(texto) {
      if (dentroDeValor) juntando += texto;
    },
    alCerrar(nombre) {
      if (nombre === 'v' || nombre === 't') { dentroDeValor = false; return; }
      // Una celda sin valor (`<c r="E3" s="2"/>`) existe para llevar un borde o
      // un color, no un dato: es un hueco, como si no estuviera.
      if (nombre !== 'c' || referencia === '' || juntando === '') return;

      const valor = interpretar(juntando, tipo, textos);
      if (valor === null) return;

      const fila = filaDe(referencia);
      if (!filas.has(fila)) filas.set(fila, new Map());
      filas.get(fila).set(columnaDe(referencia), valor);
    },
  });

  return filas;
}

/**
 * Qué es lo que hay adentro de una celda.
 *
 * `t="s"` es un índice a la lista de textos compartidos; `t="inlineStr"` y
 * `t="str"` son texto tal cual; `t="b"` es un booleano escrito como 0 o 1; sin
 * `t`, es un número.
 */
function interpretar(crudo, tipo, textos) {
  if (tipo === 's') return textos[Number(crudo)] ?? '';
  // El texto queda texto aunque parezca un número: un `' '` escrito en la
  // celda del dolor, leído como número, sería un 0, y un blanco no es un día
  // sin dolor (RN-02). Por lo mismo, un VERDADERO no es un 1.
  if (tipo === 'inlineStr' || tipo === 'str') return crudo;
  if (tipo === 'b') return crudo === '1';
  // `t="e"` es un error de fórmula (#¡DIV/0!). No es un dato: la celda queda
  // como si estuviera vacía, que es lo que efectivamente es.
  if (tipo === 'e') return null;

  const numero = Number(crudo);
  return Number.isFinite(numero) ? numero : crudo;
}
