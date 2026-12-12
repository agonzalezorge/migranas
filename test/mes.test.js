// El mes (CU-05): las cuentas y la pantalla. Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { resumenDelMes, fechasDelMes, moverMes, mesDe, esMes, formatearDecimal } from '../src/core/mes.js';
import { formatearMes } from '../src/core/fechas.js';
import { estadoVacio, anotarDia, agregarToma } from '../src/core/modelo.js';
import { dibujarMes } from '../src/ui/pantallas/mes.js';
import { dibujarInicio } from '../src/ui/pantallas/inicio.js';

const HOY = '2026-12-11';
const conDias = (dias) => Object.entries(dias).reduce((e, [fecha, nivel]) => anotarDia(e, fecha, { nivel }).estado, estadoVacio());

test('un día sin anotar no entra al promedio; un 0 sí (RN-02)', () => {
  // Tres días anotados: 4, 0 y 2. El resto de noviembre, sin anotar.
  const r = resumenDelMes(conDias({ '2026-11-01': 4, '2026-11-02': 0, '2026-11-03': 2 }), '2026-11', HOY);
  assert.equal(r.promedio, 2, '(4 + 0 + 2) / 3, no / 30 ni / 2');
  assert.equal(r.anotados, 3);
  assert.equal(r.sinAnotar, 27);
  assert.deepEqual(r.grupos, { debajo: 2, tres: 0, encima: 1 }, '0 y 2 abajo de 3, 4 arriba');
});

test('sin días anotados no hay promedio: no es 0', () => {
  const r = resumenDelMes(estadoVacio(), '2026-11', HOY);
  assert.equal(r.promedio, null);
  assert.equal(r.anotados, 0);
  assert.equal(r.sinAnotar, 30);
});

test('un mes entero sin dolor tiene promedio 0, que es un dato', () => {
  const dias = Object.fromEntries(fechasDelMes('2026-02').map((f) => [f, 0]));
  const r = resumenDelMes(conDias(dias), '2026-02', HOY);
  assert.equal(r.promedio, 0);
  assert.equal(r.completo, true);
});

test('los días que todavía no pasaron no son "sin anotar"', () => {
  const r = resumenDelMes(conDias({ '2026-12-01': 3 }), '2026-12', HOY);
  assert.equal(r.sinAnotar, 10, 'del 2 al 11: hoy cuenta, todavía no se anotó');
  assert.equal(r.dias.filter((d) => d.tipo === 'futuro').length, 20);
  assert.equal(r.dias[11].tipo, 'futuro');
  assert.equal(r.dias[10].tipo, 'sin anotar');
  assert.equal(r.enCurso, true);
  assert.equal(r.completo, false);
});

test('un mes terminado con huecos es incompleto; sin huecos, completo', () => {
  const nov = Object.fromEntries(fechasDelMes('2026-11').map((f) => [f, 1]));
  assert.equal(resumenDelMes(conDias(nov), '2026-11', HOY).completo, true);
  delete nov['2026-11-15'];
  const r = resumenDelMes(conDias(nov), '2026-11', HOY);
  assert.equal(r.completo, false);
  assert.equal(r.enCurso, false);
});

test('un mes del futuro no está en curso', () => {
  const r = resumenDelMes(estadoVacio(), '2027-01', HOY);
  assert.equal(r.enCurso, false);
  assert.equal(r.sinAnotar, 0);
  assert.equal(r.completo, false, 'ningún día pasó: no está completo');
});

test('cada día dice su tipo, su nivel y si tuvo tomas', () => {
  let e = conDias({ '2026-11-01': 3, '2026-11-02': 0 });
  e = agregarToma(e, { fecha: '2026-11-02', medicamento: 'A' }).estado;
  e = agregarToma(e, { fecha: '2026-11-05', medicamento: 'A' }).estado;
  const [uno, dos, tres, , cinco] = resumenDelMes(e, '2026-11', HOY).dias;
  assert.deepEqual(uno, { fecha: '2026-11-01', conTomas: false, tipo: 'con dolor', nivel: 3, convertido: false });
  assert.deepEqual(dos, { fecha: '2026-11-02', conTomas: true, tipo: 'sin dolor', nivel: 0, convertido: false });
  assert.deepEqual(tres, { fecha: '2026-11-03', conTomas: false, tipo: 'sin anotar' });
  assert.deepEqual(cinco, { fecha: '2026-11-05', conTomas: true, tipo: 'sin anotar' }, 'una toma no anota el día');
});

