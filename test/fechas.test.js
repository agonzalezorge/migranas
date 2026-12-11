// Las fechas son el campo que más se rompe (PLAN, T-009). Estos tests fijan las
// tres trampas que más cuestan: la zona horaria, el día que no existe y el
// orden de la semana.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import {
  fechaLocalISO, partesDeFecha, diaDeLaSemana, formatearFechaLarga, sumarDias, esFecha,
} from '../src/core/fechas.js';

test('a las 23:30 en una zona tres horas atrás de UTC, hoy sigue siendo hoy', async () => {
  // El instante es el 1 de enero de 2027 a las 02:30 en UTC, que en esa zona es
  // el 31 de diciembre de 2026 a las 23:30. `toISOString()` diría otro día,
  // otro mes y otro año: se elige Año Nuevo para que se equivoquen los tres.
  // Se corre en otro proceso porque la zona horaria se fija al arrancar Node.
  // `Etc/GMT+3` es UTC-3: en esa notación el signo va al revés.
  const codigo = `
    import('${new URL('../src/core/fechas.js', import.meta.url)}').then(({ fechaLocalISO }) => {
      const instante = new Date(Date.UTC(2027, 0, 1, 2, 30));
      console.log(JSON.stringify([fechaLocalISO(instante), instante.toISOString().slice(0, 10)]));
    });`;
  const { stdout } = await promisify(execFile)(
    process.execPath, ['--input-type=module', '-e', codigo],
    { env: { ...process.env, TZ: 'Etc/GMT+3' } },
  );

  const [local, utc] = JSON.parse(stdout);
  assert.equal(local, '2026-12-31');
  assert.equal(utc, '2027-01-01', 'si esto falla, el test ya no está mostrando la trampa');
});

test('la fecha local se escribe con ceros a la izquierda', () => {
  assert.equal(fechaLocalISO(new Date(2026, 0, 5)), '2026-01-05');
});

test('una fecha que existe se lee en sus partes', () => {
  assert.deepEqual(partesDeFecha('2026-12-11'), { anio: 2026, mes: 12, dia: 11 });
  assert.deepEqual(partesDeFecha('2028-02-29'), { anio: 2028, mes: 2, dia: 29 });
});

test('una fecha que no existe se rechaza, en vez de correrse al mes siguiente', () => {
  for (const mala of ['2026-02-29', '2026-02-30', '2026-04-31', '2026-13-01', '2026-00-10', '2026-12-00']) {
    assert.throws(() => partesDeFecha(mala), /no es una fecha que exista/, mala);
  }
});

test('un texto que no tiene forma de fecha se rechaza diciendo cuál era', () => {
  for (const mala of ['11/12/2026', '2026-12-1', '', 'hoy', '2026-12-11T10:00', undefined]) {
    assert.throws(() => partesDeFecha(mala), /no es una fecha AAAA-MM-DD/, String(mala));
  }
});

test('el día de la semana va de lunes = 0 a domingo = 6', () => {
  // Del lunes 7 al domingo 13 de diciembre de 2026.
  const semana = ['07', '08', '09', '10', '11', '12', '13'].map((d) => diaDeLaSemana(`2026-12-${d}`));
  assert.deepEqual(semana, [0, 1, 2, 3, 4, 5, 6]);
});

test('el día de la semana no depende de la zona horaria del dispositivo', async () => {
  // Una fecha de calendario no es un instante: en Tokio y en Honolulu el 11 de
  // diciembre de 2026 es viernes.
  for (const zona of ['Etc/GMT-14', 'Etc/GMT+12']) {
    const codigo = `
      import('${new URL('../src/core/fechas.js', import.meta.url)}').then(({ diaDeLaSemana }) => {
        console.log(diaDeLaSemana('2026-12-11'));
      });`;
    const { stdout } = await promisify(execFile)(
      process.execPath, ['--input-type=module', '-e', codigo],
      { env: { ...process.env, TZ: zona } },
    );
    assert.equal(stdout.trim(), '4', zona);
  }
});

test('la fecha larga se escribe en español, con setiembre', () => {
  assert.equal(formatearFechaLarga('2026-12-11'), 'viernes 11 de diciembre de 2026');
  assert.equal(formatearFechaLarga('2026-09-06'), 'domingo 6 de setiembre de 2026');
  assert.equal(formatearFechaLarga('2026-06-01'), 'lunes 1 de junio de 2026');
});

test('sumar días cruza meses, años y febreros', () => {
  assert.equal(sumarDias('2026-12-01', -1), '2026-11-30');
  assert.equal(sumarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(sumarDias('2028-02-28', 1), '2028-02-29');
  assert.equal(sumarDias('2026-02-28', 1), '2026-03-01');
  assert.equal(sumarDias('2026-06-15', 0), '2026-06-15');
  assert.equal(sumarDias('2026-06-15', 30), '2026-07-15');
});

test('sumar días tampoco depende de la zona horaria', async () => {
  // Un día de 23 horas por un cambio de hora no puede comerse una fecha.
  const codigo = `
    import('${new URL('../src/core/fechas.js', import.meta.url)}').then(({ sumarDias }) => {
      console.log(sumarDias('2026-03-31', -1), sumarDias('2026-10-03', 1));
    });`;
  for (const zona of ['Etc/GMT-14', 'Etc/GMT+12', 'Europe/Madrid', 'America/Santiago']) {
    const { stdout } = await promisify(execFile)(
      process.execPath, ['--input-type=module', '-e', codigo],
      { env: { ...process.env, TZ: zona } },
    );
    assert.equal(stdout.trim(), '2026-03-30 2026-10-04', zona);
  }
});

test('esFecha dice sí o no, sin lanzar', () => {
  assert.equal(esFecha('2026-12-11'), true);
  for (const mala of ['2026-02-30', 'hoy', '', null, undefined, 20261211]) assert.equal(esFecha(mala), false, String(mala));
});

test('la fecha corta lleva el día de la semana abreviado, el día y el mes', async () => {
  const { formatearFechaCorta } = await import('../src/core/fechas.js');
  assert.equal(formatearFechaCorta('2026-12-09'), 'mié 9/12');
  assert.equal(formatearFechaCorta('2026-12-13'), 'dom 13/12');
  assert.equal(formatearFechaCorta('2027-01-04'), 'lun 4/1');
});

test('los días entre dos fechas cruzan meses, años y cambios de hora', async () => {
  const { diasEntre } = await import('../src/core/fechas.js');
  assert.equal(diasEntre('2026-12-11', '2026-12-11'), 0);
  assert.equal(diasEntre('2026-12-10', '2026-12-11'), 1);
  assert.equal(diasEntre('2026-12-11', '2026-12-10'), -1);
  assert.equal(diasEntre('2025-12-31', '2026-01-01'), 1);
  assert.equal(diasEntre('2024-02-28', '2024-03-01'), 2);
  assert.equal(diasEntre('2026-03-01', '2026-11-01'), 245);
});
