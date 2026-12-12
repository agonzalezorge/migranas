// Tomas de rescate (CU-02): lo que cambia con cada toque, y cómo se ve.
// Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { anotarToma, quitarToma, describirToma, tomasDelDia, medicamentosDeRescate } from '../src/core/anotar.js';
import { estadoVacio, agregarToma, agregarTratamiento, anotarDia, borrarToma, fijarFamilia } from '../src/core/modelo.js';
import { horaLocal } from '../src/core/fechas.js';
import { dibujarInicio } from '../src/ui/pantallas/inicio.js';

const HOY = '2026-12-11';
const toma = (estado, datos) => agregarToma(estado, { fecha: HOY, medicamento: 'Remedio A', ...datos }).estado;

test('una toma se anota con lo que vino del formulario, como texto', () => {
  const r = anotarToma(estadoVacio(), HOY, { hora: '09:30', cantidad: '2', medicamento: ' Remedio A ' });
  assert.equal(r.ok, true);
  assert.equal(r.aviso, '"Remedio A" es nuevo en tu lista. Elegí su familia en Tratamientos, así suma con las otras marcas.');
  // La segunda vez ya está en la lista: no hay nada que decir.
  assert.equal(anotarToma(r.estado, HOY, { hora: '', cantidad: '1', medicamento: 'remedio a' }).aviso, null);
  // Uno que se llama como una familia nace en ella, y se dice en cuál.
  assert.equal(anotarToma(estadoVacio(), HOY, { hora: '', cantidad: '1', medicamento: 'Triptanes' }).aviso,
    '"Triptanes" es nuevo en tu lista, en la familia Triptanes.');
  assert.deepEqual(r.estado.tomas, [{ id: 1, fecha: HOY, hora: '09:30', medicamento: 'Remedio A', cantidad: 2 }]);
  assert.deepEqual(r.estado.medicamentos, [{ nombre: 'Remedio A', tipo: 'rescate', familia: null }]);
});

test('la hora vacía es sin hora, no medianoche (RN-10)', () => {
  const r = anotarToma(estadoVacio(), HOY, { hora: '', cantidad: '1', medicamento: 'A' });
  assert.equal(r.estado.tomas[0].hora, null);
});

test('una toma no anota el día: tomar algo no dice cuánto dolió', () => {
  const r = anotarToma(estadoVacio(), HOY, { hora: '', cantidad: '1', medicamento: 'A' });
  assert.deepEqual(r.estado.dias, {});
});

test('una cantidad que no es un entero de 1 en adelante se rechaza', () => {
  for (const cantidad of ['0', '-1', '1.5', 'dos', '', '  ']) {
    const r = anotarToma(estadoVacio(), HOY, { hora: '', cantidad, medicamento: 'A' });
    assert.equal(r.ok, false, JSON.stringify(cantidad));
    assert.match(r.errores[0], /La cantidad tiene que ser un número entero/);
  }
});

test('sin medicamento no hay toma', () => {
  for (const medicamento of ['', '   ', undefined]) {
    assert.deepEqual(anotarToma(estadoVacio(), HOY, { hora: '', cantidad: '1', medicamento }).errores,
      ['Escribí el medicamento, o tocá uno de la lista.']);
  }
});

test('un medicamento escrito distinto se anota con el nombre del catálogo (RN-03)', () => {
  const e = toma(estadoVacio(), {});
  const r = anotarToma(e, HOY, { hora: '', cantidad: '1', medicamento: 'REMEDIO a' });
  assert.equal(r.estado.tomas[1].medicamento, 'Remedio A');
  assert.equal(r.estado.medicamentos.length, 1);
});