test('los días de otros meses no se cuelan', () => {
  const r = resumenDelMes(conDias({ '2026-10-31': 5, '2026-12-01': 5, '2026-11-30': 1 }), '2026-11', HOY);
  assert.equal(r.anotados, 1);
  assert.equal(r.promedio, 1);
});

test('el corrimiento pone el 1 bajo su día de la semana, con lunes primero', () => {
  assert.equal(resumenDelMes(estadoVacio(), '2026-11', HOY).corrimiento, 6, 'el 1/11/2026 es domingo');
  assert.equal(resumenDelMes(estadoVacio(), '2026-12', HOY).corrimiento, 1, 'el 1/12/2026 es martes');
  assert.equal(resumenDelMes(estadoVacio(), '2027-02', HOY).corrimiento, 0, 'el 1/2/2027 es lunes');
});

test('las fechas del mes van del 1 al último, con bisiestos', () => {
  assert.equal(fechasDelMes('2026-11').length, 30);
  assert.equal(fechasDelMes('2026-12').length, 31);
  assert.equal(fechasDelMes('2026-02').length, 28);
  assert.equal(fechasDelMes('2028-02').length, 29);
  assert.equal(fechasDelMes('2026-12')[30], '2026-12-31');
});

test('moverse de mes cruza años', () => {
  assert.equal(moverMes('2026-12', 1), '2027-01');
  assert.equal(moverMes('2027-01', -1), '2026-12');
  assert.equal(moverMes('2026-05', -1), '2026-04');
  assert.equal(moverMes('2026-10', 1), '2026-11');
  assert.equal(mesDe('2026-12-11'), '2026-12');
});

test('un mes se reconoce, y uno que no existe no', () => {
  assert.equal(esMes('2026-12'), true);
  for (const m of ['2026-13', '2026-00', '2026-1', 'x', null, '2026-12-01']) assert.equal(esMes(m), false, String(m));
});

test('el promedio se escribe con un decimal y coma', () => {
  assert.equal(formatearDecimal(2), '2,0');
  assert.equal(formatearDecimal(8 / 3), '2,7');
  assert.equal(formatearDecimal(2.25), '2,3');
  assert.equal(formatearDecimal(0), '0,0');
  assert.equal(formatearDecimal(29 / 20), '1,5', '1,45 en binario es 1,4499…: toFixed solo diría 1,4');
});

test('el mes se nombra en castellano, con setiembre', () => {
  assert.equal(formatearMes('2026-09'), 'setiembre de 2026');
  assert.equal(formatearMes('2027-01'), 'enero de 2027');
});

// ── La pantalla ──────────────────────────────────────────────────────────────

const celdas = (html) => html.match(/<(button|span) type="button" class="celda[\s\S]*?<\/button>|<span class="celda futuro[\s\S]*?<\/span><\/span>/g);

test('cada día anotado lleva su color y su número; sin anotar, ni color ni número', () => {
  let e = conDias({ '2026-11-01': 3, '2026-11-02': 0 });
  e = agregarToma(e, { fecha: '2026-11-02', medicamento: 'A' }).estado;
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: e });
  const [uno, dos, tres] = celdas(html);
  assert.match(uno, /class="celda nivel-3"/);
  assert.match(uno, /<span class="nivel-celda">3<\/span>/);
  assert.match(uno, /aria-label="domingo 1 de noviembre de 2026: nivel 3"/);
  assert.doesNotMatch(uno, /con-tomas/, 'sin tomas, sin trama');
  assert.match(dos, /class="celda nivel-0 con-tomas"/, 'con tomas, la trama encima de su color (T-034)');
  assert.match(dos, /<span class="nivel-celda">0<\/span><\/button>/);
  assert.match(dos, /nivel 0, con medicación"/);
  assert.match(tres, /class="celda sin-anotar"/);
  assert.doesNotMatch(tres, /nivel-celda|nivel-\d/, 'sin anotar no usa la rampa (PRODUCTO §8)');
  assert.match(tres, /: sin anotar"/);
});

test('un día sin anotar con tomas también lleva la trama, y hoy su contorno', () => {
  const e = agregarToma(conDias({}), { fecha: '2026-11-05', medicamento: 'A' }).estado;
  assert.match(dibujarMes({ hoy: HOY, mes: '2026-11', estado: e }), /class="celda sin-anotar con-tomas" data-accion="ir-a-fecha"\s+data-fecha="2026-11-05"/);
  const hoy = agregarToma(conDias({ [HOY]: 2 }), { fecha: HOY, medicamento: 'A' }).estado;
  assert.match(dibujarMes({ hoy: HOY, mes: HOY.slice(0, 7), estado: hoy }), new RegExp(`class="celda nivel-2 con-tomas hoy" data-accion="ir-a-fecha"\\s+data-fecha="${HOY}"`));
});

