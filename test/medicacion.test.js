// La medicación del mes (T-011, CU-08). Datos inventados (RN-09): "Remedio A",
// "Otro C", "Crónico B" y sus dosis no son de nadie.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estadoVacio, agregarToma, agregarTratamiento, fijarFamilia, fijarReglas } from '../src/core/modelo.js';
import { medicacionDelMes, consumoPorFamilia, rescatePorFamilia, elegirFamilia, escribirMarca } from '../src/core/medicacion.js';
import { dibujarMes } from '../src/ui/pantallas/mes.js';

const HOY = '2026-12-11';
const tomas = (...lista) => lista.reduce((e, [fecha, medicamento, cantidad = 1]) => {
  const r = agregarToma(e, { fecha, medicamento, cantidad });
  assert.equal(r.ok, true, r.errores?.join(' '));
  return r.estado;
}, estadoVacio());
const tratamientos = (e, ...lista) => lista.reduce((x, t) => agregarTratamiento(x, t).estado, e);

// ── Las cuentas ──

const familias = (e, pares) => Object.entries(pares).reduce((x, [nombre, familia]) => fijarFamilia(x, nombre, familia).estado, e);

test('días son fechas distintas; consumos, la suma de las cantidades; marcas de una familia suman juntas', () => {
  let e = tomas(
    ['2026-11-03', 'Marca X'], ['2026-11-03', 'Marca Y', 2], ['2026-11-10', 'Marca X'],
    ['2026-11-10', 'Remedio A', 3], ['2026-11-12', 'Analgésicos u otro'],
  );
  e = familias(e, { 'Marca X': 'triptanes', 'Marca Y': 'triptanes', 'Remedio A': 'antiinflamatorios' });
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate, [
    { familia: 'antiinflamatorios', nombre: 'Antiinflamatorios', dias: 1, consumos: 3, maximo: null },
    { familia: 'triptanes', nombre: 'Triptanes', dias: 2, consumos: 4, maximo: null },
    { familia: 'analgesicos', nombre: 'Analgésicos u otros', dias: 1, consumos: 1, maximo: null },
  ], 'en el orden de las familias; el 3 de noviembre es un día aunque haya dos marcas');
});

test('el máximo es la regla de días por mes de la familia', () => {
  let e = familias(tomas(['2026-11-03', 'Marca X'], ['2026-11-04', 'Remedio A']), { 'Marca X': 'triptanes', 'Remedio A': 'antiinflamatorios' });
  e = fijarReglas(e, 'triptanes', { diasPorMes: 8, porDia: 2 }).estado;
  e = fijarReglas(e, 'antiinflamatorios', { porDia: 3 }).estado;
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate.map((g) => [g.familia, g.maximo]), [['antiinflamatorios', null], ['triptanes', 8]]);
});

test('los sin familia van al final, cada uno solo y por nombre', () => {
  const e = familias(tomas(['2026-11-03', 'zeta'], ['2026-11-03', 'Árbol', 2], ['2026-11-04', 'Marca X'], ['2026-11-05', 'Beta']),
    { 'Marca X': 'triptanes' });
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate, [
    { familia: 'triptanes', nombre: 'Triptanes', dias: 1, consumos: 1, maximo: null },
    { familia: null, nombre: 'Árbol', dias: 1, consumos: 2, maximo: null },
    { familia: null, nombre: 'Beta', dias: 1, consumos: 1, maximo: null },
    { familia: null, nombre: 'zeta', dias: 1, consumos: 1, maximo: null },
  ]);
});

test('solo cuentan las tomas de ese mes, con los bordes adentro', () => {
  const e = tomas(['2026-10-31', 'Remedio A'], ['2026-11-01', 'Remedio A'], ['2026-11-30', 'Remedio A'], ['2026-12-01', 'Remedio A']);
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate.map((m) => m.dias), [2]);
  assert.deepEqual(medicacionDelMes(e, '2026-09').rescate, []);
  assert.deepEqual(consumoPorFamilia(e, '2026-11-01', '2026-11-01').map((m) => m.dias), [1], 'un rango de un día');
});

