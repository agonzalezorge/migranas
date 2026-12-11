// El lector de `.xlsx`: ZIP, XML y hojas. Con libros inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { leerLibro, columnaDe, filaDe, leerTextosCompartidos } from '../src/datos/libro.js';
import { leerZip } from '../src/datos/zip.js';
import { recorrerXml, desescapar } from '../src/datos/xml.js';
import { crearXlsx, crearZip } from './ayuda-xlsx.js';

const hojas = [
  { nombre: 'Junio', filas: [['Mes', 'Día'], ['Junio', 'Lunes', 1, 7, undefined, 2]] },
  { nombre: 'Julio', filas: [['Mes'], ['Julio', 'Miércoles', 1, 3]] },
];

test('lee todas las hojas, en el orden de las pestañas, con sus celdas', async () => {
  for (const comprimir of [true, false]) {
    const libro = await leerLibro(crearXlsx(hojas, { comprimir }));
    assert.deepEqual(libro.hojas.map((h) => h.nombre), ['Junio', 'Julio'], `comprimir: ${comprimir}`);
    const fila = libro.hojas[0].filas.get(2);
    assert.deepEqual([...fila.entries()], [['A', 'Junio'], ['B', 'Lunes'], ['C', 1], ['D', 7], ['F', 2]]);
  }
});

test('una celda vacía es un hueco, no un cero ni un texto vacío', async () => {
  const libro = await leerLibro(crearXlsx(hojas));
  assert.equal(libro.hojas[0].filas.get(2).has('E'), false);
});

test('la pestaña manda, no el número del archivo', async () => {
  const libro = await leerLibro(crearXlsx(hojas, { alReves: true }));
  assert.deepEqual(libro.hojas.map((h) => h.nombre), ['Junio', 'Julio']);
  assert.equal(libro.hojas[0].filas.get(2).get('A'), 'Junio');
});

test('los textos en la celda se leen igual que los compartidos', async () => {
  const libro = await leerLibro(crearXlsx(hojas, { textoEnLinea: true }));
  assert.equal(libro.hojas[1].filas.get(2).get('B'), 'Miércoles');
});

test('de una fórmula se toma el valor calculado, no la fórmula', async () => {
  const libro = await leerLibro(crearXlsx([{ nombre: 'X', filas: [[{ formula: 'SUM(E2:E15)', valor: 4 }]] }]));
  assert.equal(libro.hojas[0].filas.get(1).get('A'), 4);
});

test('un error de fórmula es un hueco', async () => {
  const libro = await leerLibro(crearXlsx([{ nombre: 'X', filas: [[1, { formula: 'AVERAGE(D2:D3)', valor: null }]] }]));
  assert.deepEqual([...libro.hojas[0].filas.get(1).keys()], ['A']);
});

test('lee un ZIP con algo pegado adelante', async () => {
  const libro = await leerLibro(crearXlsx(hojas, { adelante: new Uint8Array(100).fill(7) }));
  assert.equal(libro.hojas.length, 2);
});

test('un archivo que no es un .xlsx dice por qué, sin tirar', async () => {
  assert.match((await leerLibro(new Uint8Array(10))).error, /vacío o es demasiado chico/);
  assert.match((await leerLibro(new TextEncoder().encode('Mes;Día;Dolor\n'.repeat(10)))).error, /no es un \.xlsx/);
  assert.match((await leerLibro('no son bytes')).error, /vacío o es demasiado chico/);
  const sinHojas = crearZip([{ nombre: 'word/document.xml', contenido: '<w/>' }]);
  assert.match((await leerLibro(sinHojas)).error, /ninguna hoja de cálculo/);
});

test('un ZIP con el índice roto o un método desconocido dice por qué', async () => {
  const bueno = crearXlsx(hojas, { comprimir: false });
  const cierre = bueno.length - 22;

  // El cierre dice que hay más entradas de las que tiene el índice.
  const demasiadas = bueno.slice();
  new DataView(demasiadas.buffer).setUint16(cierre + 10, 99, true);
  assert.match((await leerZip(demasiadas)).error, /su índice interno no cierra/);

  // Una entrada del índice apunta a un encabezado que no está en el archivo.
  // Lo que se prueba es que dice por qué, en vez de tirar.
  const inicioCentral = new DataView(bueno.buffer).getUint32(cierre + 16, true);
  for (const donde of [bueno.length + 1000, bueno.length - 10]) {
    const afuera = bueno.slice();
    new DataView(afuera.buffer).setUint32(inicioCentral + 42, donde, true);
    assert.match((await leerZip(afuera)).error, /apunta afuera del archivo/);
  }

  // Un archivo cortado: los datos de la primera entrada terminan después del final.
  const largo = bueno.slice();
  new DataView(largo.buffer).setUint32(inicioCentral + 20, bueno.length, true);
  assert.match((await leerZip(largo)).error, /termina después del final del archivo/);

  const raro = crearZip([{ nombre: 'a.xml', contenido: '<a/>' }], false, 12);
  assert.match((await leerZip(raro)).error, /de una forma que no se conoce \(método 12\)/);

  const malComprimido = crearZip([{ nombre: 'a.xml', contenido: new Uint8Array([1, 2, 3, 4, 5]) }], false, 8);
  assert.match((await leerZip(malComprimido)).error, /No se pudo leer "a\.xml"/);
});

