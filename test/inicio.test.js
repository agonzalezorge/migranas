import { test } from 'node:test';
import assert from 'node:assert/strict';

import { dibujarInicio } from '../src/ui/pantallas/inicio.js';
import { estadoVacio, anotarDia } from '../src/core/modelo.js';

const base = { version: '9.9.9', hoy: '2026-12-11', guarda: true };
const lecturaVacia = { estado: estadoVacio(), incidencias: [], puedeGuardar: true };

test('dice qué día es y la versión', () => {
  const html = dibujarInicio({ ...base, lectura: lecturaVacia });
  assert.match(html, /Hoy es viernes 11 de diciembre de 2026/);
  assert.match(html, /v9\.9\.9/);
  assert.match(html, /Todavía no hay ningún día anotado/);
  assert.doesNotMatch(html, /role="alert"/, 'sin problemas, no hay avisos');
});

test('cuenta los días anotados, en singular y en plural', () => {
  let estado = anotarDia(estadoVacio(), '2026-12-10', { nivel: 0 }).estado;
  assert.match(dibujarInicio({ ...base, lectura: { ...lecturaVacia, estado } }), /1 día anotado\./);
  estado = anotarDia(estado, '2026-12-11', { nivel: 2 }).estado;
  assert.match(dibujarInicio({ ...base, lectura: { ...lecturaVacia, estado } }), /2 días anotados\./);
});

test('si el navegador no guarda, lo dice primero', () => {
  const html = dibujarInicio({ ...base, guarda: false, lectura: lecturaVacia });
  assert.match(html, /no está guardando nada/);
  assert.ok(html.indexOf('no está guardando nada') < html.indexOf('Hoy es'), 'el aviso va antes que todo');
});

test('cada incidencia de la lectura se muestra, escapada', () => {
  const lectura = { ...lecturaVacia, incidencias: ['Uno <b>raro</b>', 'Dos'] };
  const html = dibujarInicio({ ...base, lectura });
  assert.match(html, /Al leer tus datos pasó algo/);
  assert.match(html, /<li>Uno &lt;b&gt;raro&lt;\/b&gt;<\/li><li>Dos<\/li>/);
  assert.doesNotMatch(html, /no va a guardar cambios/);
});

test('si la lectura no deja guardar, lo dice', () => {
  const lectura = { ...lecturaVacia, incidencias: ['Algo'], puedeGuardar: false };
  assert.match(dibujarInicio({ ...base, lectura }), /la app no va a guardar cambios/);
});
