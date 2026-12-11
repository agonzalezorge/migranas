import { test } from 'node:test';
import assert from 'node:assert/strict';

import { recodificar, esNivel, esEscalaVieja, INICIO_ESCALA_NUEVA } from '../src/core/escala.js';

test('la recodificación sigue la tabla del usuario (§7), valor por valor', () => {
  // La tabla escrita entera, no una fórmula: si alguien "simplifica" la
  // función, el test compara contra lo que decidió el usuario.
  const tabla = { 1: 1, 2: 2, 3: 2, 4: 3, 5: 3, 6: 4, 7: 4, 8: 5, 9: 5, 10: 5 };
  for (const [viejo, nuevo] of Object.entries(tabla)) {
    assert.equal(recodificar(Number(viejo)), nuevo, `${viejo} tendría que dar ${nuevo}`);
  }
});

test('el 1 viejo es dolor leve: nunca se convierte en 0 (D-003)', () => {
  assert.equal(recodificar(1), 1);
});

test('lo que no es un entero de 1 a 10 no se recodifica a ojo', () => {
  for (const raro of [0, 11, -1, 4.5, '4', null, undefined, NaN]) {
    assert.throws(() => recodificar(raro), /no es un nivel de la escala 1 a 10/, String(raro));
  }
});

test('la escala vieja se decide por fecha: hasta el 30 de noviembre', () => {
  assert.equal(INICIO_ESCALA_NUEVA, '2026-12-01');
  assert.equal(esEscalaVieja('2026-05-19'), true);
  assert.equal(esEscalaVieja('2026-11-30'), true);
  assert.equal(esEscalaVieja('2026-12-01'), false);
  assert.equal(esEscalaVieja('2027-01-01'), false);
});

test('un nivel válido es un entero de 0 a 5', () => {
  for (let n = 0; n <= 5; n += 1) assert.equal(esNivel(n), true);
  for (const raro of [-1, 6, 2.5, '2', null, undefined, false]) assert.equal(esNivel(raro), false, String(raro));
});
