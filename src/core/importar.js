// Importar el Excel viejo — T-009, CU-12, PRODUCTO §10.
//
// Es la única carga masiva del proyecto y **recodifica** datos (RN-08). Por eso
// va en tres pasos que no se mezclan:
//
//   1. `interpretarLibro`: de celdas a filas con sentido. Cada fila se revisa
//      sola; una ilegible se descarta **con su nombre y su motivo**, y las demás
//      siguen (L-008). Acá todavía no se mira lo que hay en la app.
//   2. `planDeImportacion`: qué de todo eso entraría en la app tal como está
//      ahora, y los números para la previa. No cambia nada.
//   3. `aplicarImportacion`: recién acá se escribe, y por las mismas funciones
//      del modelo que usa la pantalla del día, con sus mismas validaciones.
//
// El paso 2 se vuelve a calcular cada vez que se dibuja la previa, y el 3 sale
// del mismo cálculo: si mientras la previa está abierta se anota un día, lo que
// se confirma es lo que se ve, no una foto vieja.
//
// Este archivo no toca el navegador (regla 2): recibe las hojas ya leídas por
// `datos/libro.js`.

import { esFecha, diaDeLaSemana, formatearFechaNumerica } from './fechas.js';
import { esNivel, esEscalaVieja, recodificar } from './escala.js';
import { normalizar } from './texto.js';
import { anotarDia, agregarToma, buscarMedicamento, fijarFamilia } from './modelo.js';

/**
 * El año de todas las hojas. El Excel no tiene columna de año (PRODUCTO §10):
 * se anotó de mayo a diciembre de 2026, y el día de la semana escrito en cada
 * fila es lo que confirma que el año es este y no otro.
 */
export const ANIO_DEL_EXCEL = 2026;

/** Los meses por su nombre normalizado. Setiembre se escribe de las dos formas. */
const MESES_DE_HOJA = new Map([
  ['enero', 1], ['febrero', 2], ['marzo', 3], ['abril', 4], ['mayo', 5], ['junio', 6],
  ['julio', 7], ['agosto', 8], ['setiembre', 9], ['septiembre', 9], ['octubre', 10],
  ['noviembre', 11], ['diciembre', 12],
]);

const DIAS_DE_LA_SEMANA = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];

/** Las columnas de medicamentos: cada una es una categoría de rescate. */
const COLUMNAS_DE_TOMAS = ['E', 'F', 'G'];

/**
 * La familia de cada columna, en el mismo orden (T-024). Va por la posición y
 * no por lo que dice el encabezado: el encabezado se puede haber escrito de
 * otra forma en alguna hoja, y la columna sigue siendo la misma.
 */
const FAMILIA_DE_COLUMNA = ['antiinflamatorios', 'triptanes', 'analgesicos'];

/** Las filas del pie de cada hoja, por lo que dice su columna B. */
const PIE = { promedio: 'promedio', 'total dias': 'dias', 'total consumos': 'consumos' };

/** Los tramos de la recodificación, para mostrar la tabla de §7 con sus conteos. */
export const TRAMOS = [[1], [2, 3], [4, 5], [6, 7], [8, 9, 10]];

const texto = (valor) => (valor === undefined || valor === null ? '' : String(valor).trim());

/**
 * Un entero escrito en una celda, o `null` si no lo es. Acepta el número
 * guardado como texto (`'7`), que en Excel pasa sin que nadie lo note; no
 * acepta `7,5` ni `siete`.
 */
function entero(valor) {
  if (typeof valor === 'number') return Number.isInteger(valor) ? valor : null;
  if (typeof valor === 'string' && /^\s*\d+\s*$/.test(valor)) return Number(valor);
  return null;
}

// ── 1. De celdas a filas ─────────────────────────────────────────────────────

