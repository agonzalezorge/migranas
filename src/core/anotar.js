// Lo que pasa cuando el usuario toca algo en el formulario del día (CU-01).
//
// Cada función recibe el estado y lo que se tocó, y devuelve
// `{ ok, estado, aviso }` o `{ ok: false, errores }`, igual que el modelo. La
// pantalla solo dibuja y escucha toques; todo lo que decide qué cambia vive
// acá, sin navegador, para poder probarlo con `node --test`.
//
// `aviso` es un texto para mostrar cuando el toque cambió **algo más** que lo
// que se tocó —por ejemplo, borrar las horas al marcar el 0—: un cambio
// que el usuario no pidió tiene que decirse.
//
// `deshacer: true` marca los cambios que **sacan algo**: borrar un día, quitar
// una toma, perder las horas. Junto a su aviso, la pantalla ofrece deshacerlo
// (CU-13, D-021). Los demás se corrigen con otro toque.

import {
  anotarDia, borrarDia, agregarToma, borrarToma, describirHorario, buscarMedicamento, nombreDeFamilia, familiaPorNombre,
} from './modelo.js';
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
  if (nivel === SIN_DOLOR && 'horarios' in dia) {
    avisos.push(`Un día con 0 no lleva horas: se sacaron (${horariosEnPalabras(dia)}).`);
    delete dia.horarios;
  }
  if ('nivelOriginal' in dia) {
    avisos.push(`El nivel venía de la escala vieja (${dia.nivelOriginal} de 10); ahora queda el que elegiste.`);
    delete dia.nivelOriginal;
  }

  const resultado = reemplazarDia(estado, fecha, dia);
  if (!resultado.ok) return resultado;
  if (avisos.length === 0) return { ok: true, estado: resultado.estado, aviso: null };
  return { ok: true, estado: resultado.estado, aviso: avisos.join(' '), deshacer: true };
}

/** Los horarios de un día en palabras, para un aviso: "de 08:00 a 10:00 y desde las 20:00". */
function horariosEnPalabras(dia) {
  return dia.horarios.map(describirHorario).join(' y ');
}

/**
 * Fija o borra la hora de inicio o de fin de uno de los horarios del día
 * (T-023). `indice` es su lugar en la lista; **el que sigue al último es uno
 * nuevo**, y nace con la hora de inicio. `valor` vacío la borra.
 *
 * Borrar el inicio quita el horario entero: un fin sin inicio no se puede
 * guardar, y dejarlo trabado obligaría a borrar en un orden. Si tenía fin, se
 * avisa y se puede deshacer, porque se borró algo que no se tocó.
 */
export function fijarHora(estado, fecha, indice, campo, valor) {
  if (campo !== 'inicio' && campo !== 'fin') return rechazo([`"${campo}" no es una hora del día.`]);
  const dia = estado.dias[fecha];
  if (!dia) return rechazo(['Primero elegí el nivel de dolor.']);
  const horarios = dia.horarios ?? [];
  if (!Number.isInteger(indice) || indice < 0 || indice > horarios.length) {
    return rechazo(['Ese horario ya no está. Volvé a mirar el día.']);
  }

  if (indice === horarios.length) {
    // Uno nuevo: sin inicio no hay horario que guardar.
    if (!valor) return { ok: true, estado, aviso: null };
    if (campo === 'fin') return rechazo(['Primero poné la hora en que empezó.']);
    return anotarHorarios(estado, fecha, [...horarios, { inicio: valor }]);
  }

  const horario = horarios[indice];
  if (campo === 'inicio' && !valor) {
    const resultado = anotarHorarios(estado, fecha, horarios.filter((_, i) => i !== indice));
    if (!resultado.ok || !horario.fin) return resultado;
    return {
      ...resultado,
      aviso: `Sin hora de inicio no hay horario: se quitó el de ${horario.inicio} a ${horario.fin}.`,
      deshacer: true,
    };
  }
  // Un fin vacío lo saca `anotarDia`, como cualquier campo vacío.
  const cambiado = { ...horario, [campo]: valor };
  return anotarHorarios(estado, fecha, horarios.map((h, i) => (i === indice ? cambiado : h)));
}

/** Quita un horario entero, con aviso y para poder deshacerlo. */
export function quitarHorario(estado, fecha, indice) {
  const horario = estado.dias[fecha]?.horarios?.[indice];
  if (!horario) return rechazo(['Ese horario ya no está. Volvé a mirar el día.']);
  const resultado = anotarHorarios(estado, fecha, estado.dias[fecha].horarios.filter((_, i) => i !== indice));
  if (!resultado.ok) return resultado;
  return { ...resultado, aviso: `Se quitó el horario ${describirHorario(horario)}.`, deshacer: true };
}

