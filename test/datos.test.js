// La sección del respaldo, como texto. Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { dibujarDatos, momentoDeLaCopia, nombreDeLaCopia } from '../src/ui/pantallas/datos.js';

const HOY = '2026-12-11';
const base = { hoy: HOY, ultimoRespaldo: null, persistencia: null, carga: null, copias: [], editable: true };
const dibujar = (cambios = {}) => dibujarDatos({ ...base, ...cambios });
const previa = (cambios = {}) => ({
  diasEnArchivo: 3, diasAhora: 2, sePierden: [], cambian: [], tomas: 0, tratamientos: 0,
  exportado: '2026-12-08', versionApp: '9.9.9', incidencias: [], ...cambios,
});

test('dice siempre que el respaldo es la única copia', () => {
  for (const persistencia of [null, 'sí', 'no', 'no se sabe']) {
    assert.match(dibujar({ persistencia }), /El respaldo es la única copia fuera de este teléfono/);
  }
});

test('dice lo que contestó el navegador sobre conservar los datos', () => {
  assert.match(dibujar({ persistencia: 'sí' }), /aceptó no borrar estos datos/);
  assert.match(dibujar({ persistencia: 'no' }), /<strong>no<\/strong> prometió conservar/);
  assert.match(dibujar({ persistencia: 'no se sabe' }), /No se sabe si el navegador/);
  assert.match(dibujar(), /No se sabe si el navegador/);
});

test('dice cuándo fue el último respaldo, sin alarmas', () => {
  assert.match(dibujar(), /Todavía no bajaste ningún respaldo/);
  assert.match(dibujar({ ultimoRespaldo: HOY }), /Bajaste un respaldo hoy\./);
  assert.match(dibujar({ ultimoRespaldo: '2026-12-10' }), /lo bajaste ayer\./);
  assert.match(dibujar({ ultimoRespaldo: '2026-11-20' }), /hace 21 días \(vie 20\/11\)\./);
  // Un reloj atrasado no hace decir "hace -1 días".
  assert.match(dibujar({ ultimoRespaldo: '2026-12-12' }), /Bajaste un respaldo hoy\./);
});

test('bajar y cargar están; cargar se apaga si no se puede guardar', () => {
  assert.match(dibujar(), /data-accion="bajar-respaldo"/);
  assert.match(dibujar(), /accept=".json,application\/json" data-cambio="archivo" class="oculto">/);
  const apagado = dibujar({ editable: false });
  assert.match(apagado, /class="boton secundario apagado"/);
  assert.match(apagado, /data-cambio="archivo" class="oculto" disabled>/);
  assert.doesNotMatch(apagado, /data-accion="bajar-respaldo"[^>]*disabled/, 'bajar siempre se puede');
});

test('un archivo que no sirve muestra el motivo, escapado, y se puede cerrar', () => {
  const html = dibujar({ carga: { nombre: 'a<b>.csv', error: 'No es <JSON>' } });
  assert.match(html, /<strong>a&lt;b&gt;\.csv<\/strong>: No es &lt;JSON&gt;/);
  assert.match(html, /role="alert"/);
  assert.match(html, /data-accion="cancelar-carga">Cerrar/);
  assert.doesNotMatch(html, /confirmar-carga/);
});

test('la previa dice de cuándo es, qué trae, y que reemplaza todo', () => {
  const html = dibujar({ carga: { nombre: 'migranas-2026-12-08.json', previa: previa() } });
  assert.match(html, /Es un respaldo del martes 8 de diciembre de 2026, hecho con la versión 9\.9\.9\. Trae 3 días anotados\./);
  assert.match(html, /Ahora tenés 2 días anotados\. <strong>Cargarlo reemplaza todo lo que hay<\/strong>/);
  assert.match(html, /data-accion="confirmar-carga">Reemplazar con este respaldo/);
  assert.match(html, /queda apartado/);
  assert.doesNotMatch(html, /Se perder|cambiar/);
});

