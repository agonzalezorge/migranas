// La pantalla del día, como texto. Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { dibujarInicio } from '../src/ui/pantallas/inicio.js';
import { estadoVacio, anotarDia, agregarSintoma, agregarToma, fijarReglas } from '../src/core/modelo.js';

const HOY = '2026-12-11';
const lecturaBuena = { estado: estadoVacio(), incidencias: [], puedeGuardar: true };
const dibujar = (cambios = {}) => dibujarInicio({
  version: '9.9.9', hoy: HOY, ahora: '14:20', fecha: HOY, estado: estadoVacio(), lectura: lecturaBuena, guarda: true,
  respaldo: { ultimoRespaldo: null, persistencia: null, carga: null, copias: [] }, ...cambios,
});
const con = (fecha, dia, estado = estadoVacio()) => anotarDia(estado, fecha, dia).estado;
/** Los botones de nivel, cada uno como texto, del 0 al 5. */
const niveles = (html) => html.match(/<button type="button" class="nivel [\s\S]*?<\/button>/g);

test('dice qué día es, cuándo, y la versión', () => {
  const html = dibujar();
  assert.match(html, /<p class="cuando">Hoy<\/p>/);
  assert.match(html, /viernes 11 de diciembre de 2026/);
  assert.match(html, /v9\.9\.9/);
  assert.doesNotMatch(html, /role="alert"/, 'sin problemas, no hay avisos');
});

test('ayer y hace varios días se dicen así', () => {
  assert.match(dibujar({ fecha: '2026-12-10' }), /<p class="cuando">Ayer<\/p>/);
  assert.match(dibujar({ fecha: '2026-11-28' }), /<p class="cuando">Hace 13 días<\/p>/);
});

test('seis botones de nivel, del 0 al 5, cada uno con su número y su color', () => {
  const botones = niveles(dibujar());
  assert.equal(botones.length, 6);
  botones.forEach((b, nivel) => {
    assert.match(b, new RegExp(`class="nivel nivel-${nivel}" data-accion="nivel" data-nivel="${nivel}"`));
    assert.match(b, new RegExp(`<span class="numero">${nivel}</span>`));
    assert.match(b, /aria-pressed="false"/);
  });
  assert.doesNotMatch(botones[0], /sin dolor/i, 'el 0 es un número más (D-032)');
});

test('un día sin anotar dice "sin anotar", no "sin dolor" (regla 3)', () => {
  const html = dibujar();
  assert.match(html, /Sin anotar todavía\./);
  assert.doesNotMatch(html, /Anotado/);
  assert.doesNotMatch(html, /más detalle/, 'sin nivel no hay detalle que agregar');
});

test('un día anotado marca su nivel y lo dice', () => {
  const html = dibujar({ estado: con(HOY, { nivel: 4 }) });
  assert.match(html, /Anotado: nivel 4\./);
  const botones = niveles(html);
  assert.match(botones[4], /aria-pressed="true"/);
  assert.equal(botones.filter((b) => b.includes('aria-pressed="true"')).length, 1);
  assert.match(dibujar({ estado: con(HOY, { nivel: 0 }) }), /Anotado: nivel 0\./);
});

test('si el navegador no guarda, lo dice primero y también al anotar', () => {
  const html = dibujar({ guarda: false, estado: con(HOY, { nivel: 1 }) });
  assert.ok(html.indexOf('no está guardando nada') < html.indexOf('viernes'), 'el aviso va antes que todo');
  assert.match(html, /Anotado: nivel 1\. \(Este navegador no lo va a guardar\.\)/);
});

test('cada incidencia de la lectura se muestra, escapada', () => {
  const html = dibujar({ lectura: { ...lecturaBuena, incidencias: ['Uno <b>raro</b>', 'Dos'] } });
  assert.match(html, /Al leer tus datos pasó algo/);
  assert.match(html, /<li>Uno &lt;b&gt;raro&lt;\/b&gt;<\/li><li>Dos<\/li>/);
  assert.doesNotMatch(html, /no va a guardar cambios/);
});

test('si la lectura no deja guardar, lo dice y no deja tocar nada', () => {
  const estado = agregarSintoma(con(HOY, { nivel: 2 }), 'Uno').estado;
  const html = dibujar({ estado, lectura: { ...lecturaBuena, incidencias: ['Algo'], puedeGuardar: false } });
  assert.match(html, /la app no va a guardar cambios/);
  for (const b of niveles(html)) assert.match(b, / disabled/);
  assert.match(html, /data-campo="inicio" value=""( disabled)/);
  assert.match(html, /data-sintoma="Uno"\s+aria-pressed="false" disabled/);
  assert.match(html, /<button type="submit" disabled>/);
  // Moverse entre días sí se puede: mirar no pisa nada.
  assert.doesNotMatch(html, /data-flecha="anterior"[^>]*disabled/);
});

test('la flecha al día siguiente se apaga en hoy: no se anota el futuro', () => {
  assert.match(dibujar(), /data-flecha="siguiente" data-fecha="2026-12-12"\s+aria-label="Día siguiente" disabled>/);
  assert.match(dibujar({ fecha: '2026-12-10' }), /data-flecha="siguiente" data-fecha="2026-12-11"\s+aria-label="Día siguiente">/);
  assert.match(dibujar(), /data-flecha="anterior" data-fecha="2026-12-10"/);
  assert.match(dibujar(), /type="date" data-cambio="fecha" value="2026-12-11" max="2026-12-11"/);
});

const horario = (i, campo, valor, resto = '') => `data-cambio="hora" data-horario="${i}" data-campo="${campo}" value="${valor}"${resto}>`;

test('las horas aparecen con nivel, y no en un día con 0', () => {
  const html = dibujar({ estado: con(HOY, { nivel: 3, horarios: [{ inicio: '09:00', fin: '12:30' }] }) });
  assert.ok(html.includes(horario(0, 'inicio', '09:00')));
  assert.ok(html.includes(horario(0, 'fin', '12:30')));
  assert.match(html, /Duró 3 h 30 min\./);
  assert.doesNotMatch(dibujar({ estado: con(HOY, { nivel: 0 }) }), /Horas del dolor/);
});

test('sin horarios hay un renglón vacío para el primero, sin "Quitar" ni "Agregar otro"', () => {
  const html = dibujar({ estado: con(HOY, { nivel: 3 }) });
  assert.ok(html.includes(horario(0, 'inicio', '')));
  assert.ok(html.includes(horario(0, 'fin', '', ' disabled')), 'sin hora de inicio, la de fin está apagada');
  assert.equal((html.match(/data-cambio="hora"/g) ?? []).length, 2);
  assert.doesNotMatch(html, /quitar-horario|otro-horario/);
  assert.match(html, /aria-label="Horario"/);
});

test('con horarios: uno por renglón, cada uno con "Quitar", y "Agregar otro horario" (T-023)', () => {
  const estado = con(HOY, { nivel: 3, horarios: [{ inicio: '09:00', fin: '10:00' }, { inicio: '20:00' }] });
  const html = dibujar({ estado });
  assert.ok(html.includes(horario(1, 'inicio', '20:00')));
  assert.ok(html.includes(horario(1, 'fin', '')), 'con inicio, el fin se puede escribir');
  assert.equal((html.match(/data-cambio="hora"/g) ?? []).length, 4, 'sin renglón vacío de más');
  assert.match(html, /data-accion="quitar-horario" data-horario="0">Quitar/);
  assert.match(html, /data-accion="quitar-horario" data-horario="1">Quitar/);
  assert.match(html, /data-accion="otro-horario">Agregar otro horario/);
  assert.match(html, /aria-label="Horario 1"[\s\S]*aria-label="Horario 2"/);

  // Tocado "Agregar otro horario": un renglón vacío más, y el botón se va.
  const otro = dibujar({ estado, horarioNuevo: true });
  assert.ok(otro.includes(horario(2, 'inicio', '')));
  assert.match(otro, /aria-label="Horario 3"/);
  const unoYNuevo = dibujar({ estado: con(HOY, { nivel: 3, horarios: [{ inicio: '09:00' }] }), horarioNuevo: true });
  assert.match(unoYNuevo, /aria-label="Horario 1"[\s\S]*aria-label="Horario 2"/, 'con el renglón nuevo ya son dos');
  assert.doesNotMatch(otro, /data-accion="otro-horario"|data-accion="quitar-horario" data-horario="2"/);
});

test('el renglón vacío del primero no depende de "Agregar otro horario"', () => {
  const html = dibujar({ estado: con(HOY, { nivel: 3 }), horarioNuevo: true });
  assert.equal((html.match(/data-cambio="hora"/g) ?? []).length, 2);
});

test('la duración se cuenta bien en horas justas, en minutos y pasando la medianoche', () => {
  const duro = (h) => dibujar({ estado: con(HOY, { nivel: 3, horarios: [h] }) }).match(/Duró [^<]*/)?.[0];
  assert.equal(duro({ inicio: '09:00', fin: '11:00' }), 'Duró 2 h.');
  assert.equal(duro({ inicio: '09:00', fin: '09:40' }), 'Duró 40 min.');
  assert.equal(duro({ inicio: '23:00', fin: '01:30' }), 'Duró 2 h 30 min, pasando la medianoche.');
  assert.match(dibujar({ estado: con(HOY, { nivel: 3, horarios: [{ inicio: '09:00' }] }) }), /Sin hora de fin/);
  assert.doesNotMatch(dibujar({ estado: con(HOY, { nivel: 3 }) }), /Duró|Sin hora de fin/);
});

test('con dos o más horarios, el total del día, solo si todos terminaron', () => {
  const total = (horarios) => dibujar({ estado: con(HOY, { nivel: 3, horarios }) }).match(/En total, [^<]*/)?.[0];
  assert.equal(total([{ inicio: '09:00', fin: '10:30' }, { inicio: '23:00', fin: '00:15' }]), 'En total, 2 h 45 min de dolor.');
  assert.equal(total([{ inicio: '09:00', fin: '10:30' }, { inicio: '20:00' }]), undefined, 'uno sin fin: el total no estaría completo');
  assert.equal(total([{ inicio: '09:00', fin: '10:30' }]), undefined, 'con uno solo, el total es lo que duró');
});

test('los síntomas son botones, marcados los del día, escapados', () => {
  let estado = agregarSintoma(con(HOY, { nivel: 2, sintomas: ['Uno'] }), 'Dos <x>').estado;
  estado = agregarSintoma(estado, 'Tres').estado;
  const html = dibujar({ estado });
  assert.match(html, /data-sintoma="Uno"\s+aria-pressed="true">Uno</);
  assert.match(html, /data-sintoma="Dos &lt;x&gt;"\s+aria-pressed="false">Dos &lt;x&gt;</);
  assert.match(html, /data-sintoma="Tres"\s+aria-pressed="false">/);
  assert.doesNotMatch(html, /Todavía no hay ninguno/);
});

test('sin síntomas en la lista, explica que el que escribas queda', () => {
  assert.match(dibujar({ estado: con(HOY, { nivel: 2 }) }), /Todavía no hay ninguno en la lista/);
});

test('los días sin anotar se listan para saltar, sin regañar', () => {
  const estado = con('2026-12-08', { nivel: 1 });
  const html = dibujar({ estado, fecha: '2026-12-09' });
  assert.match(html, /2 días sin anotar/);
  assert.match(html, /data-fecha="2026-12-10"\s+aria-current="false">jue 10\/12</);
  assert.match(html, /data-fecha="2026-12-09"\s+aria-current="date">mié 9\/12</);
  assert.match(html, /un día en blanco no cuenta como 0/);
  assert.match(dibujar({ estado: con('2026-12-10', { nivel: 1 }, con('2026-12-08', { nivel: 1 })) }), /Un día sin anotar/);
  assert.doesNotMatch(dibujar({ estado: con('2026-12-10', { nivel: 1 }) }), /sin anotar<\/h2>/);
});

test('un mensaje se muestra, escapado, como alerta si es error', () => {
  assert.match(dibujar({ mensaje: { tipo: 'error', texto: 'Mal <b>' } }), /<p class="mensaje mensaje-error" role="alert">Mal &lt;b&gt;<\/p>/);
  assert.match(dibujar({ mensaje: { tipo: 'aviso', texto: 'Ojo' } }), /<p class="mensaje mensaje-aviso" role="status">Ojo<\/p>/);
  assert.doesNotMatch(dibujar(), /class="mensaje/);
});

test('el mensaje va en la tarjeta donde se tocó', () => {
  const estado = con(HOY, { nivel: 3 });
  const enDetalle = dibujar({ estado, mensaje: { tipo: 'error', texto: 'Hora mal', lugar: 'detalle' } });
  assert.match(enDetalle, /más detalle<\/h2>\s*<p class="mensaje mensaje-error" role="alert">Hora mal/);
  assert.equal(enDetalle.match(/Hora mal/g).length, 1);
  const enDia = dibujar({ estado, mensaje: { tipo: 'aviso', texto: 'Nivel', lugar: 'dia' } });
  assert.ok(enDia.indexOf('Nivel</p>') < enDia.indexOf('más detalle'));
  assert.equal(enDia.match(/Nivel<\/p>/g).length, 1);
});

test('el respaldo está en la pantalla Datos, y recibe su mensaje', () => {
  const html = dibujar({ pantalla: 'datos', mensaje: { tipo: 'aviso', texto: 'Bajado', lugar: 'respaldo' } });
  assert.match(html, /Tu respaldo[\s\S]*Bajado/);
  assert.equal(html.match(/Bajado/g).length, 1);
  assert.doesNotMatch(html, /Nivel de dolor/);
  assert.doesNotMatch(dibujar(), /Tu respaldo/, 'ya no va en el Día');
  assert.match(dibujar({ pantalla: 'datos', lectura: { ...lecturaBuena, puedeGuardar: false } }), /data-cambio="archivo" class="oculto" disabled/);
});

test('un mensaje sin lugar va en la tarjeta del día', () => {
  const html = dibujar({ mensaje: { tipo: 'aviso', texto: 'Suelto' } });
  assert.ok(html.indexOf('Suelto') > html.indexOf('Nivel de dolor'));
  assert.ok(html.indexOf('Suelto') < html.indexOf('Medicación de rescate'));
});

test('un día convertido de la escala vieja dice su número de entonces (RN-08)', () => {
  const e = con('2026-06-15', { nivel: 3, nivelOriginal: 5 });
  const html = dibujar({ fecha: '2026-06-15', estado: e, lectura: { ...lecturaBuena, estado: e } });
  assert.match(html, /<p class="estado-del-dia">Anotado: nivel 3\. Era 5 en la escala de 1 a 10\.<\/p>/);
  const nuevo = con('2026-12-11', { nivel: 3 });
  assert.match(dibujar({ estado: nuevo }), /<p class="estado-del-dia">Anotado: nivel 3\.<\/p>/);
});

test('Datos: el respaldo, después el Excel y al final cómo se usa; en ninguna otra pantalla', () => {
  const html = dibujar({ pantalla: 'datos' });
  assert.match(html, /id="respaldo"[\s\S]*id="importar"[\s\S]*id="instrucciones"/);
  for (const pantalla of ['dia', 'mes', 'evolucion', 'tratamientos']) {
    assert.doesNotMatch(dibujar({ pantalla }), /id="importar"|id="respaldo"|id="instrucciones"/, pantalla);
  }
  assert.match(dibujar({ pantalla: 'datos', mensaje: { tipo: 'aviso', texto: 'Importado.', lugar: 'importar', deshacer: true } }),
    /id="importar"[\s\S]*Importado\.[\s\S]*data-accion="deshacer"/);
});

test('la barra de abajo: cuatro pantallas, siempre, después del contenido', async () => {
  const { PESTANIAS, pestaniaDe } = await import('../src/ui/pantallas/inicio.js');
  assert.deepEqual(PESTANIAS.map(([, nombre]) => nombre), ['Día', 'Resumen', 'Tratamientos', 'Datos']);
  assert.deepEqual(['dia', 'mes', 'evolucion', 'tratamientos', 'datos'].map(pestaniaDe), ['dia', 'resumen', 'resumen', 'tratamientos', 'datos']);
  for (const pantalla of ['dia', 'mes', 'evolucion', 'tratamientos', 'datos']) {
    const html = dibujar({ pantalla });
    assert.equal(html.split('class="pestania"').length - 1, 4, pantalla);
    assert.equal(html.split('aria-current="page"').length - 1, pantalla === 'mes' || pantalla === 'evolucion' ? 2 : 1, pantalla);
    assert.ok(html.trimEnd().endsWith('</nav>'), `${pantalla}: la barra va al final`);
  }
});

// ── Lo que queda según las reglas (T-025) ──

/** La tarjeta de tomas, en un renglón. */
const tomasDe = (html) => html.match(/<section class="tarjeta" id="tomas">[\s\S]*?<\/section>/)[0].replace(/\s+/g, ' ');
function conReglas(reglas, tomas = []) {
  let e = estadoVacio();
  for (const [fecha, hora, cantidad = 1] of tomas) e = agregarToma(e, { fecha, hora, medicamento: 'Triptanes', cantidad }).estado;
  return fijarReglas(e, 'triptanes', reglas).estado;
}

test('sin reglas no hay cuentas; con medicamentos de rescate, se dice dónde fijarlas', () => {
  assert.doesNotMatch(tomasDe(dibujar()), /reglas/);
  const e = agregarToma(estadoVacio(), { fecha: HOY, hora: '09:00', medicamento: 'Triptanes' }).estado;
  assert.match(tomasDe(dibujar({ estado: e })), /Si fijás las reglas de cada familia en Tratamientos, vas a ver cuánto queda\./);
  assert.doesNotMatch(dibujar({ estado: e }), /id="disponibles"/);
});

test('hoy, en la tarjeta de tomas: los consumos de hoy y las horas; los días van arriba', () => {
  const e = conReglas({ porDia: 2, diasPorSemana: 3, horasEntreTomas: 4, diasPorMes: 8 },
    [[HOY, '11:30'], ['2026-12-08', null, 2], ['2026-12-01', null]]);
  const html = tomasDe(dibujar({ estado: e }));
  assert.match(html, /Según las reglas que fijaste en Tratamientos:/);
  assert.match(html, /<h3>Triptanes<\/h3>/);
  assert.match(html, /<li><span>Consumos hoy<\/span><strong>quedan 1 de 2<\/strong><\/li>/);
  assert.match(html, /<li><span>4 h entre tomas<\/span><strong>se cumplen a las 15:30<\/strong><\/li>/);
  assert.doesNotMatch(html, /Días en|Días ese mes/, 'no se repiten: están arriba');
});

test('solo las reglas que hay; pasarse se dice sin números negativos ni alarma (regla 6)', () => {
  const e = conReglas({ porDia: 2 }, [[HOY, '08:00', 3]]);
  const html = tomasDe(dibujar({ estado: e }));
  assert.match(html, /<li><span>Consumos hoy<\/span><strong>quedan 0 de 2 · anotadas 3<\/strong><\/li>/);
  assert.doesNotMatch(html, /entre tomas|-1/);
  assert.match(tomasDe(dibujar({ estado: conReglas({ porDia: 2 }, [[HOY, '08:00', 2]]) })), /quedan 0 de 2<\/strong>/);
});

test('las horas en palabras: ya pasaron, mañana, en varios días, sin tomas con hora', () => {
  const horas = (h, tomas, ahora = '14:20') => tomasDe(dibujar({ estado: conReglas({ horasEntreTomas: h }, tomas), ahora }))
    .match(/entre tomas<\/span><strong>([^<]*)</)[1];
  assert.equal(horas(4, [[HOY, '08:00']]), 'ya pasaron');
  assert.equal(horas(12, [[HOY, '13:00']]), 'se cumplen mañana a las 01:00');
  assert.equal(horas(72, [[HOY, '13:00']]), 'se cumplen en 3 días, a las 13:00');
  assert.equal(horas(4, []), 'ninguna toma con hora');
  assert.match(tomasDe(dibujar({ estado: conReglas({ horasEntreTomas: 4 }, [[HOY, null]]) })),
    /Una toma de hoy no tiene hora, y no entra en la cuenta de las horas\./);
});

test('otro día: lo usado ese día, sin "quedan", sin horas y sin la tarjeta de disponibles', () => {
  const e = conReglas({ porDia: 2, diasPorSemana: 4, horasEntreTomas: 4, diasPorMes: 8 }, [['2026-12-05', '09:00'], ['2026-12-03', null, 3]]);
  const pagina = dibujar({ estado: e, fecha: '2026-12-05' });
  const html = tomasDe(pagina);
  assert.match(html, /<li><span>Días en los 7 hasta ese<\/span><strong>2 de 4<\/strong><\/li>/);
  assert.match(html, /<li><span>Días ese mes<\/span><strong>2 de 8<\/strong><\/li>/);
  assert.match(html, /<li><span>Consumos ese día<\/span><strong>1 de 2<\/strong><\/li>/);
  assert.doesNotMatch(html, /quedan|entre tomas/);
  assert.doesNotMatch(pagina, /id="disponibles"/);
});

test('otro día con solo la regla de horas no muestra nada: no hay cuenta que hacer', () => {
  const e = conReglas({ horasEntreTomas: 4 }, [['2026-12-05', '09:00']]);
  const html = tomasDe(dibujar({ estado: e, fecha: '2026-12-05' }));
  assert.doesNotMatch(html, /Según las reglas|<h3>Triptanes/);
  // Con otra familia que sí tiene algo, la de horas sola tampoco aparece.
  const dos = fijarReglas(e, 'analgesicos', { porDia: 3 }).estado;
  const conOtra = tomasDe(dibujar({ estado: dos, fecha: '2026-12-05' }));
  assert.match(conOtra, /Según las reglas[^]*<h3>Analgésicos u otros<\/h3>/);
  assert.doesNotMatch(conOtra, /<h3>Triptanes/);
});


// ── Los días disponibles, arriba del Día (T-029) ──

const disponibles = (html) => (html.match(/<section class="tarjeta disponibles" id="disponibles">[\s\S]*?<\/section>/)?.[0] ?? '').replace(/\s+/g, ' ');

test('hoy, arriba de todo: los días que quedan en los últimos 7 y en el mes, por familia', () => {
  const e = conReglas({ diasPorSemana: 3, diasPorMes: 8 },
    [[HOY, '08:00', 2], ['2026-12-08', null], ['2026-12-08', '20:00'], ['2026-12-01', null], ['2026-11-30', null]]);
  const pagina = dibujar({ estado: e });
  const html = disponibles(pagina);
  assert.match(html, /<h2>Días de rescate disponibles<\/h2>/);
  assert.match(html, /<h3>Triptanes<\/h3>/);
  assert.match(html, /<strong class="cifra">1<\/strong> <span>de 3 días en los últimos 7<\/span>/, 'el 8 y el 11: dos días');
  assert.match(html, /<strong class="cifra">5<\/strong> <span>de 8 días este mes<\/span>/, 'el 1, el 8 y el 11; no el 30 de noviembre');
  assert.ok(pagina.indexOf('id="disponibles"') < pagina.indexOf('Nivel de dolor'), 'va antes que el nivel');
});

test('los disponibles: solo las reglas de días que hay, solo las familias con ellas, y pasarse da 0', () => {
  let e = conReglas({ diasPorMes: 1 }, [['2026-12-02', null], ['2026-12-05', null]]);
  e = fijarReglas(e, 'analgesicos', { porDia: 2, horasEntreTomas: 4 }).estado;
  const html = disponibles(dibujar({ estado: e }));
  assert.match(html, /<strong class="cifra">0<\/strong> <span>de 1 día este mes · anotados 2<\/span>/);
  assert.doesNotMatch(html, /últimos 7|Analgésicos/);
  assert.equal(disponibles(dibujar({ estado: conReglas({ porDia: 2 }) })), '', 'sin reglas de días, no hay tarjeta');
});
