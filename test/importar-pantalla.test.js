// La sección para importar el Excel, como texto. Datos inventados (RN-09).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { dibujarImportacion } from '../src/ui/pantallas/importar.js';
import { interpretarLibro } from '../src/core/importar.js';
import { estadoVacio, anotarDia, agregarToma } from '../src/core/modelo.js';
import { hojaDeMes, hojaLeida } from './ayuda-xlsx.js';

const HOY = '2026-12-11';
const leer = (...hojas) => interpretarLibro(hojas.map(hojaLeida), HOY);
const dibujar = (cambios = {}) => dibujarImportacion({ estado: estadoVacio(), importacion: null, editable: true, ...cambios });
const previa = (interpretado, estado = estadoVacio()) => dibujar({ estado, importacion: { nombre: 'migrañas.xlsx', interpretado } });
const sinEspacios = (html) => html.replace(/\s+/g, ' ');

test('sin archivo elegido: explica para qué es y deja elegir un .xlsx', () => {
  const html = dibujar();
  assert.match(html, /<section class="tarjeta importar" id="importar">/);
  assert.match(html, /una sola vez/);
  assert.match(html, /<input type="file" accept="\.xlsx,[^"]*"\s+data-cambio="excel" class="oculto">/);
  assert.match(dibujar({ editable: false }), /class="boton secundario apagado"[\s\S]*class="oculto" disabled>/);
});

test('después de importar, dice cuándo se convirtió la escala', () => {
  const html = dibujar({ estado: { ...estadoVacio(), recodificadoEl: '2026-12-10' } });
  assert.match(sinEspacios(html), /Ya importaste el Excel el jueves 10 de diciembre de 2026\. Los días de antes de diciembre se convirtieron/);
});

test('un archivo que no se pudo abrir muestra el motivo y deja cerrar', () => {
  const html = dibujar({ importacion: { nombre: 'x<y>.xlsx', error: 'No es un .xlsx.' } });
  assert.match(html, /role="alert"/);
  assert.match(html, /<strong>x&lt;y&gt;\.xlsx<\/strong>: No es un \.xlsx\./);
  assert.match(html, /data-accion="cancelar-importacion">Cerrar/);
  assert.doesNotMatch(html, /confirmar-importacion/);
});

test('un libro en el que no se pudo leer ninguna hoja no es "nada nuevo": es otro archivo', () => {
  const html = previa(leer({ nombre: 'Hoja1', filas: [['a']] }));
  assert.match(sinEspacios(html), /no parece el Excel de las migrañas/);
  assert.match(html, /La hoja &quot;Hoja1&quot; no es el nombre de un mes/);
  assert.doesNotMatch(html, /confirmar-importacion/);
});

test('la previa dice cuántos días y tomas entran, y de qué fecha a qué fecha', () => {
  const html = sinEspacios(previa(leer(hojaDeMes(6, { 2: { d: 7, e: 2 } }), hojaDeMes(12, { 1: { d: 3 } }))));
  assert.match(html, /<h3>migrañas\.xlsx<\/h3>/);
  assert.match(html, /Entran <strong>2 días anotados<\/strong> y <strong>2 tomas<\/strong> de rescate, sin hora porque el Excel no la tenía, del mar 2\/6 al mar 1\/12\./);
  assert.match(html, /data-accion="confirmar-importacion">Importar</);
  assert.match(html, /data-accion="bajar-respaldo">Bajar un respaldo antes</);
  assert.match(html, /queda apartado antes de importar/);
});

test('en singular, y sin tomas no las menciona', () => {
  const html = sinEspacios(previa(leer(hojaDeMes(12, { 1: { d: 3 } }))));
  assert.match(html, /Entran <strong>1 día anotado<\/strong>, del mar 1\/12 al mar 1\/12\./);
  assert.doesNotMatch(html, /recodificacion/, 'sin días viejos no hay tabla');
});