test('un texto partido en tramos con formato se junta, sin la guía fonética', () => {
  const xml = '<sst><si><r><t>Mié</t></r><r><t xml:space="preserve">rcoles</t></r><rPh><t>X</t></rPh></si><si><t>A &amp; B</t></si></sst>';
  assert.deepEqual(leerTextosCompartidos(xml), ['Miércoles', 'A & B']);
  assert.deepEqual(leerTextosCompartidos(undefined), []);
});

test('columna y fila de una referencia', () => {
  assert.equal(columnaDe('AN17'), 'AN');
  assert.equal(filaDe('AN17'), 17);
  assert.equal(columnaDe('17'), '');
  assert.equal(filaDe('A'), 0);
});

test('el XML: entidades, atributos con > adentro, comentarios y CDATA', () => {
  assert.equal(desescapar('a &lt; b &#233; &#xE9; &quot;&apos;&gt;'), 'a < b é é "\'>');
  assert.equal(desescapar('sin entidades'), 'sin entidades');
  const vistos = [];
  recorrerXml('<?xml?><!-- <c r="Z9"> --><c r="A1" t="x>y"><v>1</v></c><![CDATA[<crudo>]]><x/>', {
    alAbrir: (n, a, vacia) => vistos.push(['abre', n, a, vacia]),
    alCerrar: (n) => vistos.push(['cierra', n]),
    alTexto: (t) => vistos.push(['texto', t]),
  });
  assert.deepEqual(vistos, [
    ['abre', 'c', { r: 'A1', t: 'x>y' }, false], ['abre', 'v', {}, false], ['texto', '1'], ['cierra', 'v'], ['cierra', 'c'],
    ['texto', '<crudo>'], ['abre', 'x', {}, true], ['cierra', 'x'],
  ]);
});

// ── Libros armados a mano, para lo que el ayudante no escribe ──

const WORKBOOK = (hojas) => `<workbook><sheets>${hojas.map(([n, id]) => `<sheet name="${n}" r:id="${id}"/>`).join('')}</sheets></workbook>`;
const RELS = (rels) => `<Relationships>${rels.map(([id, t]) => `<Relationship Id="${id}" Target="${t}"/>`).join('')}</Relationships>`;
const libroCrudo = (entradas) => crearZip(Object.entries(entradas).map(([nombre, contenido]) => ({ nombre, contenido })));

test('una hoja que el libro nombra pero no está en el archivo se saltea', async () => {
  const libro = await leerLibro(libroCrudo({
    'xl/workbook.xml': WORKBOOK([['Junio', 'r1'], ['Perdida', 'r2']]),
    'xl/_rels/workbook.xml.rels': RELS([['r1', '/xl/worksheets/a.xml'], ['r2', 'worksheets/no-esta.xml']]),
    'xl/worksheets/a.xml': '<worksheet><sheetData><row r="1"><c r="A1"><v>5</v></c></row></sheetData></worksheet>',
  }));
  assert.deepEqual(libro.hojas.map((h) => h.nombre), ['Junio'], 'y la ruta absoluta se entiende');
  assert.equal(libro.hojas[0].filas.get(1).get('A'), 5);
});

test('un libro sin el archivo de relaciones no tiene hojas que leer, y lo dice', async () => {
  const libro = await leerLibro(libroCrudo({
    'xl/workbook.xml': WORKBOOK([['Junio', 'r1']]),
    'xl/worksheets/sheet1.xml': '<worksheet/>',
  }));
  assert.match(libro.error, /ninguna hoja de cálculo/);
});

test('cada tipo de celda: el texto queda texto, un VERDADERO no es un 1, y una celda sin lugar se ignora', async () => {
  const celdas = [
    '<c r="A1" t="inlineStr"><is><t> </t></is></c>',
    '<c r="B1" t="str"><v>7</v></c>',
    '<c r="C1" t="b"><v>1</v></c>',
    '<c r="D1"><v>abc</v></c>',
    '<c t="n"><v>9</v></c>',
    '<c r="E1"><v>3.5</v></c>',
  ].join('');
  const libro = await leerLibro(libroCrudo({
    'xl/workbook.xml': WORKBOOK([['X', 'r1']]),
    'xl/_rels/workbook.xml.rels': RELS([['r1', 'worksheets/s.xml']]),
    'xl/worksheets/s.xml': `<worksheet><sheetData><row r="1">${celdas}</row></sheetData></worksheet>`,
  }));
  const filas = libro.hojas[0].filas;
  assert.deepEqual([...filas.get(1).entries()], [['A', ' '], ['B', '7'], ['C', true], ['D', 'abc'], ['E', 3.5]]);
  assert.deepEqual([...filas.keys()], [1], 'la celda sin referencia no se inventa un lugar');
});

test('un índice que apunta antes del principio del archivo dice por qué, sin tirar', async () => {
  const bueno = crearXlsx(hojas, { comprimir: false });
  const cierre = bueno.length - 22;
  const vista = new DataView(bueno.buffer);
  const malo = bueno.slice();
  new DataView(malo.buffer).setUint32(cierre + 16, vista.getUint32(cierre + 16, true) + 5, true);
  assert.match((await leerZip(malo)).error, /apunta afuera del archivo/);
});