test('el mismo medicamento escrito distinto es uno solo, con el nombre del catálogo (regla 5)', () => {
  const e = tomas(['2026-11-03', 'Remedio A'], ['2026-11-04', 'remedio a ']);
  // Una toma vieja que quedó escrita distinto en un respaldo editado a mano.
  // Va primera a propósito: el nombre que se muestra es el del catálogo, no el
  // de la primera toma que aparece.
  const editado = { ...e, tomas: [{ ...e.tomas[0], id: 99, fecha: '2026-11-05', medicamento: 'REMEDIO A' }, ...e.tomas] };
  assert.deepEqual(medicacionDelMes(editado, '2026-11').rescate, [{ familia: null, nombre: 'Remedio A', dias: 3, consumos: 3, maximo: null }]);
  const conFamilia = familias(editado, { 'Remedio A': 'analgesicos' });
  assert.deepEqual(medicacionDelMes(conFamilia, '2026-11').rescate.map((g) => [g.familia, g.dias]), [['analgesicos', 3]]);
});

test('una toma de un medicamento que no está en el catálogo se cuenta igual, sin familia', () => {
  const e = { ...estadoVacio(), tomas: [{ id: 1, fecha: '2026-11-02', hora: null, medicamento: 'Suelto', cantidad: 2 }] };
  assert.deepEqual(medicacionDelMes(e, '2026-11').rescate, [{ familia: null, nombre: 'Suelto', dias: 1, consumos: 2, maximo: null }]);
});

