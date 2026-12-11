// La rejilla (CU-15): todos los meses juntos, alineados por día de la semana.
//
// Siete bloques, de lunes a domingo. Dentro de cada bloque, una fila por
// "el 1.º lunes del mes", "el 2.º lunes", … hasta el 5.º; cada mes es una
// columna. Así los lunes de todos los meses forman un rectángulo, y si ese
// rectángulo es más oscuro que los demás se ve sin leer un número.
//
// Cada celda es una de cinco cosas, y ninguna se confunde con otra (regla 3):
// `con dolor` y `sin dolor` (llevan su nivel), `sin anotar` (no hay registro),
// `futuro` (todavía no pasó: no se puede anotar, así que no es un hueco del
// registro) y `no existe` (ese mes no tuvo un 5.º lunes: no es que no se
// anotó, es que no hubo).
//
// Al pie de cada bloque, el promedio de ese día de la semana en cada mes, con
// la regla de siempre (RN-02): un 0 cuenta, un día sin anotar no existe.
//
// No toca el navegador (regla 2).

import { diaDeLaSemana } from './fechas.js';
import { SIN_DOLOR } from './escala.js';
import { fechasDelMes } from './mes.js';
import { mesesConRegistro } from './evolucion.js';

/** Las fechas del mes que caen en ese día de la semana (0 = lunes), en orden. */
export function fechasDelDiaEnElMes(mes, dia) {
  return fechasDelMes(mes).filter((fecha) => diaDeLaSemana(fecha) === dia);
}

function queHuboEseDia(estado, fecha, hoy) {
  if (fecha > hoy) return { tipo: 'futuro', fecha };
  const dia = estado.dias[fecha];
  if (!dia) return { tipo: 'sin anotar', fecha };
  return { tipo: dia.nivel === SIN_DOLOR ? 'sin dolor' : 'con dolor', fecha, nivel: dia.nivel };
}

/**
 * `{ meses, bloques }`. `meses` va del primero con algo anotado al de `hoy`
 * (la misma serie que la evolución). Cada bloque es
 * `{ dia, filas: [{ orden, celdas }], pie: [{ anotados, promedio }] }`, con una
 * celda y una entrada del pie por mes. Un bloque tiene tantas filas como el mes
 * que más veces tuvo ese día (cuatro o cinco): una fila que en ningún mes
 * existió sería una fila entera tachada que no dice nada.
 */
export function rejilla(estado, hoy) {
  const meses = mesesConRegistro(estado, hoy);
  const bloques = Array.from({ length: 7 }, (_, dia) => {
    const columnas = meses.map((mes) => fechasDelDiaEnElMes(mes, dia).map((fecha) => queHuboEseDia(estado, fecha, hoy)));
    const largo = Math.max(0, ...columnas.map((c) => c.length));
    const filas = Array.from({ length: largo }, (_, i) => ({
      orden: i + 1,
      celdas: columnas.map((c) => c[i] ?? { tipo: 'no existe' }),
    }));
    const pie = columnas.map((c) => {
      const anotados = c.filter((x) => x.nivel !== undefined);
      const suma = anotados.reduce((total, x) => total + x.nivel, 0);
      return { anotados: anotados.length, promedio: anotados.length === 0 ? null : suma / anotados.length };
    });
    return { dia, filas, pie };
  });
  return { meses, bloques };
}
