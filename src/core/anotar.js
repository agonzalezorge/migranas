// Lo que pasa cuando el usuario toca algo en el formulario del día (CU-01).
//
// Cada función recibe el estado y lo que se tocó, y devuelve
// `{ ok, estado, aviso }` o `{ ok: false, errores }`, igual que el modelo. La
// pantalla solo dibuja y escucha toques; todo lo que decide qué cambia vive
// acá, sin navegador, para poder probarlo con `node --test`.
//
// `aviso` es un texto para mostrar cuando el toque cambió **algo más** que lo
// que se tocó —por ejemplo, borrar las horas al marcar "sin dolor"—: un cambio
// que el usuario no pidió tiene que decirse.

import { anotarDia } from './modelo.js';
import { SIN_DOLOR } from './escala.js';
import { sumarDias } from './fechas.js';
import { normalizar } from './texto.js';

const rechazo = (errores) => ({ ok: false, errores });

/**
 * Reemplaza el día entero por `dia`. `anotarDia` mezcla con lo que había, y
 * así no se puede sacar un campo como `nivelOriginal`; acá el día se arma
 * completo y se anota sobre un estado sin él.
 */
function reemplazarDia(estado, fecha, dia) {
  const dias = { ...estado.dias };
  delete dias[fecha];
  return anotarDia({ ...estado, dias }, fecha, dia);
}

/**
 * El toque principal: elegir el nivel. Anota el día si no estaba, o lo corrige.
 *
 * - **Sin dolor saca las horas**: un día sin dolor no las lleva (D-016), y el
 *   modelo lo rechazaría. Se avisa, porque se borró algo que no se tocó.
 * - **Corregir un día importado de la escala vieja** saca el nivel original:
 *   ya no es la conversión de aquel número, es lo que el usuario dice ahora.
 */
export function elegirNivel(estado, fecha, nivel) {
  const anterior = estado.dias[fecha];
  if (anterior?.nivel === nivel) return { ok: true, estado, aviso: null };

  const dia = { ...anterior, nivel };
  const avisos = [];
  if (nivel === SIN_DOLOR && 'horaInicio' in dia) {
    avisos.push(`Un día sin dolor no lleva horas: se sacaron (${rango(dia)}).`);
    delete dia.horaInicio;
    delete dia.horaFin;
  }
  if ('nivelOriginal' in dia) {
    avisos.push(`El nivel venía de la escala vieja (${dia.nivelOriginal} de 10); ahora queda el que elegiste.`);
    delete dia.nivelOriginal;
  }

  const resultado = reemplazarDia(estado, fecha, dia);
  if (!resultado.ok) return resultado;
  return { ok: true, estado: resultado.estado, aviso: avisos.length > 0 ? avisos.join(' ') : null };
}

function rango(dia) {
  return dia.horaFin ? `de ${dia.horaInicio} a ${dia.horaFin}` : `desde las ${dia.horaInicio}`;
}

/**
 * Fija o borra una de las dos horas. `valor` vacío la borra.
 *
 * Borrar el inicio borra también el fin, con aviso: un fin sin inicio no se
 * puede guardar (D-016), y dejarlo trabado obligaría a borrar en un orden.
 */
export function fijarHora(estado, fecha, campo, valor) {
  if (campo !== 'horaInicio' && campo !== 'horaFin') return rechazo([`"${campo}" no es una hora del día.`]);
  const dia = estado.dias[fecha];
  if (!dia) return rechazo(['Primero elegí el nivel de dolor.']);

  if (campo === 'horaInicio' && !valor && dia.horaFin) {
    const resultado = anotarDia(estado, fecha, { horaInicio: null, horaFin: null });
    if (!resultado.ok) return resultado;
    return { ok: true, estado: resultado.estado, aviso: `Sin hora de inicio no hay hora de fin: se sacó también la de fin (${dia.horaFin}).` };
  }

  const resultado = anotarDia(estado, fecha, { [campo]: valor });
  if (!resultado.ok) return resultado;
  return { ok: true, estado: resultado.estado, aviso: null };
}

/** Marca o desmarca un síntoma del catálogo en el día. */
export function alternarSintoma(estado, fecha, sintoma) {
  const dia = estado.dias[fecha];
  if (!dia) return rechazo(['Primero elegí el nivel de dolor.']);
  const marcados = dia.sintomas ?? [];
  const estaba = marcados.some((s) => normalizar(s) === normalizar(sintoma));
  const sintomas = estaba ? marcados.filter((s) => normalizar(s) !== normalizar(sintoma)) : [...marcados, sintoma];
  const resultado = anotarDia(estado, fecha, { sintomas });
  if (!resultado.ok) return resultado;
  return { ok: true, estado: resultado.estado, aviso: null };
}

/**
 * Un síntoma escrito a mano: se marca en el día y, si es nuevo, entra al
 * catálogo y queda como botón para siempre. Si ya existía escrito de otra
 * forma, se marca el que estaba (RN-03).
 */
export function escribirSintoma(estado, fecha, texto) {
  const dia = estado.dias[fecha];
  if (!dia) return rechazo(['Primero elegí el nivel de dolor.']);
  if (typeof texto !== 'string' || normalizar(texto) === '') return rechazo(['Escribí el síntoma antes de agregarlo.']);

  const marcados = dia.sintomas ?? [];
  const yaMarcado = marcados.find((s) => normalizar(s) === normalizar(texto));
  if (yaMarcado) return { ok: true, estado, aviso: `"${yaMarcado}" ya estaba marcado.` };

  // `anotarDia` ya recorta el texto y usa la forma del catálogo; acá solo se
  // busca para avisar que se marcó uno que ya estaba escrito de otra forma.
  const delCatalogo = estado.sintomas.find((s) => normalizar(s) === normalizar(texto));
  const resultado = anotarDia(estado, fecha, { sintomas: [...marcados, texto] });
  if (!resultado.ok) return resultado;
  return {
    ok: true,
    estado: resultado.estado,
    aviso: delCatalogo && delCatalogo !== texto.trim() ? `Ya estaba en la lista como "${delCatalogo}": se marcó ese.` : null,
  };
}

/**
 * Los días sin anotar entre el primer día anotado y ayer, del más reciente al
 * más viejo. Antes del primer día anotado no hay registro que completar; hoy
 * no entra porque es el día que ya está en pantalla.
 *
 * Sin tope de días (RN-04): si faltan cuarenta, son cuarenta.
 */
export function diasSinAnotar(estado, hoy) {
  // Sin días anotados, `primero` es `undefined` y la vuelta no arranca.
  const [primero] = Object.keys(estado.dias).sort();
  const faltan = [];
  for (let fecha = sumarDias(hoy, -1); fecha > primero; fecha = sumarDias(fecha, -1)) {
    if (!(fecha in estado.dias)) faltan.push(fecha);
  }
  return faltan;
}