test('los crónicos activos ese mes: los que lo tocan aunque sea un día, por nombre y fecha', () => {
  const e = tratamientos(estadoVacio(),
    { medicamento: 'Crónico B', dosis: '2 u', inicio: '2026-11-30' },
    { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-10-01', fin: '2026-11-01' },
    { medicamento: 'Antes A', dosis: '1 u', inicio: '2026-09-01', fin: '2026-10-31' },
    { medicamento: 'Último Z', dosis: '3 u', inicio: '2026-12-01' },
    { medicamento: 'Abierto D', dosis: '1 u', inicio: '2026-11-15' });
  const nov = medicacionDelMes(e, '2026-11').cronicos.map((t) => `${t.medicamento} ${t.dosis}`);
  assert.deepEqual(nov, ['Abierto D 1 u', 'Crónico B 1 u', 'Crónico B 2 u']);
});

// ── La pantalla ──

test('la tarjeta: días y consumos de cada familia, con su máximo si lo tiene, sin color (T-026)', () => {
  let e = tomas(['2026-11-03', 'Marca X', 2], ['2026-11-05', 'Marca Y'], ['2026-11-05', 'Otro C']);
  e = familias(e, { 'Marca X': 'triptanes', 'Marca Y': 'triptanes' });
  e = fijarReglas(e, 'triptanes', { diasPorMes: 2 }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  const triptanes = html.slice(html.indexOf('<h3>Triptanes</h3>'));
  assert.match(triptanes, /Días con medicación<\/span><strong>2\/2<\/strong>/);
  assert.match(triptanes, /Consumos<\/span><strong>3<\/strong>/);
  assert.doesNotMatch(html, /Marca X|Marca Y/, 'las marcas no aparecen: es la familia');
  assert.match(html, /<h3>Otro C <span class="suave">\(sin familia\)<\/span><\/h3>[\s\S]*Días con medicación<\/span><strong>1<\/strong>/);
  assert.match(html, /Un medicamento sin familia se cuenta solo/);
  assert.doesNotMatch(html, /name="maximo"|alerta|peligro/);
  const sinSueltos = dibujarMes({ hoy: HOY, mes: '2026-11', estado: familias(e, { 'Otro C': 'analgesicos' }) });
  assert.doesNotMatch(sinSueltos, /sin familia/i);
});

test('un mes sin tomas no dice que no se tomó nada; los crónicos van aparte', () => {
  const vacio = dibujarMes({ hoy: HOY, mes: '2026-11', estado: estadoVacio() });
  assert.match(vacio, /No hay tomas de rescate anotadas este mes\./);
  assert.match(vacio, /Ningún tratamiento crónico cargado para este mes\./);
  const e = tratamientos(estadoVacio(), { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-10' });
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  assert.match(html, /<h3>Tratamientos crónicos<\/h3>[\s\S]*<strong>Crónico B<\/strong> 1 u · desde el 10\/11\/2026, sigue/);
  assert.doesNotMatch(html, /Ningún tratamiento/);
});

test('los nombres se escapan', () => {
  const e = tomas(['2026-11-03', '<b>"x"</b>']);
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  assert.doesNotMatch(html, /<b>"x"/);
  assert.match(html, /<h3>&lt;b&gt;&quot;x&quot;&lt;\/b&gt; <span class="suave">\(sin familia\)/);
});

// ── Familias (T-024) ──

test('el rescate por familia: primero los sin familia, después las familias en su orden, por nombre', () => {
  let e = tomas(['2026-12-01', 'Remedio Z'], ['2026-12-01', 'Triptanes'], ['2026-12-01', 'remedio b'], ['2026-12-01', 'Remedio A']);
  e = agregarTratamiento(e, { medicamento: 'Crónico B', dosis: '1', inicio: '2026-12-01' }).estado;
  e = fijarFamilia(e, 'Remedio Z', 'antiinflamatorios').estado;
  e = fijarFamilia(e, 'Remedio A', 'triptanes').estado;
  assert.deepEqual(rescatePorFamilia(e), [
    { familia: null, nombre: 'Sin familia', medicamentos: ['remedio b'] },
    { familia: 'antiinflamatorios', nombre: 'Antiinflamatorios', medicamentos: ['Remedio Z'] },
    { familia: 'triptanes', nombre: 'Triptanes', medicamentos: ['Remedio A', 'Triptanes'] },
    { familia: 'analgesicos', nombre: 'Analgésicos u otros', medicamentos: [] },
  ], 'las tres familias siempre, aunque estén vacías; sin el crónico');
  assert.deepEqual(rescatePorFamilia(estadoVacio()).map((g) => g.familia), ['antiinflamatorios', 'triptanes', 'analgesicos'],
    'sin "Sin familia" si no hay ninguno');
  // Por nombre como se lee, sin que las mayúsculas o las tildes manden.
  const orden = tomas(['2026-12-01', 'Ñandú'], ['2026-12-01', 'beta'], ['2026-12-01', 'Ácido'], ['2026-12-01', 'Cero']);
  assert.deepEqual(rescatePorFamilia(orden)[0].medicamentos, ['Ácido', 'beta', 'Cero', 'Ñandú']);
});

test('elegir la familia dice adónde fue; vacío es sin familia', () => {
  const e = tomas(['2026-12-01', 'Remedio A']);
  const r = elegirFamilia(e, 'remedio a', 'triptanes');
  assert.equal(r.aviso, '"Remedio A" pasó a Triptanes.');
  assert.equal(r.estado.medicamentos[0].familia, 'triptanes');
  const sin = elegirFamilia(r.estado, 'Remedio A', '');
  assert.equal(sin.aviso, '"Remedio A" quedó sin familia.');
  assert.equal(sin.estado.medicamentos[0].familia, null);
  assert.equal(elegirFamilia(e, 'Remedio A', 'opioides').ok, false);
});


// ── Agregar una marca (T-027) ──

test('una marca nueva entra al catálogo en su familia, sin ninguna toma', () => {
  const r = escribirMarca(estadoVacio(), 'triptanes', '  Marca X ');
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado.medicamentos, [{ nombre: 'Marca X', tipo: 'rescate', familia: 'triptanes' }]);
  assert.deepEqual(r.estado.tomas, []);
  assert.equal(r.aviso, '"Marca X" quedó en Triptanes. Ya está entre los botones del Día.');
  assert.deepEqual(rescatePorFamilia(r.estado).find((g) => g.familia === 'triptanes').medicamentos, ['Marca X']);
});

test('una marca que ya estaba no se duplica ni cambia de familia: se dice dónde está', () => {
  const e = escribirMarca(estadoVacio(), 'triptanes', 'Marca X').estado;
  assert.deepEqual(escribirMarca(e, 'analgesicos', 'marca x').errores,
    ['"Marca X" ya está en tu lista, en Triptanes. Para cambiarle la familia, usá su selector.']);
  const suelto = tomas(['2026-11-03', 'Suelto']);
  assert.deepEqual(escribirMarca(suelto, 'triptanes', 'Suelto').errores,
    ['"Suelto" ya está en tu lista, sin familia. Para cambiarle la familia, usá su selector.']);
  const cronico = tratamientos(estadoVacio(), { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01' });
  assert.equal(escribirMarca(cronico, 'triptanes', 'Crónico B').ok, false, 'un crónico no pasa a ser de rescate');
});

test('sin nombre, o con una familia que no existe, no se agrega nada', () => {
  assert.deepEqual(escribirMarca(estadoVacio(), 'triptanes', '   ').errores, ['Escribí el nombre de la marca.']);
  assert.deepEqual(escribirMarca(estadoVacio(), 'otra', 'Marca X').errores, ['"otra" no es una familia.']);
  assert.deepEqual(escribirMarca(estadoVacio(), null, 'Marca X').errores, ['"null" no es una familia.']);
});

// ── Lo que queda en el mes en curso (T-028) ──

test('el mes en curso: días y consumos contra su tope con lo que queda, y los últimos 7 días', () => {
  let e = tomas(['2026-12-02', 'Marca X', 3], ['2026-12-09', 'Marca X'], ['2026-12-10', 'Marca X', 2]);
  e = familias(e, { 'Marca X': 'triptanes' });
  e = fijarReglas(e, 'triptanes', { diasPorMes: 8, porSemana: 4 }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-12', estado: e }).replace(/\s+/g, ' ');
  assert.match(html, /Días con medicación<\/span><strong>3\/8 · quedan 5<\/strong>/);
  assert.match(html, /Consumos<\/span><strong>6\/18 · quedan 12<\/strong>/);
  assert.match(html, /Últimos 7 días<\/span><strong>3\/4 · quedan 1<\/strong>/, 'del 5 al 11');
  assert.match(html, /7 días × 4,5: una cuenta aproximada/);
});

test('un mes que ya pasó: contra el tope, sin "quedan" ni últimos 7 días', () => {
  let e = familias(tomas(['2026-11-02', 'Marca X', 20]), { 'Marca X': 'triptanes' });
  e = fijarReglas(e, 'triptanes', { diasPorMes: 8, porSemana: 4 }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e }).replace(/\s+/g, ' ');
  assert.match(html, /Días con medicación<\/span><strong>1\/8<\/strong>/);
  assert.match(html, /Consumos<\/span><strong>20\/18<\/strong>/, 'pasarse no se colorea ni se corta');
  assert.doesNotMatch(html, /quedan|Últimos 7 días/);
});

test('el mes en curso muestra también las familias con reglas y sin tomas; pasarse deja 0', () => {
  let e = familias(tomas(['2026-12-03', 'Marca X', 9]), { 'Marca X': 'triptanes' });
  e = fijarReglas(e, 'triptanes', { porSemana: 2 }).estado;
  e = fijarReglas(e, 'analgesicos', { diasPorMes: 4 }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-12', estado: e }).replace(/\s+/g, ' ');
  assert.match(html, /<h3>Triptanes<\/h3>[^]*Consumos<\/span><strong>9\/9 · quedan 0<\/strong>[^]*<h3>Analgésicos u otros<\/h3>[^]*Días con medicación<\/span><strong>0\/4 · quedan 4<\/strong>[^]*Consumos<\/span><strong>0<\/strong>/);
  assert.doesNotMatch(html, /Antiinflamatorios/, 'sin reglas y sin tomas, no aparece');
  const sinTomas = dibujarMes({ hoy: HOY, mes: '2026-12', estado: fijarReglas(estadoVacio(), 'triptanes', { porDia: 2 }).estado });
  assert.match(sinTomas, /No hay tomas de rescate anotadas este mes\.[^]*<h3>Triptanes<\/h3>/);
  assert.doesNotMatch(sinTomas, /cuenta aproximada/, 'sin regla de 7 días no hay tope del mes');
  const noviembre = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  assert.doesNotMatch(noviembre, /Analgésicos/, 'en un mes pasado, solo las que tuvieron tomas');
});

test('el mes en curso: cada familia una sola vez, en su orden, los sin familia al final; pasarse no da negativo', () => {
  let e = familias(tomas(['2026-12-03', 'Marca X', 9], ['2026-12-04', 'Suelto']), { 'Marca X': 'triptanes' });
  e = fijarReglas(e, 'triptanes', { porSemana: 1 }).estado;
  e = fijarReglas(e, 'antiinflamatorios', { porDia: 2 }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-12', estado: e }).replace(/\s+/g, ' ');
  const titulos = [...html.matchAll(/<li> <h3>([^<]*)/g)].map((m) => m[1].trim());
  assert.deepEqual(titulos, ['Antiinflamatorios', 'Triptanes', 'Suelto']);
  assert.match(html, /Consumos<\/span><strong>9\/4 · quedan 0<\/strong>/);
});