test('la trama: diagonales cruzadas, del color de la tinta, que le ganan al fondo del nivel (T-034)', () => {
  const css = readFileSync(new URL('../src/estilos.css', import.meta.url), 'utf8');
  const regla = css.match(/\.celda\.con-tomas, \.muestra\.con-tomas \{([^}]*)\}/)?.[1];
  assert.ok(regla, 'falta la regla de la trama');
  assert.match(regla, /background-image:[^;]*45deg[^;]*currentColor[^;]*-45deg[^;]*currentColor/, 'las dos diagonales, con la tinta');
  assert.match(dibujarMes({ hoy: HOY, mes: '2026-11', estado: conDias({}) }), /<span class="muestra con-tomas" aria-hidden="true"><\/span> con medicación de rescate/);
});

test('todas las celdas del mes llevan a anotar ese día; las del futuro, no', () => {
  const html = dibujarMes({ hoy: HOY, mes: '2026-12', estado: estadoVacio() });
  assert.equal(html.match(/data-accion="ir-a-fecha"/g).length, 11);
  assert.equal(html.match(/class="celda futuro"/g).length, 20);
  assert.match(html, /class="celda sin-anotar hoy" data-accion="ir-a-fecha"\s+data-fecha="2026-12-11"/);
});

test('antes del 1 van tantos casilleros vacíos como corresponde', () => {
  assert.equal(dibujarMes({ hoy: HOY, mes: '2026-11', estado: estadoVacio() }).match(/celda vacia/g).length, 6);
  assert.equal(dibujarMes({ hoy: HOY, mes: '2027-02', estado: estadoVacio() }).match(/celda vacia/g)?.length ?? 0, 0);
});

test('el mes siguiente se apaga en el mes de hoy', () => {
  assert.match(dibujarMes({ hoy: HOY, mes: '2026-12', estado: estadoVacio() }), /data-mes="2027-01"\s+aria-label="Mes siguiente" disabled>/);
  assert.match(dibujarMes({ hoy: HOY, mes: '2026-11', estado: estadoVacio() }), /data-mes="2026-12"\s+aria-label="Mes siguiente">/);
  assert.match(dibujarMes({ hoy: HOY, mes: '2026-11', estado: estadoVacio() }), /<h2>Noviembre de 2026<\/h2>/);
});

test('el promedio dice sobre cuántos días y cuántos faltan (RN-02)', () => {
  const html = dibujarMes({ hoy: HOY, mes: '2026-11', estado: conDias({ '2026-11-01': 4, '2026-11-02': 0, '2026-11-03': 2 }) });
  assert.match(html, /<span class="numero-grande">2,0<\/span> de promedio,\s+sobre 3 días anotados\./);
  assert.match(html, /<strong>Faltan 27 días<\/strong>:\s+no entran en el promedio/);
  assert.match(html, /Días con menos de 3<\/span><strong>2</);
  assert.match(html, /Días con 3<\/span><strong>0</);
  assert.match(html, /Días con más de 3<\/span><strong>1</);
  assert.doesNotMatch(html, /sin dolor|con dolor/i);
  assert.match(html, /Sin anotar<\/span><strong>27</);
  assert.match(html, /Mes incompleto\./);
});

test('en singular, y sin "faltan" cuando no falta nada', () => {
  const nov = Object.fromEntries(fechasDelMes('2026-11').map((f) => [f, 1]));
  delete nov['2026-11-15'];
  assert.match(dibujarMes({ hoy: HOY, mes: '2026-11', estado: conDias(nov) }), /<strong>Falta 1 día<\/strong>/);
  nov['2026-11-15'] = 1;
  const completo = dibujarMes({ hoy: HOY, mes: '2026-11', estado: conDias(nov) });
  assert.doesNotMatch(completo, /Falta/);
  assert.match(completo, /Mes completo: todos los días anotados\./);
  assert.match(dibujarMes({ hoy: HOY, mes: '2026-12', estado: conDias({ '2026-12-01': 2 }) }), /sobre 1 día anotado\./);
});