function anotarHorarios(estado, fecha, horarios) {
  const resultado = anotarDia(estado, fecha, { horarios });
  if (!resultado.ok) return resultado;
  return { ok: true, estado: resultado.estado, aviso: null };
}

// Síntomas y etiquetas se marcan igual (D-016, D-028): fichas que se tocan, y
// un campo para escribir una nueva que queda como ficha para siempre. Por eso
// es una sola función para las dos, y no dos copias que se separen.
const TEXTOS = {
  sintomas: { vacio: 'Escribí el síntoma antes de agregarlo.', marcado: 'marcado', ese: 'ese' },
  etiquetas: { vacio: 'Escribí la etiqueta antes de agregarla.', marcado: 'marcada', ese: 'esa' },
};

/** Marca o desmarca una entrada del catálogo (`campo`: 'sintomas' o 'etiquetas') en el día. */
function alternar(estado, fecha, campo, texto) {
  const dia = estado.dias[fecha];
  if (!dia) return rechazo(['Primero elegí el nivel de dolor.']);
  const marcados = dia[campo] ?? [];
  const estaba = marcados.some((s) => normalizar(s) === normalizar(texto));
  const lista = estaba ? marcados.filter((s) => normalizar(s) !== normalizar(texto)) : [...marcados, texto];
  const resultado = anotarDia(estado, fecha, { [campo]: lista });
  if (!resultado.ok) return resultado;
  return { ok: true, estado: resultado.estado, aviso: null };
}

/**
 * Una entrada escrita a mano: se marca en el día y, si es nueva, entra al
 * catálogo y queda como botón para siempre. Si ya existía escrita de otra
 * forma, se marca la que estaba (RN-03).
 */
function escribir(estado, fecha, campo, texto) {
  const dia = estado.dias[fecha];
  if (!dia) return rechazo(['Primero elegí el nivel de dolor.']);
  if (typeof texto !== 'string' || normalizar(texto) === '') return rechazo([TEXTOS[campo].vacio]);

  const marcados = dia[campo] ?? [];
  const yaMarcado = marcados.find((s) => normalizar(s) === normalizar(texto));
  if (yaMarcado) return { ok: true, estado, aviso: `"${yaMarcado}" ya estaba ${TEXTOS[campo].marcado}.` };

  // `anotarDia` ya recorta el texto y usa la forma del catálogo; acá solo se
  // busca para avisar que se marcó uno que ya estaba escrito de otra forma.
  const delCatalogo = estado[campo].find((s) => normalizar(s) === normalizar(texto));
  const resultado = anotarDia(estado, fecha, { [campo]: [...marcados, texto] });
  if (!resultado.ok) return resultado;
  return {
    ok: true,
    estado: resultado.estado,
    aviso: delCatalogo && delCatalogo !== texto.trim() ? `Ya estaba en la lista como "${delCatalogo}": se marcó ${TEXTOS[campo].ese}.` : null,
  };
}

export const alternarSintoma = (estado, fecha, sintoma) => alternar(estado, fecha, 'sintomas', sintoma);
export const escribirSintoma = (estado, fecha, texto) => escribir(estado, fecha, 'sintomas', texto);
export const alternarEtiqueta = (estado, fecha, etiqueta) => alternar(estado, fecha, 'etiquetas', etiqueta);
export const escribirEtiqueta = (estado, fecha, texto) => escribir(estado, fecha, 'etiquetas', texto);

/**
 * Guarda el comentario del día (CU-04), tal cual se escribió. Vacío lo saca, y
 * eso se puede deshacer: puede ser un párrafo borrado de un toque.
 */