test('sin datos en el teléfono, la previa no habla de reemplazar', () => {
  const html = dibujar({ carga: { nombre: 'r.json', previa: previa({ diasAhora: 0, diasEnArchivo: 1, exportado: null, versionApp: null }) } });
  assert.match(html, /El archivo no dice de qué día es\. Trae 1 día anotado\./);
  assert.match(html, /no hay ningún día anotado: se carga lo del archivo/);
  assert.match(html, />Cargar este respaldo</);
  assert.doesNotMatch(html, /reemplaza|apartado/);
});

test('la previa lista todo lo que se perdería y lo que cambiaría, sin tope', () => {
  const muchas = Array.from({ length: 40 }, (_, i) => `2026-10-${String(i % 28 + 1).padStart(2, '0')}`);
  const html = dibujar({ carga: { nombre: 'r.json', previa: previa({ sePierden: muchas, cambian: ['2026-12-10'] }) } });
  assert.match(html, /<strong>Se perderían 40 días anotados<\/strong> que tenés ahora/);
  assert.equal(html.match(/\/10/g).length, 40);
  assert.match(html, /Un día cambiaría por lo que dice el archivo/);
  assert.match(html, /jue 10\/12/);
  const uno = dibujar({ carga: { nombre: 'r.json', previa: previa({ sePierden: ['2026-12-09'], cambian: ['2026-12-01', '2026-12-02'] }) } });
  assert.match(uno, /<strong>Se perdería un día anotado<\/strong>/);
  assert.match(uno, /2 días cambiarían/);
});

test('la previa nombra tomas y tratamientos, y las incidencias escapadas', () => {
  const html = dibujar({ carga: { nombre: 'r.json', previa: previa({ tomas: 1, tratamientos: 2, incidencias: ['<x>'] }) } });
  assert.match(html, /Trae 3 días anotados, 1 toma y 2 tratamientos\./);
  assert.match(html, /<li>&lt;x&gt;<\/li>/);
  assert.match(dibujar({ carga: { nombre: 'r', previa: previa({ tomas: 5 }) } }), /Trae 3 días anotados, 5 tomas\./);
  assert.match(dibujar({ carga: { nombre: 'r', previa: previa({ tratamientos: 1 }) } }), /, 1 tratamiento\./);
});

test('las copias apartadas se listan, de la más nueva a la más vieja', () => {
  const copias = ['migranas:rescate:2026-12-01T10:00:00.000Z', 'migranas:rescate:2026-12-10T10:00:00.000Z'];
  const html = dibujar({ copias });
  assert.match(html, /Copias apartadas \(2\)/);
  assert.ok(html.indexOf('2026-12-10T10') < html.indexOf('2026-12-01T10'));
  assert.match(html, /data-accion="bajar-copia" data-clave="migranas:rescate:2026-12-10T10:00:00.000Z"/);
  assert.doesNotMatch(dibujar(), /Copias apartadas/);
});

test('el momento de una copia se muestra en la hora del teléfono', () => {
  // Lo que se espera se calcula en la zona de quien corre los tests: la
  // clave está en UTC y lo que se muestra, en la hora local.
  const instante = new Date('2026-12-11T15:05:00.000Z');
  const esperado = `${instante.getDate()}/${instante.getMonth() + 1}/${instante.getFullYear()} ` +
    `${String(instante.getHours()).padStart(2, '0')}:05`;
  assert.equal(momentoDeLaCopia('migranas:rescate:2026-12-11T15:05:00.000Z'), esperado);
  assert.equal(momentoDeLaCopia('migranas:rescate:cualquiera'), 'cualquiera');
});

test('el nombre de una copia no tiene dos puntos, que algunos teléfonos rechazan', () => {
  assert.equal(nombreDeLaCopia('migranas:rescate:2026-12-11T15:05:00.000Z'), 'migranas-copia-2026-12-11T15-05-00-000Z.json');
});

test('un mensaje del respaldo se muestra en la sección', () => {
  assert.match(dibujar({ mensaje: { tipo: 'aviso', texto: 'Listo <ok>' } }), /role="status">Listo &lt;ok&gt;</);
  assert.match(dibujar({ mensaje: { tipo: 'error', texto: 'Mal' } }), /role="alert">Mal</);
});
