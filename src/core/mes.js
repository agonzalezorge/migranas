// Las cuentas de un mes (CU-05): qué pasó cada día y el resumen.
//
// Acá vive la regla más importante del proyecto (RN-02): **un día sin anotar
// no es un día sin dolor**. En el promedio, un 0 anotado suma 0 y cuenta en el
// denominador; un día sin anotar no entra en ninguno de los dos. Y todo
// promedio viaja con sobre cuántos días se calculó y cuántos faltan, para que
// ninguna pantalla pueda mostrarlo sin decirlo.
//
// No toca el navegador (regla 2): recibe el estado y devuelve números.

import { sumarDias, diaDeLaSemana, esFecha } from './fechas.js';
import { SIN_DOLOR, contarGrupos } from './escala.js';

/** `AAAA-MM` de una fecha. */
export const mesDe = (fecha) => fecha.slice(0, 7);

/** El mes siguiente (`n` = 1) o anterior (`n` = -1), como `AAAA-MM`. */
export function moverMes(mes, n) {
  const [anio, numero] = mes.split('-').map(Number);
  const total = anio * 12 + (numero - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** ¿Es un mes `AAAA-MM` que existe? */
export const esMes = (mes) => esFecha(`${mes}-01`);

/** Todas las fechas del mes, del 1 al último. */
export function fechasDelMes(mes) {
  const fechas = [];
  for (let fecha = `${mes}-01`; mesDe(fecha) === mes; fecha = sumarDias(fecha, 1)) fechas.push(fecha);
  return fechas;
}

/**
 * El mes, día por día, y su resumen.
 *
 * Cada día es uno de cuatro: `con dolor`, `sin dolor`, `sin anotar` o
 * `futuro`. Los días que todavía no pasaron no son "sin anotar": no se pueden
 * anotar, y contarlos como faltantes diría que un mes en curso está peor
 * registrado de lo que está.
 *
 * `promedio` es `null` si no hay ningún día anotado: un promedio de nada no es
 * 0, es que no hay promedio.
 */
export function resumenDelMes(estado, mes, hoy) {
  const conTomas = new Set(estado.tomas.map((t) => t.fecha));
  const dias = fechasDelMes(mes).map((fecha) => {
    const dia = estado.dias[fecha];
    const base = { fecha, conTomas: conTomas.has(fecha) };
    if (fecha > hoy) return { ...base, tipo: 'futuro' };
    if (!dia) return { ...base, tipo: 'sin anotar' };
    const tipo = dia.nivel === SIN_DOLOR ? 'sin dolor' : 'con dolor';
    return { ...base, tipo, nivel: dia.nivel, convertido: 'nivelOriginal' in dia };
  });

  const anotados = dias.filter((d) => d.nivel !== undefined);
  const suma = anotados.reduce((total, d) => total + d.nivel, 0);
  const contar = (tipo) => dias.filter((d) => d.tipo === tipo).length;
  const sinAnotar = contar('sin anotar');
  const futuros = contar('futuro');

  return {
    mes,
    dias,
    anotados: anotados.length,
    // Los anotados, por grupo respecto del umbral de 3 (D-032).
    grupos: contarGrupos(anotados.map((d) => d.nivel)),
    sinAnotar,
    // Los días que vinieron de la escala vieja (RN-08): el promedio de un mes
    // así es de números convertidos, y la pantalla lo tiene que decir.
    convertidos: anotados.filter((d) => d.convertido).length,
    recodificadoEl: estado.recodificadoEl ?? null,
    promedio: anotados.length === 0 ? null : suma / anotados.length,
    // Completo: ya terminó y no le falta ningún día. Un mes en curso o con
    // huecos se marca como incompleto (RN-02).
    completo: futuros === 0 && sinAnotar === 0,
    enCurso: futuros > 0 && dias[0].fecha <= hoy,
    // Cuántos casilleros vacíos van antes del 1, con la semana empezando el
    // lunes (como la rejilla, CU-15).
    corrimiento: diaDeLaSemana(`${mes}-01`),
  };
}

/**
 * Un número con un decimal y coma, como se escribe en castellano: "2,4".
 *
 * Se redondea antes de `toFixed`, que solo no alcanza: 29/20 es 1,45, pero en
 * binario se guarda como 1,4499…, y `toFixed(1)` lo muestra "1,4".
 */
export function formatearDecimal(numero) {
  return (Math.round(numero * 10) / 10).toFixed(1).replace('.', ',');
}
