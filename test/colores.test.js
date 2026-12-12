// La rampa del dolor (PRODUCTO §8, D-032). Lee los colores del CSS de verdad:
// si alguien cambia un paso, el test vuelve a medir solo.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/estilos.css', import.meta.url), 'utf8');
const variable = (nombre) => css.match(new RegExp(`--${nombre}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1];

/** Luminancia relativa y contraste, como los define WCAG 2. */
const luminancia = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contraste = (a, b) => {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
};

test('la medida de contraste da los valores conocidos', () => {
  assert.equal(contraste('#ffffff', '#000000').toFixed(1), '21.0');
  assert.equal(contraste('#777777', '#ffffff').toFixed(2), '4.48');
});

test('cada nivel tiene su color y su tinta, y el número se lee con 4,5:1 o más', () => {
  for (let nivel = 0; nivel <= 5; nivel += 1) {
    const fondo = variable(`nivel-${nivel}`);
    assert.ok(fondo, `falta --nivel-${nivel}`);
    const regla = css.match(new RegExp(`\\.nivel-${nivel} \\{ background: var\\(--nivel-${nivel}\\); color: var\\(--(tinta-clara|tinta-oscura)\\); \\}`));
    assert.ok(regla, `.nivel-${nivel} tiene que fijar su fondo y su tinta`);
    const tinta = variable(regla[1]);
    assert.ok(contraste(fondo, tinta) >= 4.5, `nivel ${nivel}: ${contraste(fondo, tinta).toFixed(2)}:1 sobre ${fondo}`);
  }
});

test('los seis colores son distintos entre sí', () => {
  const colores = [0, 1, 2, 3, 4, 5].map((n) => variable(`nivel-${n}`).toLowerCase());
  assert.equal(new Set(colores).size, 6);
});

// La escala de los consumos (T-032): azules, uno por paso.
test('cada paso de consumos tiene su azul y su tinta, y el número se lee con 4,5:1 o más', () => {
  for (let paso = 1; paso <= 4; paso += 1) {
    const fondo = variable(`consumos-${paso}`);
    assert.ok(fondo, `falta --consumos-${paso}`);
    const regla = css.match(new RegExp(`\\.consumos-${paso} \\{ background: var\\(--consumos-${paso}\\); color: var\\(--(tinta-clara|tinta-oscura)\\); \\}`));
    assert.ok(regla, `.consumos-${paso} tiene que fijar su fondo y su tinta`);
    const tinta = variable(regla[1]);
    assert.ok(contraste(fondo, tinta) >= 4.5, `consumos ${paso}: ${contraste(fondo, tinta).toFixed(2)}:1 sobre ${fondo}`);
  }
});

test('más consumos es más oscuro: cada paso es más oscuro que el anterior', () => {
  const luz = [1, 2, 3, 4].map((n) => luminancia(variable(`consumos-${n}`)));
  for (let i = 1; i < luz.length; i += 1) assert.ok(luz[i] < luz[i - 1], `el paso ${i + 1} no es más oscuro que el ${i}`);
});
