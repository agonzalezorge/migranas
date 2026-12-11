// Las instrucciones de la app (T-017, CU-14). Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import { estadoVacio } from '../src/core/modelo.js';
import { dibujarInstrucciones } from '../src/ui/pantallas/instrucciones.js';
import { dibujarInicio } from '../src/ui/pantallas/inicio.js';

const HOY = '2026-12-11';
const html = dibujarInstrucciones();
const base = (estado, pantalla) => ({
  version: '0', hoy: HOY, ahora: '10:00', fecha: HOY, estado, guarda: true, pantalla,
  lectura: { incidencias: [], puedeGuardar: true }, respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] },
});
const conUnDia = { ...estadoVacio(), dias: { '2026-12-10': { nivel: 2 } } };

test('las secciones van numeradas de corrido, y solo la primera abierta', () => {
  const titulos = [...html.matchAll(/<summary>(\d+) · /g)].map((m) => Number(m[1]));
  assert.deepEqual(titulos, titulos.map((_, i) => i + 1));
  assert.ok(titulos.length >= 8);
  assert.equal(html.split('<details class="instruccion" open>').length - 1, 1);
  assert.match(html, /<details class="instruccion" open>\s*<summary>1 · Anotar el día<\/summary>/);
});

test('dice lo que no se puede dejar de saber: dónde están los datos, sin anotar no es sin dolor, y que no interpreta', () => {
  assert.match(html, /Tus datos están solo en este teléfono/);
  assert.match(html, /no entran en ningún promedio/);
  assert.match(html, /La app cuenta, no interpreta/);
  assert.match(html, /No dice que el cambio lo haya hecho el\s+tratamiento/);
});

// Las instrucciones envejecen en silencio: si un botón cambia de nombre, el
// texto sigue nombrando el viejo. Cada rótulo que nombran tiene que existir
// igual en alguna pantalla.
test('cada botón o tarjeta que nombran existe con ese nombre en la app', () => {
  const carpeta = new URL('../src/ui/pantallas/', import.meta.url);
  const pantallas = readdirSync(carpeta).filter((f) => f.endsWith('.js') && f !== 'instrucciones.js')
    .map((f) => readFileSync(new URL(f, carpeta), 'utf8')).join('\n');
  const rotulos = [
    'Borrar lo anotado este día', 'Si querés, más detalle', 'Medicación de rescate', 'Quitar',
    'Tratamientos', 'Cambiar la dosis', 'Antes', 'Durante', 'Resumen', 'Medicación', 'Evolución mes a mes',
    'Todos los meses, por día de la semana', 'Por día de la semana', 'Por etiqueta', 'Tu respaldo',
    'Bajar un respaldo', 'Copias apartadas', 'Importar el Excel',
  ];
  for (const rotulo of rotulos) {
    assert.ok(html.replace(/\s+/g, ' ').includes(rotulo), `las instrucciones nombran "${rotulo}"`);
    assert.ok(pantallas.includes(rotulo), `"${rotulo}" ya no está en ninguna pantalla: actualizá las instrucciones`);
  }
});

test('se llega desde el encabezado, en cualquier pestaña', () => {
  for (const pantalla of ['dia', 'mes', 'evolucion', 'tratamientos']) {
    assert.match(dibujarInicio(base(conUnDia, pantalla)),
      /data-pantalla="instrucciones"\s+aria-current="false">Cómo se usa<\/button>/);
  }
  const abierta = dibujarInicio(base(conUnDia, 'instrucciones'));
  assert.match(abierta, /aria-current="page">Cómo se usa<\/button>/);
  assert.match(abierta, /id="instrucciones"/);
  assert.doesNotMatch(abierta, /aria-current="page">Día</, 'ninguna pestaña queda marcada');
  assert.doesNotMatch(dibujarInicio(base(conUnDia, 'dia')), /id="instrucciones"/);
});

test('sin nada anotado, la pestaña Día invita a leerlas; con el primer día, ya no', () => {
  assert.match(dibujarInicio(base(estadoVacio(), 'dia')), /class="tarjeta primera-vez"/);
  assert.doesNotMatch(dibujarInicio(base(estadoVacio(), 'mes')), /primera-vez/);
  assert.doesNotMatch(dibujarInicio(base(conUnDia, 'dia')), /primera-vez/);
});