test('la tabla de la recodificación, con cuántos días caen en cada tramo', () => {
  const html = sinEspacios(previa(leer(hojaDeMes(6, { 1: { d: 1 }, 2: { d: 2 }, 3: { d: 3 }, 4: { d: 3 }, 5: { d: 9 } }))));
  assert.match(html, /<caption>Antes de diciembre: de la escala 1 a 10 a la de 1 a 5<\/caption>/);
  assert.match(html, /<tr><td>1<\/td><td>1<\/td><td>1<\/td><\/tr>/);
  assert.match(html, /<tr><td>2, 3<\/td><td>2<\/td><td>3 <span class="suave">\(1 con 2, 2 con 3\)<\/span><\/td><\/tr>/);
  assert.match(html, /<tr><td>4, 5<\/td><td>3<\/td><td>0<\/td><\/tr>/, 'un tramo vacío va con 0 y sin detalle');
  assert.match(html, /<tr><td>8, 9, 10<\/td><td>5<\/td><td>1 <span class="suave">\(0 con 8, 1 con 9, 0 con 10\)<\/span><\/td><\/tr>/);
  assert.match(html, /El 1 viejo es dolor leve: queda en 1, no en 0/);
});

test('los días de diciembre se cuentan aparte, sin convertir', () => {
  const html = sinEspacios(previa(leer(hojaDeMes(12, { 1: { d: 0 }, 2: { d: 4 }, 3: { d: 4 } }))));
  assert.match(html, /Desde diciembre ya se anotaba de 1 a 5, y entran sin convertir 3 días \(nivel 0: 1 · nivel 4: 2\)\./);
  const uno = sinEspacios(previa(leer(hojaDeMes(12, { 1: { d: 2 } }))));
  assert.match(uno, /y entra sin convertir 1 día \(nivel 2: 1\)\./);
});

test('las tomas por categoría, y los comentarios', () => {
  const html = sinEspacios(previa(leer(hojaDeMes(6, { 1: { d: 3, e: 2, h: 'a' }, 2: { d: 3, f: 1, h: 'b' } }))));
  assert.match(html, /<li>Antiinflamatorios: 2 tomas en 1 día, en la familia Antiinflamatorios<\/li>/);
  assert.match(html, /<li>Triptanes: 1 toma en 1 día, en la familia Triptanes<\/li>/);
  assert.match(html, /2 comentarios entran tal cual/);
  assert.match(sinEspacios(previa(leer(hojaDeMes(6, { 1: { d: 3, h: 'a' } })))), /1 comentario entra tal cual/);
});

test('lo que ya está en la app se nombra, fecha por fecha', () => {
  let e = anotarDia(estadoVacio(), '2026-12-01', { nivel: 2 }).estado;
  e = agregarToma(e, { fecha: '2026-12-02', hora: '10:00', medicamento: 'Remedio A' }).estado;
  const html = sinEspacios(previa(leer(hojaDeMes(12, { 1: { d: 5 }, 2: { d: 3, e: 2 }, 3: { d: 1 } })), e));
  assert.match(html, /1 día ya está anotado en la app y se deja como está:<\/p> <p class="fechas-sueltas">mar 1\/12<\/p>/);
  assert.match(html, /Un día ya tiene tomas anotadas en la app; las del Excel para ese día no entran, para no contarlas dos veces:<\/p> <p class="fechas-sueltas">mié 2\/12<\/p>/);

  e = anotarDia(e, '2026-12-03', { nivel: 2 }).estado;
  e = agregarToma(e, { fecha: '2026-12-03', hora: '10:00', medicamento: 'Remedio A' }).estado;
  const varios = sinEspacios(previa(leer(hojaDeMes(12, { 1: { d: 5 }, 2: { d: 3, e: 2 }, 3: { d: 1, e: 1 }, 4: { d: 1 } })), e));
  assert.match(varios, /2 días ya están anotados en la app y se dejan como están:<\/p> <p class="fechas-sueltas">mar 1\/12 · jue 3\/12<\/p>/);
  assert.match(varios, /2 días ya tienen tomas anotadas en la app; las del Excel para esos días no entran/);
});

test('muchas fechas van en un desplegable, todas', () => {
  const dias = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 1, { d: 3 }]));
  let e = estadoVacio();
  for (let d = 1; d <= 11; d += 1) e = anotarDia(e, `2026-12-${String(d).padStart(2, '0')}`, { nivel: 1 }).estado;
  const html = sinEspacios(previa(leer(hojaDeMes(12, dias)), e));
  assert.match(html, /<details class="fechas"><summary>Ver las 11 fechas<\/summary><p class="fechas-sueltas">mar 1\/12 · [^<]* · vie 11\/12<\/p><\/details>/);
  assert.equal((html.match(/ · /g) ?? []).length, 10, 'están las once');
  e = anotarDia(estadoVacio(), '2026-12-01', { nivel: 1 }).estado;
  for (let d = 2; d <= 10; d += 1) e = anotarDia(e, `2026-12-${String(d).padStart(2, '0')}`, { nivel: 1 }).estado;
  assert.doesNotMatch(sinEspacios(previa(leer(hojaDeMes(12, dias)), e)), /<details/, 'diez van sueltas');
});

