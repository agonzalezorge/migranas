import { test } from 'node:test';
import assert from 'node:assert/strict';

import { escapar } from '../src/core/html.js';

test('cada carácter con significado en HTML se escapa', () => {
  assert.equal(escapar(`<b class="x" title='y'>A & B</b>`),
    '&lt;b class=&quot;x&quot; title=&#39;y&#39;&gt;A &amp; B&lt;/b&gt;');
});

test('el & se escapa primero, para no escapar dos veces', () => {
  // Si `&` se escapara al final, `<` pasaría a `&lt;` y después a `&amp;lt;`.
  assert.equal(escapar('<'), '&lt;');
  assert.equal(escapar('&lt;'), '&amp;lt;');
});

test('el texto común queda igual, con tildes y eñes', () => {
  assert.equal(escapar('Dormí mal, migraña'), 'Dormí mal, migraña');
});

test('lo que no es texto se convierte antes de escapar', () => {
  assert.equal(escapar(3), '3');
  assert.equal(escapar(null), 'null');
});