test('un crónico no se anota como toma de rescate', () => {
  const e = agregarTratamiento(estadoVacio(), { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01' }).estado;
  const r = anotarToma(e, HOY, { hora: '', cantidad: '1', medicamento: 'crónico b' });
  assert.equal(r.ok, false);
  assert.match(r.errores[0], /como medicamento crónico, no rescate/);
});

test('una hora mal escrita la rechaza el modelo', () => {
  assert.equal(anotarToma(estadoVacio(), HOY, { hora: '25:00', cantidad: '1', medicamento: 'A' }).ok, false);
});

test('quitar una toma dice cuál se quitó, y el medicamento queda', () => {
  const e = toma(toma(estadoVacio(), { hora: '09:30', cantidad: 2 }), { hora: '15:00' });
  const r = quitarToma(e, 1);
  assert.deepEqual(r.estado.tomas.map((t) => t.id), [2]);
  assert.equal(r.aviso, 'Se quitó la toma: 09:30 · Remedio A × 2.');
  assert.equal(r.estado.medicamentos.length, 1);
  assert.equal(quitarToma(e, 99).ok, false);
});

test('el modelo quita una toma por id y devuelve cuál era', () => {
  const e = toma(estadoVacio(), { hora: '09:30' });
  const r = borrarToma(e, 1);
  assert.deepEqual(r.estado.tomas, []);
  assert.equal(r.toma.hora, '09:30');
  assert.deepEqual(borrarToma(e, 2).errores, ['No hay ninguna toma con el id 2.']);
  assert.deepEqual(borrarToma(e, '1').errores, ['No hay ninguna toma con el id 1.'], 'el id es un número, no un texto');
});

test('una toma se describe con hora, medicamento y cantidad si es más de una', () => {
  assert.equal(describirToma({ hora: '09:30', medicamento: 'A', cantidad: 1 }), '09:30 · A');
  assert.equal(describirToma({ hora: null, medicamento: 'A', cantidad: 3 }), 'sin hora · A × 3');
});

test('las tomas del día van por hora, las sin hora al final, y las iguales en orden de anotación', () => {
  let e = estadoVacio();
  e = toma(e, { hora: null });              // 1
  e = toma(e, { hora: '15:00' });           // 2
  e = toma(e, { hora: '08:00' });           // 3
  e = toma(e, { hora: null });              // 4
  e = toma(e, { hora: '15:00' });           // 5
  e = toma(e, { hora: '07:00', fecha: '2026-12-10' }); // otro día
  assert.deepEqual(tomasDelDia(e, HOY).map((t) => t.id), [3, 2, 5, 1, 4]);
  assert.deepEqual(tomasDelDia(e, '2026-12-09'), []);
});

test('los botones son solo los medicamentos de rescate', () => {
  let e = toma(estadoVacio(), {});
  e = agregarTratamiento(e, { medicamento: 'Crónico B', dosis: '1 u', inicio: '2026-11-01' }).estado;
  e = toma(e, { medicamento: 'Remedio C' });
  assert.deepEqual(medicamentosDeRescate(e), ['Remedio A', 'Remedio C']);
});

test('los que se llaman como una familia no son botones: se anota la marca (T-033)', () => {
  let e = toma(estadoVacio(), { medicamento: 'Triptanes' });
  e = toma(e, { medicamento: 'Marca X' });
  e = toma(e, { medicamento: 'analgésicos u otro ' });
  e = toma(e, { medicamento: 'Antiinflamatorio' });
  assert.deepEqual(medicamentosDeRescate(e), ['Marca X']);
  assert.equal(e.tomas.length, 4, 'las tomas viejas quedan como estaban');
});

test('la hora local se escribe HH:MM con ceros', () => {
  assert.equal(horaLocal(new Date(2026, 11, 11, 7, 5)), '07:05');
  assert.equal(horaLocal(new Date(2026, 11, 11, 23, 59)), '23:59');
});

// ── La tarjeta ───────────────────────────────────────────────────────────────

const lectura = { estado: estadoVacio(), incidencias: [], puedeGuardar: true };
const dibujar = (cambios = {}) => dibujarInicio({
  version: '9', hoy: HOY, ahora: '14:20', fecha: HOY, estado: estadoVacio(), lectura, guarda: true,
  respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] }, ...cambios,
});
const tarjeta = (html) => html.match(/<section class="tarjeta" id="tomas">[\s\S]*?<\/section>/)[0];

test('sin tomas, lo dice, y sin medicamentos pide el nombre', () => {
  const html = tarjeta(dibujar());
  assert.match(html, /Ninguna toma anotada este día/);
  assert.match(html, /placeholder="Nombre del medicamento"/);
  assert.doesNotMatch(html, /data-formulario="toma"/);
  assert.doesNotMatch(html, /consumo/);
});

test('la tarjeta está aunque el día no tenga nivel', () => {
  assert.match(dibujar(), /Medicación de rescate/);
});

test('hoy, la hora viene puesta en la de ahora; otro día, vacía y con explicación (RN-10)', () => {
  assert.match(tarjeta(dibujar()), /data-toma="hora" value="14:20"/);
  assert.doesNotMatch(tarjeta(dibujar()), /dejala vacía/);
  const ayer = tarjeta(dibujar({ fecha: '2026-12-10' }));
  assert.match(ayer, /data-toma="hora" value=""/);
  assert.match(ayer, /Si no te acordás la hora, dejala vacía/);
});