test('si no hay nada nuevo, lo dice y no ofrece importar', () => {
  const e = anotarDia(estadoVacio(), '2026-12-01', { nivel: 2 }).estado;
  const html = sinEspacios(previa(leer(hojaDeMes(12, { 1: { d: 5 } })), e));
  assert.match(html, /<strong>No hay nada nuevo para importar<\/strong>/);
  assert.doesNotMatch(html, /confirmar-importacion|bajar-respaldo|queda apartado/);
  assert.match(html, /data-accion="cancelar-importacion">Cerrar</);
});

test('el contraste con el pie del Excel: coincide, o se dice qué no', () => {
  const bien = sinEspacios(previa(leer(hojaDeMes(6, { 1: { d: 3 } }), hojaDeMes(7, { 1: { d: 3 } }))));
  assert.match(bien, /Coincide con las filas de resumen del Excel en las 2 hojas/);
  assert.match(sinEspacios(previa(leer(hojaDeMes(6, { 1: { d: 3 } })))), /en la hoja: el promedio/);

  const mal = previa(leer(hojaDeMes(6, { 1: { d: 3 } }, { pie: { promedio: 9 } })));
  assert.match(mal, /class="mensaje mensaje-error" role="alert"/);
  assert.match(sinEspacios(mal), /no coincide con el resumen del propio Excel/);
  assert.match(mal, /<li>Junio: el promedio del Excel es 9 y el de lo leído es 3\.<\/li>/);
  assert.doesNotMatch(mal, /Coincide con/);
});

test('las filas descartadas y los avisos se nombran todos', () => {
  const r = leer(hojaDeMes(6, { 1: { d: 3, semana: 'Martes' }, 2: { d: 3, semana: 'Lunes' }, 3: { h: 'x' } }), { nombre: 'Otra', filas: [] });
  const html = sinEspacios(previa(r));
  assert.match(html, /<strong>2 filas no se pudieron leer y no entran:<\/strong>/);
  assert.match(html, /<li>Junio, fila 2: dice &quot;Martes&quot;, pero el 1\/6\/2026 fue lunes\.<\/li>/);
  assert.match(html, /<li>Junio, fila 4: el comentario no entra/);
  assert.match(html, /<li>La hoja &quot;Otra&quot; no es el nombre de un mes y no se leyó\.<\/li>/);
  const una = sinEspacios(previa(leer(hojaDeMes(6, { 1: { d: 3, semana: 'Martes' }, 2: { d: 3 } }))));
  assert.match(una, /<strong>Una fila no se pudo leer y no entra:<\/strong>/);
});

test('el mensaje de la sección va adentro de la sección', () => {
  assert.match(dibujar({ mensaje: { tipo: 'aviso', texto: 'Hecho.' } }), /<p class="mensaje mensaje-aviso" role="status">Hecho\.<\/p>/);
  assert.match(dibujar({ mensaje: { tipo: 'error', texto: 'No.' } }), /role="alert">No\./);
});

test('después de importar, el aviso trae "Deshacer" en la misma sección', () => {
  const html = dibujar({ mensaje: { tipo: 'aviso', texto: 'Se importaron 2 días.', deshacer: true } });
  assert.match(html, /<div class="mensaje mensaje-aviso con-deshacer" role="status">\s*<p>Se importaron 2 días\.<\/p>\s*<button type="button" class="secundario chico" data-accion="deshacer">Deshacer<\/button>/);
});

test('lo que no hay no se menciona: ni tramos vacíos, ni listas vacías', () => {
  const html = sinEspacios(previa(leer(hojaDeMes(6, { 1: { d: 3 } }))));
  for (const nada of [/Desde diciembre/, /Las tomas entran/, /comentario/, /ya está anotado|ya están anotados/,
    /ya tiene tomas|ya tienen tomas/, /no se pudo leer|no se pudieron leer/, /class="incidencias"/]) {
    assert.doesNotMatch(html, nada);
  }
});
