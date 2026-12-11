// El promedio por día de la semana (CU-07): contesta "¿me duele más los
// lunes?".
//
// Es la misma regla que el promedio del mes (RN-02): un 0 anotado suma 0 y
// cuenta; un día sin anotar no existe. Y cada día de la semana viaja con sobre
// cuántos días se calculó, porque un promedio de tres lunes no es uno de
// treinta, y la pantalla lo tiene que decir.
//
// Usa todo el registro: la pregunta es sobre la costumbre de los días, y
// cortar el período a mano dejaría menos días en cada barra.
//
// No toca el navegador (regla 2).

import { diaDeLaSemana } from './fechas.js';
import { SIN_DOLOR } from './escala.js';

/**
 * Siete entradas, de lunes (0) a domingo (6), cada una con
 * `{ dia, anotados, conDolor, promedio }`; `promedio` es `null` si ese día de
 * la semana no tiene nada anotado. Y el período: `desde` y `hasta` (la primera
 * y la última fecha anotadas, o `null`), cuántos días entraron y cuántos de
 * ellos vinieron de la escala vieja.
 *
 * Los días con fecha posterior a `hoy` (solo pueden llegar en un respaldo
 * editado a mano) no entran: todavía no pasaron.
 */
export function promedioPorDiaDeLaSemana(estado, hoy) {
  const dias = Array.from({ length: 7 }, (_, dia) => ({ dia, anotados: 0, conDolor: 0, suma: 0 }));
  const fechas = Object.keys(estado.dias).filter((f) => f <= hoy).sort();
  let convertidos = 0;
  for (const fecha of fechas) {
    const { nivel } = estado.dias[fecha];
    const d = dias[diaDeLaSemana(fecha)];
    d.anotados += 1;
    d.suma += nivel;
    if (nivel !== SIN_DOLOR) d.conDolor += 1;
    if ('nivelOriginal' in estado.dias[fecha]) convertidos += 1;
  }
  return {
    dias: dias.map(({ suma, ...d }) => ({ ...d, promedio: d.anotados === 0 ? null : suma / d.anotados })),
    desde: fechas[0] ?? null,
    hasta: fechas.at(-1) ?? null,
    anotados: fechas.length,
    convertidos,
  };
}