/**
 * Lee las hojas de un libro y devuelve lo que se entendió:
 *
 *   {
 *     filas:       [{ hoja, fila, fecha, nivel, cantidades, tomas: [{ medicamento, cantidad }], comentario }],
 *     descartadas: [{ hoja, fila, motivo }],
 *     avisos:      [texto],
 *     contraste:   [{ hoja, diferencias: [texto] }],
 *     hojasLeidas: número,
 *     familias:    { nombre de columna: familia },
 *   }
 *
 * `nivel` es el número **tal como se anotó**, sin recodificar, o `null` si la
 * celda estaba vacía: un blanco es un día sin anotar, nunca un cero (RN-02).
 */
export function interpretarLibro(hojas, hoy) {
  const resultado = { filas: [], descartadas: [], avisos: [], contraste: [], hojasLeidas: 0, familias: {} };
  const vistas = new Map();

  for (const hoja of hojas) {
    const mes = MESES_DE_HOJA.get(normalizar(hoja.nombre));
    if (mes === undefined) {
      resultado.avisos.push(`La hoja "${hoja.nombre}" no es el nombre de un mes y no se leyó.`);
      continue;
    }

    const encabezado = hoja.filas.get(1) ?? new Map();
    const problema = problemaDeEncabezado(encabezado);
    if (problema) {
      resultado.avisos.push(`La hoja "${hoja.nombre}" no se leyó: ${problema}`);
      continue;
    }
    resultado.hojasLeidas += 1;

    const medicamentos = COLUMNAS_DE_TOMAS.map((c) => texto(encabezado.get(c)));
    for (const [i, nombre] of medicamentos.entries()) resultado.familias[nombre] = FAMILIA_DE_COLUMNA[i];
    const pie = {};
    const deLaHoja = [];
    const numeros = [...hoja.filas.keys()].filter((n) => n > 1).sort((a, b) => a - b);

    for (const numero of numeros) {
      const celdas = hoja.filas.get(numero);
      const descartar = (motivo) => resultado.descartadas.push({ hoja: hoja.nombre, fila: numero, motivo });

      if (texto(celdas.get('C')) === '') {
        const cual = PIE[normalizar(celdas.get('B'))];
        if (cual) pie[cual] = celdas;
        else if (tieneDatos(celdas)) descartar('no tiene número de día, y sin él no hay fecha.');
        continue;
      }
      // Una fila sin nada anotado es un día sin anotar: no entra como nada, ni
      // hace falta comprobar su fecha, porque no hay nada que ubicar.
      if (!tieneDatos(celdas)) continue;

      const leida = leerFila(celdas, hoja.nombre, mes, medicamentos, hoy);
      if (leida.motivo) { descartar(leida.motivo); continue; }

      const anterior = vistas.get(leida.fecha);
      if (anterior) {
        descartar(`el ${formatearFechaNumerica(leida.fecha)} ya apareció en la hoja "${anterior.hoja}", fila ${anterior.fila}.`);
        continue;
      }
      vistas.set(leida.fecha, { hoja: hoja.nombre, fila: numero });

      const fila = { hoja: hoja.nombre, fila: numero, ...leida };
      if (fila.nivel === null && fila.comentario) {
        resultado.avisos.push(
          `${hoja.nombre}, fila ${numero}: el comentario no entra, porque el día no tiene nivel ` +
          'y un día sin nivel es un día sin anotar.',
        );
      }
      deLaHoja.push(fila);
      resultado.filas.push(fila);
    }

    resultado.contraste.push({ hoja: hoja.nombre, diferencias: contrastar(pie, deLaHoja, medicamentos) });
  }

  if (resultado.hojasLeidas === 0 && resultado.avisos.length === 0) {
    resultado.avisos.push('El archivo no tiene ninguna hoja.');
  }
  return resultado;
}

/** ¿Las columnas son las del Excel de origen? Si no, leerlo correría todo. */
function problemaDeEncabezado(encabezado) {
  const esperados = [['A', 'mes'], ['B', 'dia'], ['C', 'dia #'], ['D', 'dolor']];
  for (const [columna, empieza] of esperados) {
    if (!normalizar(encabezado.get(columna)).startsWith(empieza)) {
      return `la columna ${columna} tendría que decir "${empieza}…" y dice "${texto(encabezado.get(columna))}".`;
    }
  }
  const sinNombre = COLUMNAS_DE_TOMAS.find((c) => texto(encabezado.get(c)) === '');
  if (sinNombre) return `la columna ${sinNombre} tendría que tener el nombre de un medicamento, y está vacía.`;
  return null;
}

