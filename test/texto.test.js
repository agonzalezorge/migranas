import { test } from 'node:test';
import assert from 'node:assert/strict';

import { normalizar, mismoTexto } from '../src/core/texto.js';

test('sin tildes, en minúsculas y sin espacios de más (RN-03)', () => {
  assert.equal(normalizar('  Dormí   MAL  '), 'dormi mal');
  assert.equal(normalizar('ÁÉÍÓÚ áéíóú ü'), 'aeiou aeiou u');
  assert.equal(normalizar('a\t\nb'), 'a b');
});

test('la eñe se conserva: año no es ano', () => {
  assert.equal(normalizar('Año'), 'año');
  assert.equal(normalizar('MIGRAÑA'), 'migraña');
  assert.equal(mismoTexto('año', 'ano'), false);
});

test('dos formas del mismo texto son el mismo; dos textos distintos, no', () => {
  assert.equal(mismoTexto('Ibuprofeno', 'ibuprofeno '), true);
  assert.equal(mismoTexto('Café', 'cafe'), true);
  assert.equal(mismoTexto('Vino', 'Vinos'), false);
});

test('lo que no es texto no rompe nada', () => {
  assert.equal(normalizar(null), '');
  assert.equal(normalizar(undefined), '');
  assert.equal(normalizar(12), '12');
});