export function escribirComentario(estado, fecha, texto) {
  const dia = estado.dias[fecha];
  if (!dia) return rechazo(['Primero elegí el nivel de dolor.']);
  const nuevo = typeof texto === 'string' ? texto : '';
  if (nuevo.trim() === (dia.comentario ?? '').trim()) return { ok: true, estado, aviso: null };
  const resultado = anotarDia(estado, fecha, { comentario: nuevo.trim() });
  if (!resultado.ok) return resultado;
  if (nuevo.trim() === '') return { ok: true, estado: resultado.estado, aviso: 'Se sacó el comentario.', deshacer: true };
  return { ok: true, estado: resultado.estado, aviso: null };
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

// ── Tomas de rescate (CU-02) ─────────────────────────────────────────────────

/**
 * Anota una toma con lo que vino del formulario, que llega como texto: la hora
 * vacía es **sin hora** (RN-10), y la cantidad tiene que ser un entero.
 *
 * El medicamento puede ser uno del catálogo o uno escrito: si es nuevo, entra
 * al catálogo y queda como botón (lo hace el modelo).
 */
export function anotarToma(estado, fecha, { hora, cantidad, medicamento }) {
  const unidades = Number(cantidad);
  // `Number('')` es 0: un campo vacío cae acá por ser menor que 1.
  if (!Number.isInteger(unidades) || unidades < 1) {
    return rechazo([`La cantidad tiene que ser un número entero, de 1 en adelante, y es "${cantidad}".`]);
  }
  if (typeof medicamento !== 'string' || normalizar(medicamento) === '') {
    return rechazo(['Escribí el medicamento, o tocá uno de la lista.']);
  }
  const resultado = agregarToma(estado, { fecha, hora: hora || null, medicamento, cantidad: unidades });
  if (!resultado.ok) return resultado;
  // Un medicamento escrito por primera vez entra al catálogo. Si su nombre no
  // es el de una familia, queda sin familia, y eso se dice ahora: sin familia
  // no suma con las otras marcas en las reglas ni en los totales (T-024).
  if (buscarMedicamento(estado, medicamento) === null) {
    const nuevo = buscarMedicamento(resultado.estado, medicamento);
    const aviso = nuevo.familia === null
      ? `"${nuevo.nombre}" es nuevo en tu lista. Elegí su familia en Tratamientos, así suma con las otras marcas.`
      : `"${nuevo.nombre}" es nuevo en tu lista, en la familia ${nombreDeFamilia(nuevo.familia)}.`;
    return { ok: true, estado: resultado.estado, aviso };
  }
  return { ok: true, estado: resultado.estado, aviso: null };
}

/**
 * Quita una toma, diciendo cuál: quitar algo sin decir qué se quitó deja la
 * duda de si fue la correcta.
 */
export function quitarToma(estado, id) {
  const resultado = borrarToma(estado, id);
  if (!resultado.ok) return resultado;
  return { ok: true, estado: resultado.estado, aviso: `Se quitó la toma: ${describirToma(resultado.toma)}.`, deshacer: true };
}

/**
 * Borra lo anotado de un día: vuelve a quedar **sin anotar**, que no es "sin
 * dolor" (regla 3). Las tomas de ese día no se tocan: dicen qué se tomó, no
 * cuánto dolió, y se quitan una por una.
 *
 * No pide confirmación: se puede deshacer (D-021).
 */
export function borrarLoAnotado(estado, fecha) {
  const dia = estado.dias[fecha];
  const resultado = borrarDia(estado, fecha);
  if (!resultado.ok) return resultado;
  const partes = [`nivel ${dia.nivel}`];
  if (dia.horarios) partes.push(`horas ${horariosEnPalabras(dia)}`);
  if (dia.sintomas) partes.push(`síntomas: ${dia.sintomas.join(', ')}`);
  if (dia.comentario) partes.push('comentario');
  if (dia.etiquetas) partes.push(`etiquetas: ${dia.etiquetas.join(', ')}`);
  const conTomas = estado.tomas.some((t) => t.fecha === fecha) ? ' Las tomas de ese día no se tocaron.' : '';
  return {
    ok: true,
    estado: resultado.estado,
    aviso: `Se borró lo anotado (${partes.join('; ')}). El día vuelve a estar sin anotar.${conTomas}`,
    deshacer: true,
  };
}

/** "09:30 · Remedio A × 2", o "sin hora · Remedio A". */
export function describirToma(toma) {
  return `${toma.hora ?? 'sin hora'} · ${toma.medicamento}${toma.cantidad > 1 ? ` × ${toma.cantidad}` : ''}`;
}

/**
 * Las tomas de un día, por hora. Las que no tienen hora van **al final**: no
 * se sabe cuándo fueron, y ponerlas primero diría que fueron a la medianoche
 * (RN-10). Entre iguales, en el orden en que se anotaron: `sort` es estable,
 * y las tomas están guardadas en ese orden.
 */
export function tomasDelDia(estado, fecha) {
  // "~" va después de cualquier "HH:MM" al comparar texto. Es solo para
  // ordenar: la toma sigue sin hora.
  const clave = (t) => t.hora ?? '~';
  return estado.tomas
    .filter((t) => t.fecha === fecha)
    .sort((a, b) => (clave(a) < clave(b) ? -1 : clave(a) > clave(b) ? 1 : 0));
}

/**
 * Los medicamentos de rescate del catálogo, para los botones.
 *
 * **Sin los que se llaman como una familia** ("Triptanes", "Analgésicos u
 * otro"): son las columnas del Excel, no algo que se toma (T-033, decidido por
 * el usuario el 2026-12-12). Una toma se anota con la marca que se tomó; si la
 * familia no tiene ninguna, se agrega en Tratamientos. Siguen en el catálogo,
 * porque las tomas viejas los nombran.
 */
export function medicamentosDeRescate(estado) {
  return estado.medicamentos
    .filter((m) => m.tipo === 'rescate' && familiaPorNombre(m.nombre) === null)
    .map((m) => m.nombre);
}