test('lo escrito y sin anotar se respeta al redibujar', () => {
  const html = tarjeta(dibujar({ borrador: { hora: '08:05', cantidad: '3' } }));
  assert.match(html, /data-toma="hora" value="08:05"/);
  assert.match(html, /data-toma="cantidad" value="3"/);
  const soloCantidad = tarjeta(dibujar({ borrador: { cantidad: '2' } }));
  assert.match(soloCantidad, /data-toma="hora" value="14:20"/, 'la hora sigue siendo la de ahora');
  assert.match(tarjeta(dibujar({ borrador: { hora: '' } })), /data-toma="hora" value=""/, 'una hora borrada a propósito queda borrada');
  assert.match(tarjeta(dibujar()), /data-toma="cantidad" value="1"/);
});

test('las tomas del día se listan, con quitar, y se cuentan los consumos', () => {
  let e = toma(estadoVacio(), { hora: '15:00', cantidad: 2 });
  e = toma(e, { hora: null, medicamento: 'B <x>' });
  e = toma(e, { hora: '09:00', fecha: '2026-12-10' });
  const html = tarjeta(dibujar({ estado: e }));
  assert.match(html, /<span>15:00 · Remedio A × 2<\/span>[\s\S]*<span>sin hora · B &lt;x&gt;<\/span>/);
  assert.match(html, /data-accion="quitar-toma" data-id="1"\s+aria-label="Quitar la toma 15:00 · Remedio A × 2"/);
  assert.match(html, /3 consumos este día: B &lt;x&gt; 1 · Remedio A 2\./, "sin familia, cada uno con su nombre y por nombre");
  assert.doesNotMatch(html, /09:00/);
  assert.match(tarjeta(dibujar({ estado: toma(estadoVacio(), {}) })), /1 consumo este día, de Remedio A\./);
});

test('los consumos del día van por familia: dos marcas suman juntas (T-026)', () => {
  let e = toma(estadoVacio(), { medicamento: 'Marca X' });
  e = toma(e, { medicamento: 'Marca Y', cantidad: 2 });
  e = toma(e, { medicamento: 'Remedio Z' });
  e = toma(e, { medicamento: 'Triptanes', fecha: '2026-12-10' });
  e = fijarFamilia(e, 'Marca X', 'triptanes').estado;
  e = fijarFamilia(e, 'Marca Y', 'triptanes').estado;
  e = fijarFamilia(e, 'Remedio Z', 'antiinflamatorios').estado;
  assert.match(tarjeta(dibujar({ estado: e })), /4 consumos este día: Antiinflamatorios 1 · Triptanes 3\./,
    'en el orden de las familias, y solo las tomas de ese día');
  const soloTriptanes = fijarFamilia(e, 'Remedio Z', 'triptanes').estado;
  assert.match(tarjeta(dibujar({ estado: soloTriptanes })), /4 consumos este día, de Triptanes\./);
});

test('los medicamentos de rescate son botones que anotan, escapados', () => {
  const e = toma(toma(estadoVacio(), {}), { medicamento: 'B "x"' });
  const html = tarjeta(dibujar({ estado: e }));
  assert.match(html, /<button type="submit" class="ficha ficha-accion" name="medicamento" value="Remedio A">Remedio A<\/button>/);
  assert.match(html, /value="B &quot;x&quot;">B &quot;x&quot;</);
  assert.match(html, /placeholder="Otro medicamento"/);
});

test('si no se puede guardar, todo se apaga', () => {
  const e = toma(estadoVacio(), {});
  const html = tarjeta(dibujar({ estado: e, lectura: { ...lectura, puedeGuardar: false } }));
  for (const control of ['data-accion="quitar-toma"', 'data-toma="hora"', 'data-toma="cantidad"', 'name="medicamento" value="Remedio A"', 'type="submit"']) {
    assert.match(html, new RegExp(`${control}[^>]*disabled`), control);
  }
});

test('el mensaje de una toma va en su tarjeta', () => {
  const html = dibujar({ mensaje: { tipo: 'error', texto: 'Cantidad mal', lugar: 'tomas' } });
  assert.match(tarjeta(html), /role="alert">Cantidad mal</);
  assert.equal(html.match(/Cantidad mal/g).length, 1);
});

test('las tomas viajan en el respaldo y en lo guardado: el día y la toma se guardan juntos', async () => {
  const { contenidoDelRespaldo, leerRespaldo } = await import('../src/core/respaldo.js');
  const e = toma(anotarDia(estadoVacio(), HOY, { nivel: 2 }).estado, { hora: null, cantidad: 2 });
  assert.deepEqual(leerRespaldo(contenidoDelRespaldo(e, { fecha: HOY, versionApp: '9' })).estado, e);
});