/** ¿La fila tiene algo anotado, de la D a la H? */
function tieneDatos(celdas) {
  return ['D', ...COLUMNAS_DE_TOMAS, 'H'].some((c) => texto(celdas.get(c)) !== '');
}

/** Una fila de día: `{ fecha, nivel, tomas, comentario }` o `{ motivo }`. */
function leerFila(celdas, nombreDeHoja, mes, medicamentos, hoy) {
  const dia = entero(celdas.get('C'));
  const fecha = `${ANIO_DEL_EXCEL}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  if (dia === null || !esFecha(fecha)) {
    return { motivo: `el día "${texto(celdas.get('C'))}" no existe en ${nombreDeHoja}.` };
  }

  // La columna A repite el mes. Si dice otro, la fila está en la hoja
  // equivocada, y armar la fecha con la hoja la pondría en otro mes.
  const mesEscrito = MESES_DE_HOJA.get(normalizar(celdas.get('A')));
  if (texto(celdas.get('A')) !== '' && mesEscrito !== mes) {
    return { motivo: `dice "${texto(celdas.get('A'))}" y está en la hoja ${nombreDeHoja}.` };
  }

  // El día de la semana es el control de la fecha: no se usa para armarla, y
  // una fila que no coincide se rechaza en vez de adivinar cuál de los dos
  // datos está mal (PLAN, T-009, paso 2).
  const esperado = DIAS_DE_LA_SEMANA[diaDeLaSemana(fecha)];
  if (normalizar(celdas.get('B')) !== esperado) {
    const escrito = texto(celdas.get('B'));
    return {
      motivo: escrito === ''
        ? `no dice el día de la semana, y sin él no se puede comprobar la fecha (${formatearFechaNumerica(fecha)}).`
        : `dice "${escrito}", pero el ${formatearFechaNumerica(fecha)} fue ${esperado}.`,
    };
  }

  if (fecha > hoy) return { motivo: `el ${formatearFechaNumerica(fecha)} todavía no pasó, y tiene algo anotado.` };

  let nivel = null;
  if (texto(celdas.get('D')) !== '') {
    nivel = entero(celdas.get('D'));
    const viejo = esEscalaVieja(fecha);
    // `null` (no es un entero) no pasa ninguna de las dos comparaciones.
    const valido = viejo ? nivel >= 1 && nivel <= 10 : esNivel(nivel);
    if (!valido) {
      return {
        motivo: `el dolor "${texto(celdas.get('D'))}" no es un nivel de la escala ` +
          `${viejo ? '1 a 10, que es la que se usaba antes de diciembre' : '0 a 5, que es la de desde diciembre'}.`,
      };
    }
  }

  // Las tres cantidades tal como están, `null` si la celda está vacía. Se
  // guardan así, y no solo las tomas, para poder contar igual que el pie del
  // Excel: su `CONTAR` cuenta un 0 escrito como un día, y un 0 no es una toma.
  const cantidades = [];
  for (const [i, columna] of COLUMNAS_DE_TOMAS.entries()) {
    if (texto(celdas.get(columna)) === '') { cantidades.push(null); continue; }
    const cantidad = entero(celdas.get(columna));
    if (cantidad === null || cantidad < 0) {
      return { motivo: `"${texto(celdas.get(columna))}" en ${medicamentos[i]} no es una cantidad de tomas.` };
    }
    cantidades.push(cantidad);
  }
  const tomas = cantidades
    .map((cantidad, i) => ({ medicamento: medicamentos[i], cantidad }))
    .filter((t) => t.cantidad > 0);

  return { fecha, nivel, cantidades, tomas, comentario: texto(celdas.get('H')) };
}

/**
 * Compara lo leído con las filas de resumen del pie de la hoja (L-008): el
 * promedio, y los días y consumos de cada medicamento. Devuelve las
 * diferencias, en palabras; una lista vacía es que coincide todo.
 *
 * El promedio se compara **antes de recodificar**, que es en lo que lo calculó
 * el Excel.
 */
function contrastar(pie, filas, medicamentos) {
  if (!pie.promedio && !pie.dias && !pie.consumos) return ['no tiene filas de resumen contra las cuales comparar.'];

  const diferencias = [];
  const niveles = filas.filter((f) => f.nivel !== null).map((f) => f.nivel);

  if (pie.promedio) {
    const delExcel = pie.promedio.get('D');
    const leido = niveles.length === 0 ? null : niveles.reduce((a, b) => a + b, 0) / niveles.length;
    const coincide = typeof delExcel === 'number'
      ? leido !== null && Math.abs(delExcel - leido) < 1e-9
      : leido === null;
    if (!coincide) {
      diferencias.push(`el promedio del Excel es ${redondo(delExcel)} y el de lo leído es ${redondo(leido)}.`);
    }
  }

  for (const [i, columna] of COLUMNAS_DE_TOMAS.entries()) {
    const escritas = filas.map((f) => f.cantidades[i]).filter((c) => c !== null);
    const leidos = { dias: escritas.length, consumos: escritas.reduce((suma, c) => suma + c, 0) };
    for (const cual of ['dias', 'consumos']) {
      if (!pie[cual]) continue;
      const delExcel = pie[cual].get(columna);
      if (typeof delExcel === 'number' && delExcel === leidos[cual]) continue;
      diferencias.push(
        `${medicamentos[i]}: el Excel dice ${typeof delExcel === 'number' ? delExcel : 'nada'} ` +
        `${cual === 'dias' ? 'días' : 'consumos'} y se leyeron ${leidos[cual]}.`,
      );
    }
  }
  return diferencias;
}

function redondo(numero) {
  if (typeof numero !== 'number') return 'ninguno';
  return String(Math.round(numero * 100) / 100).replace('.', ',');
}

// ── 2. Qué entraría ──────────────────────────────────────────────────────────

/**
 * Qué de lo interpretado entraría en la app **tal como está ahora**, y los
 * números para la previa. No cambia nada.
 *
 * **Lo que ya está en la app no se toca** (D-023): un día ya anotado se deja
 * como está, y si una fecha ya tiene tomas anotadas, las del Excel para esa
 * fecha no entran. Las de la app tienen hora y medicamento con nombre; las del
 * Excel son una cuenta por categoría, y sumar las dos contaría dos veces la
 * misma pastilla.
 */
export function planDeImportacion(estado, interpretado) {
  const dias = [];
  const tomas = [];
  const yaAnotados = [];
  const yaConTomas = [];
  const conTomasEnLaApp = new Set(estado.tomas.map((t) => t.fecha));

  for (const fila of interpretado.filas) {
    if (fila.nivel !== null) {
      if (fila.fecha in estado.dias) {
        yaAnotados.push(fila.fecha);
      } else {
        const dia = esEscalaVieja(fila.fecha)
          ? { nivel: recodificar(fila.nivel), nivelOriginal: fila.nivel }
          : { nivel: fila.nivel };
        if (fila.comentario) dia.comentario = fila.comentario;
        dias.push({ fecha: fila.fecha, dia });
      }
    }
    if (fila.tomas.length > 0) {
      if (conTomasEnLaApp.has(fila.fecha)) {
        yaConTomas.push(fila.fecha);
      } else {
        // Una toma por unidad, sin hora (PRODUCTO §10, RN-10): la columna dice
        // cuántas veces se tomó ese día, y el Excel nunca dijo a qué hora.
        for (const { medicamento, cantidad } of fila.tomas) {
          for (let i = 0; i < cantidad; i += 1) tomas.push({ fecha: fila.fecha, medicamento });
        }
      }
    }
  }

  // Cada columna entra en su familia, si el medicamento todavía no tiene una:
  // la que eligió el usuario en la app no se toca (D-023). Toda toma viene de
  // una columna, así que todo medicamento de acá tiene la suya.
  const familias = [];
  for (const medicamento of new Set(tomas.map((t) => t.medicamento))) {
    const enLaApp = buscarMedicamento(estado, medicamento);
    if (enLaApp === null || enLaApp.familia === null) familias.push({ medicamento, familia: interpretado.familias[medicamento] });
  }

  const fechas = [...dias.map((d) => d.fecha), ...tomas.map((t) => t.fecha)].sort();
  return {
    familias,
    dias,
    tomas,
    yaAnotados,
    yaConTomas,
    desde: fechas[0] ?? null,
    hasta: fechas.at(-1) ?? null,
    recodificacion: TRAMOS.map((tramo) => ({
      antes: tramo,
      ahora: recodificar(tramo[0]),
      porValor: tramo.map((v) => dias.filter((d) => d.dia.nivelOriginal === v).length),
    })),
    escalaNueva: [0, 1, 2, 3, 4, 5].map((nivel) => dias.filter((d) => !('nivelOriginal' in d.dia) && d.dia.nivel === nivel).length),
    porMedicamento: porMedicamento(tomas),
    comentarios: dias.filter((d) => d.dia.comentario).length,
  };
}

function porMedicamento(tomas) {
  const cuentas = new Map();
  for (const t of tomas) {
    const cuenta = cuentas.get(t.medicamento) ?? { medicamento: t.medicamento, tomas: 0, fechas: new Set() };
    cuenta.tomas += 1;
    cuenta.fechas.add(t.fecha);
    cuentas.set(t.medicamento, cuenta);
  }
  return [...cuentas.values()].map(({ medicamento, tomas: cuantas, fechas }) => ({ medicamento, tomas: cuantas, dias: fechas.size }));
}

// ── 3. Escribir ──────────────────────────────────────────────────────────────

/**
 * Aplica la importación al estado. Devuelve `{ ok, estado, aviso, deshacer }` o
 * `{ ok: false, errores }`; si una sola cosa no entra, no entra nada: una
 * importación a medias es peor que ninguna, porque no se sabe qué falta.
 *
 * Anota en `recodificadoEl` la fecha en que se convirtió la escala vieja
 * (RN-08), si es que entró algún día de antes de diciembre y no estaba anotada
 * ya: la fecha que importa es la de la primera vez.
 */
export function aplicarImportacion(estado, interpretado, hoy) {
  const plan = planDeImportacion(estado, interpretado);
  if (plan.dias.length === 0 && plan.tomas.length === 0) {
    return { ok: false, errores: ['No hay nada nuevo para importar: lo que tiene el archivo ya está en la app.'] };
  }

  let nuevo = estado;
  for (const { fecha, dia } of plan.dias) {
    const resultado = anotarDia(nuevo, fecha, dia);
    if (!resultado.ok) return { ok: false, errores: [`No se importó nada. El ${formatearFechaNumerica(fecha)}: ${resultado.errores.join(' ')}`] };
    nuevo = resultado.estado;
  }
  for (const toma of plan.tomas) {
    const resultado = agregarToma(nuevo, { ...toma, hora: null, cantidad: 1 });
    if (!resultado.ok) return { ok: false, errores: [`No se importó nada. Una toma del ${formatearFechaNumerica(toma.fecha)}: ${resultado.errores.join(' ')}`] };
    nuevo = resultado.estado;
  }

  // No puede fallar: las tomas de arriba ya pusieron cada medicamento en el
  // catálogo como de rescate, y la familia es una de las tres.
  for (const { medicamento, familia } of plan.familias) nuevo = fijarFamilia(nuevo, medicamento, familia).estado;

  const recodifico = plan.dias.some((d) => 'nivelOriginal' in d.dia);
  if (recodifico && !estado.recodificadoEl) nuevo = { ...nuevo, recodificadoEl: hoy };

  return {
    ok: true,
    estado: nuevo,
    aviso: `Se importaron ${cuantos(plan.dias.length, 'día', 'días')} y ${cuantos(plan.tomas.length, 'toma', 'tomas')} del Excel.`,
    deshacer: true,
  };
}

/** `1 día`, `3 días`. */
export function cuantos(n, uno, varios) {
  return `${n} ${n === 1 ? uno : varios}`;
}
