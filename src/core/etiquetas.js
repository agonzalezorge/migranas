// Cruzar etiquetas con el dolor (CU-10): para cada etiqueta, cómo fueron los
// días que la tienen y cómo fueron los demás.
//
// Son dos promedios puestos uno al lado del otro, cada uno con sobre cuántos
// días se calculó (RN-02). **No dicen que la etiqueta cause nada** (RN-05):
// una noche mala puede venir por el dolor, y no al revés. La app pone los
// números; qué significan se habla en la consulta.
//
// Se compara contra **los demás días anotados**, no contra todos: un día sin
// anotar no tiene nivel, y no entra en ningún promedio (regla 3).
//
// No toca el navegador (regla 2).

import { SIN_DOLOR } from './escala.js';
import { normalizar } from './texto.js';

const vacio = () => ({ anotados: 0, conDolor: 0, suma: 0 });
const cerrar = ({ suma, ...g }) => ({ ...g, promedio: g.anotados === 0 ? null : suma / g.anotados });

/**
 * Una entrada por etiqueta usada en algún día: `{ etiqueta, con, sin }`, donde
 * `con` y `sin` son `{ anotados, conDolor, promedio }`. Ordenadas por cuántos
 * días la tienen, de más a menos, y después por nombre. Una etiqueta del
 * catálogo que ningún día usa no aparece: no hay nada que cruzar.
 *
 * Los días con fecha posterior a `hoy` (de un respaldo editado a mano) no
 * entran.
 */
export function cruceDeEtiquetas(estado, hoy) {
  const dias = Object.entries(estado.dias).filter(([fecha]) => fecha <= hoy).map(([, dia]) => dia);
  const nombres = new Map(estado.etiquetas.map((e) => [normalizar(e), e]));
  const usadas = new Map();
  for (const dia of dias) {
    for (const e of dia.etiquetas ?? []) {
      const clave = normalizar(e);
      if (!usadas.has(clave)) usadas.set(clave, { etiqueta: nombres.get(clave) ?? e, con: vacio(), sin: vacio() });
    }
  }
  for (const dia of dias) {
    const suyas = new Set((dia.etiquetas ?? []).map(normalizar));
    for (const [clave, cruce] of usadas) {
      const lado = suyas.has(clave) ? cruce.con : cruce.sin;
      lado.anotados += 1;
      lado.suma += dia.nivel;
      if (dia.nivel !== SIN_DOLOR) lado.conDolor += 1;
    }
  }
  return [...usadas.values()]
    .map((c) => ({ etiqueta: c.etiqueta, con: cerrar(c.con), sin: cerrar(c.sin) }))
    .sort((a, b) => b.con.anotados - a.con.anotados || a.etiqueta.localeCompare(b.etiqueta, 'es'));
}