test('sin días anotados no muestra un promedio', () => {
  const html = dibujarMes({ hoy: HOY, mes: '2026-12', estado: estadoVacio() });
  assert.match(html, /Sin días anotados: no hay promedio\./);
  assert.doesNotMatch(html, /numero-grande/);
  assert.match(html, /Mes en curso: incompleto\./);
});

test('las pestañas cambian de pantalla y marcan la actual', () => {
  const base = {
    version: '9', hoy: HOY, ahora: '14:20', fecha: HOY, estado: estadoVacio(),
    lectura: { estado: estadoVacio(), incidencias: [], puedeGuardar: true }, guarda: true,
    respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] },
  };
  const pestania = (clave, marcada) => new RegExp(`data-pantalla="${clave}"\\s+aria-current="${marcada ? 'page' : 'false'}">`);
  const dia = dibujarInicio(base);
  assert.match(dia, pestania('dia', true));
  assert.match(dia, pestania('resumen', false));
  assert.match(dia, /Nivel de dolor/);
  assert.doesNotMatch(dia, /class="calendario"|aria-label="Qué resumen"/);
  const mes = dibujarInicio({ ...base, pantalla: 'mes', mes: '2026-11' });
  assert.match(mes, pestania('resumen', true), 'el mes es parte de Resumen');
  assert.match(mes, pestania('dia', false));
  assert.match(mes, /data-pantalla="mes"\s+aria-current="page">Mes/);
  assert.match(mes, /data-pantalla="evolucion"\s+aria-current="false">Evolución/);
  const evolucion = dibujarInicio({ ...base, pantalla: 'evolucion' });
  assert.match(evolucion, pestania('resumen', true));
  assert.match(evolucion, /data-pantalla="mes"\s+aria-current="false">Mes/);
  assert.match(mes, /Noviembre de 2026/);
  assert.doesNotMatch(mes, /Nivel de dolor|Tu respaldo/);
  assert.match(dibujarInicio({ ...base, pantalla: 'mes', fecha: '2026-10-05' }), /Octubre de 2026/, 'sin mes, el del día');
});

test('un mes convertido de la escala vieja lo dice, con la fecha de la conversión (RN-08)', () => {
  const sinTexto = (html) => html.replace(/\s+/g, ' ');
  let e = estadoVacio();
  e = anotarDia(e, '2026-06-01', { nivel: 3, nivelOriginal: 5 }).estado;
  e = anotarDia(e, '2026-06-02', { nivel: 1, nivelOriginal: 1 }).estado;
  assert.equal(resumenDelMes(e, '2026-06', HOY).convertidos, 2);
  assert.match(sinTexto(dibujarMes({ hoy: HOY, mes: '2026-06', estado: e })),
    /Este mes se anotó en la escala de 1 a 10 y se convirtió a la de 1 a 5: el promedio usa los números convertidos\./);
  const conFecha = { ...e, recodificadoEl: '2026-12-10' };
  assert.match(sinTexto(dibujarMes({ hoy: HOY, mes: '2026-06', estado: conFecha })), /se convirtió a la de 1 a 5 el jue 10\/12:/);

  // Si se corrigió un día a mano, ya no es "todo el mes".
  const corregido = anotarDia(e, '2026-06-03', { nivel: 2 }).estado;
  assert.match(sinTexto(dibujarMes({ hoy: HOY, mes: '2026-06', estado: corregido })), /2 días se anotaron en la escala de 1 a 10/);
  let uno = anotarDia(estadoVacio(), '2026-06-01', { nivel: 3, nivelOriginal: 5 }).estado;
  uno = anotarDia(uno, '2026-06-02', { nivel: 2 }).estado;
  assert.match(sinTexto(dibujarMes({ hoy: HOY, mes: '2026-06', estado: uno })), /1 día se anotó en la escala de 1 a 10/);

  assert.doesNotMatch(dibujarMes({ hoy: HOY, mes: '2026-12', estado: conDias({ '2026-12-01': 3 }) }), /escala de 1 a 10/);
});

test('el umbral de 3: tres grupos, con el 3 solo en el suyo (D-032)', async () => {
  const { grupoDelNivel, contarGrupos, UMBRAL } = await import('../src/core/escala.js');
  assert.equal(UMBRAL, 3);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(grupoDelNivel), ['debajo', 'debajo', 'debajo', 'tres', 'encima', 'encima']);
  assert.deepEqual(contarGrupos([]), { debajo: 0, tres: 0, encima: 0 });
  assert.deepEqual(contarGrupos([3, 3, 2, 4, 0]), { debajo: 2, tres: 2, encima: 1 });
});
