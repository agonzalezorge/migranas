// La app: lo único que junta las piezas con el navegador. Lee lo guardado,
// dibuja la pantalla, escucha los toques y guarda.
//
// Todo lo que se puede probar sin navegador vive en otro lado —`core/anotar.js`
// decide qué cambia con cada toque, `datos/almacenamiento.js` guarda,
// `ui/pantallas/` devuelve texto—, y por eso este archivo es corto: lo que
// queda acá solo se puede ver en el recorrido por el navegador.

import { fechaLocalISO, esFecha, horaLocal } from '../core/fechas.js';
import {
  elegirNivel, fijarHora, quitarHorario, alternarSintoma, escribirSintoma, alternarEtiqueta, escribirEtiqueta, escribirComentario,
  anotarToma, quitarToma, borrarLoAnotado,
} from '../core/anotar.js';
import { mesDe, esMes } from '../core/mes.js';
import { interpretarLibro, aplicarImportacion } from '../core/importar.js';
import { elegirFamilia, escribirMarca, escribirNombre, quitarMarca } from '../core/medicacion.js';
import { escribirReglas } from '../core/reglas.js';
import { REGLAS } from '../core/modelo.js';
import { anotarTratamiento, cambiarLaDosis, terminarTratamiento, quitarTratamiento } from '../core/tratamientos.js';
import { nombreDelRespaldo, contenidoDelRespaldo, leerRespaldo, previsualizar } from '../core/respaldo.js';
import { prepararLaWeb } from '../datos/instalacion.js';
import { leerLibro } from '../datos/libro.js';
import {
  almacenDelNavegador, leerEstado, guardarEstado, puedeGuardarAlgo, reemplazarConRespaldo,
  anotarRespaldo, leerUltimoRespaldo, clavesDeRescate,
} from '../datos/almacenamiento.js';
import { dibujarInicio } from './pantallas/inicio.js';
import { nombreDeLaCopia } from './pantallas/datos.js';

function arrancar() {
  const raiz = document.getElementById('app');
  const almacen = almacenDelNavegador();
  const lectura = leerEstado(almacen);
  const guarda = puedeGuardarAlgo(almacen);

  let hoy = fechaLocalISO(new Date());
  // `borrador`: la hora y la cantidad de una toma, escritas y todavía sin
  // anotar. Se olvidan al anotarla o al cambiar de día.
  // `antes`: el estado de antes del último cambio que sacó algo, mientras su
  // aviso con "Deshacer" está a la vista (D-021). Cualquier otro toque lo olvida.
  // `pantalla`: 'dia', 'mes', 'evolucion', 'tratamientos' o 'datos'. `mes`: el que se mira en la pantalla del mes.
  // `formulario`: lo escrito en un formulario de tratamientos que dio error, para
  // volver a mostrarlo abierto y lleno en vez de vaciarlo (L-013).
  const vista = {
    estado: lectura.estado, fecha: hoy, mensaje: null, borrador: null, antes: null, pantalla: 'dia', mes: mesDe(hoy),
    formulario: null, mesEvolucion: null,
    // "Agregar otro horario" dibuja un renglón vacío; hasta que tenga hora de
    // inicio no hay nada que guardar, así que vive acá y no en el estado.
    horarioNuevo: false,
  };
  // Lo de la sección del respaldo. `carga` es un respaldo elegido y todavía
  // no confirmado: mientras tanto, nada cambió.
  const respaldo = { ultimoRespaldo: leerUltimoRespaldo(almacen), persistencia: null, carga: null };
  // El Excel elegido y ya interpretado, todavía sin importar. Lo que entraría
  // se vuelve a calcular en cada dibujo contra el estado de ese momento.
  let importacion = null;

  // ── Un dedo apoyado: el redibujo espera (L-027) ──
  //
  // Un campo se guarda al salir de él (`change`), y salir de él es apoyar el
  // dedo en otra cosa. Si el redibujo ocurre en ese momento, el botón que se
  // está tocando se reemplaza por uno nuevo antes de que el dedo se levante, y
  // el toque se pierde: se escribe un comentario, se toca "4" y el nivel no
  // cambia. Mientras dure el toque, el redibujo queda pendiente, y se hace
  // después.
  //
  // "Mientras dure" es **hasta el `click`**, no hasta levantar el dedo: en un
  // teléfono el foco se mueve (y el campo se guarda) recién después de que el
  // dedo se levanta, justo antes del `click`. Si el `click` no llega —el dedo
  // se arrastró—, se suelta igual al rato.
  let tocando = false;
  let pendiente = false;
  let espera = null;
  const terminarToque = () => {
    clearTimeout(espera);
    tocando = false;
    setTimeout(() => {
      if (!pendiente) return;
      pendiente = false;
      dibujar();
    }, 0);
  };
  document.addEventListener('pointerdown', () => { clearTimeout(espera); tocando = true; }, true);
  document.addEventListener('pointerup', () => { espera = setTimeout(terminarToque, 500); }, true);
  document.addEventListener('pointercancel', terminarToque, true);
  // En captura: corre antes que la delegación de `raiz`, así el toque mismo
  // dibuja sin esperar.
  document.addEventListener('click', terminarToque, true);

  const deslizado = new Map();

  function dibujar() {
    if (tocando) {
      pendiente = true;
      return;
    }
    pendiente = false;
    // Redibujar reemplaza los botones: se recuerda cuál tenía el foco para
    // devolvérselo, y que el teclado o un lector de pantalla no vuelvan al
    // principio en cada toque.
    const foco = claveDelFoco(document.activeElement);
    for (const tabla of raiz.querySelectorAll('[data-desliza]')) deslizado.set(tabla.dataset.desliza, tabla.scrollLeft);
    raiz.innerHTML = dibujarInicio({
      version: globalThis.__MIGRANAS_VERSION__, hoy, ahora: horaLocal(new Date()), lectura, guarda, ...vista,
      respaldo: { ...respaldo, copias: clavesDeRescate(almacen) }, importacion,
    });
    // Una tabla que se desliza vuelve a donde estaba: redibujar no la manda al
    // principio. La primera vez arranca al final, en los meses más recientes.
    for (const tabla of raiz.querySelectorAll('[data-desliza]')) {
      tabla.scrollLeft = deslizado.get(tabla.dataset.desliza) ?? tabla.scrollWidth;
    }
    if (foco) raiz.querySelector(foco)?.focus();
  }

  /**
   * Aplica el resultado de un toque. **Primero se guarda, después se muestra**:
   * si guardar falla, la pantalla sigue mostrando lo que sí está guardado, y
   * dice por qué. Mostrar un día como anotado cuando no se guardó es la peor
   * mentira que esta app puede decir.
   */
  function aplicar(resultado, lugar) {
    vista.antes = null;
    if (!resultado.ok) {
      vista.mensaje = { tipo: 'error', texto: resultado.errores.join(' '), lugar };
      return dibujar();
    }
    if (guarda && resultado.estado !== vista.estado) {
      const guardado = guardarEstado(almacen, resultado.estado);
      if (!guardado.ok) {
        vista.mensaje = { tipo: 'error', texto: guardado.error, lugar };
        return dibujar();
      }
    }
    if (resultado.deshacer) vista.antes = vista.estado;
    vista.estado = resultado.estado;
    vista.mensaje = resultado.aviso ? { tipo: 'aviso', texto: resultado.aviso, lugar, deshacer: resultado.deshacer } : null;
    dibujar();
  }

  /**
   * Vuelve al estado de antes del último cambio que sacó algo. Es un estado
   * entero, no una "operación inversa": los estados no se modifican (D-015),
   * así que el de antes sigue intacto y volver a él no puede salir a medias.
   */
  function deshacer() {
    if (!vista.antes) {
      vista.mensaje = null;
      return dibujar();
    }
    const lugar = vista.mensaje?.lugar;
    if (guarda) {
      const guardado = guardarEstado(almacen, vista.antes);
      if (!guardado.ok) {
        // El botón queda: si se libera espacio, se puede volver a intentar.
        vista.mensaje = { tipo: 'error', texto: guardado.error, lugar, deshacer: true };
        return dibujar();
      }
    }
    vista.estado = vista.antes;
    vista.antes = null;
    vista.mensaje = { tipo: 'aviso', texto: 'Listo: se deshizo.', lugar };
    dibujar();
  }

  // La pestaña Resumen vuelve a la vista que se miró la última vez: el mes o
  // la evolución.
  let ultimoResumen = 'mes';

  function irAPantalla(destino) {
    const pantalla = destino === 'resumen' ? ultimoResumen : destino;
    if (!['dia', 'mes', 'evolucion', 'tratamientos', 'datos'].includes(pantalla)) return;
    if (pantalla === 'mes' || pantalla === 'evolucion') ultimoResumen = pantalla;
    vista.pantalla = pantalla;
    vista.formulario = null;
    // El mes que se abre es el del día que se estaba mirando.
    if (pantalla === 'mes') vista.mes = mesDe(vista.fecha);
    vista.mensaje = null;
    dibujar();
    window.scrollTo(0, 0);
  }

  /** Del gráfico de la evolución al calendario de ese mes. */
  function verMes(mes) {
    if (!esMes(mes) || mes > mesDe(hoy)) return;
    vista.pantalla = 'mes';
    ultimoResumen = 'mes';
    vista.mes = mes;
    vista.mensaje = null;
    dibujar();
    window.scrollTo(0, 0);
  }

  function irAMes(mes) {
    if (!esMes(mes) || mes > mesDe(hoy)) return;
    vista.mes = mes;
    dibujar();
  }

  function irA(fecha) {
    if (!esFecha(fecha) || fecha > hoy) return;
    vista.fecha = fecha;
    // Tocar un día en el calendario lleva a anotarlo: es el mismo formulario.
    vista.pantalla = 'dia';
    vista.mensaje = null;
    vista.borrador = null;
    vista.horarioNuevo = false;
    // El aviso con "Deshacer" se va con el día: deshacer algo que no está a
    // la vista sería cambiar otro día sin que se vea.
    vista.antes = null;
    dibujar();
  }

  raiz.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-accion]');
    if (!boton || boton.disabled) return;
    const { accion } = boton.dataset;
    // Cualquier toque que no sea "Deshacer" lo deja atrás: deshacer después de
    // otra cosa revertiría más de lo que dice el aviso.
    if (accion !== 'deshacer') vista.antes = null;
    // Lo escrito en un formulario que dio error se olvida con cualquier otro toque.
    vista.formulario = null;
    if (accion === 'nivel') aplicar(elegirNivel(vista.estado, vista.fecha, Number(boton.dataset.nivel)), 'dia');
    if (accion === 'sintoma') aplicar(alternarSintoma(vista.estado, vista.fecha, boton.dataset.sintoma), 'detalle');
    if (accion === 'etiqueta') aplicar(alternarEtiqueta(vista.estado, vista.fecha, boton.dataset.etiqueta), 'detalle');
    if (accion === 'ir-a-fecha') irA(boton.dataset.fecha);
    if (accion === 'ir-a-pantalla') irAPantalla(boton.dataset.pantalla);
    if (accion === 'ver-instrucciones') {
      irAPantalla('datos');
      document.getElementById('instrucciones')?.scrollIntoView({ block: 'start' });
    }
    if (accion === 'ir-a-mes') irAMes(boton.dataset.mes);
    if (accion === 'elegir-mes-evolucion') { vista.mesEvolucion = boton.dataset.mes; dibujar(); }
    if (accion === 'ver-mes') verMes(boton.dataset.mes);
    if (accion === 'otro-horario') {
      vista.horarioNuevo = true;
      vista.mensaje = null;
      dibujar();
      const nuevo = vista.estado.dias[vista.fecha]?.horarios?.length ?? 0;
      raiz.querySelector(`[data-horario="${nuevo}"][data-campo="inicio"]`)?.focus();
    }
    if (accion === 'quitar-horario') aplicar(quitarHorario(vista.estado, vista.fecha, Number(boton.dataset.horario)), 'detalle');
    if (accion === 'borrar-dia') aplicar(borrarLoAnotado(vista.estado, vista.fecha), 'dia');
    if (accion === 'deshacer') deshacer();
    if (accion === 'quitar-toma') aplicar(quitarToma(vista.estado, Number(boton.dataset.id)), 'tomas');
    // El aviso de la descarga va donde se tocó: la previa del Excel también
    // ofrece bajar un respaldo antes de importar.
    if (accion === 'bajar-respaldo') bajarRespaldo(boton.closest('#importar') ? 'importar' : 'respaldo');
    if (accion === 'bajar-copia') bajarCopia(boton.dataset.clave);
    if (accion === 'confirmar-carga') confirmarCarga();
    if (accion === 'cancelar-carga') { respaldo.carga = null; vista.mensaje = null; dibujar(); }
    if (accion === 'confirmar-importacion') confirmarImportacion();
    if (accion === 'quitar-marca') aplicar(quitarMarca(vista.estado, boton.dataset.nombre), 'familias');
    if (accion === 'quitar-tratamiento') aplicar(quitarTratamiento(vista.estado, Number(boton.dataset.id)), 'tratamientos');
    if (accion === 'cancelar-importacion') { importacion = null; vista.mensaje = null; dibujar(); }
  });

  function bajarRespaldo(lugar) {
    const contenido = contenidoDelRespaldo(vista.estado, { fecha: hoy, versionApp: globalThis.__MIGRANAS_VERSION__ });
    descargar(nombreDelRespaldo(hoy), contenido);
    // Se anota DESPUÉS de pedir la descarga: decir que se respaldó algo que no
    // se respaldó es peor que no anotar nada.
    if (anotarRespaldo(almacen, hoy)) respaldo.ultimoRespaldo = hoy;
    const dias = Object.keys(vista.estado.dias).length;
    vista.mensaje = {
      tipo: 'aviso', lugar,
      texto: `Se bajó ${nombreDelRespaldo(hoy)}, con ${dias === 1 ? '1 día anotado' : `${dias} días anotados`}. Fijate que esté en Descargas y guardalo fuera del teléfono.`,
    };
    dibujar();
  }

  function bajarCopia(clave) {
    let contenido = null;
    try { contenido = almacen.getItem(clave); } catch { contenido = null; }
    if (contenido === null) {
      vista.mensaje = { tipo: 'error', lugar: 'respaldo', texto: 'Esa copia ya no está.' };
      return dibujar();
    }
    descargar(nombreDeLaCopia(clave), contenido);
  }

  async function elegirArchivo(entrada) {
    const archivo = entrada.files?.[0];
    if (!archivo) return;
    let texto;
    try {
      texto = await archivo.text();
    } catch (error) {
      respaldo.carga = { nombre: archivo.name, error: `No se pudo leer el archivo (${error.message}).` };
      return dibujar();
    }
    const leido = leerRespaldo(texto);
    respaldo.carga = leido.error
      ? { nombre: archivo.name, error: leido.error }
      : { nombre: archivo.name, leido, previa: previsualizar(vista.estado, leido) };
    vista.mensaje = null;
    dibujar();
    document.getElementById('respaldo')?.scrollIntoView({ block: 'start' });
  }

  /**
   * Carga el respaldo elegido. Lo que había se aparta antes de escribir
   * (`reemplazarConRespaldo`); si no se puede apartar, no se carga nada.
   */
  function confirmarCarga() {
    const { leido } = respaldo.carga ?? {};
    if (!leido) return;
    if (guarda) {
      const resultado = reemplazarConRespaldo(almacen, leido.estado);
      if (!resultado.ok) {
        vista.mensaje = { tipo: 'error', lugar: 'respaldo', texto: resultado.error };
        return dibujar();
      }
    }
    const dias = Object.keys(leido.estado.dias).length;
    vista.estado = leido.estado;
    respaldo.carga = null;
    vista.mensaje = {
      tipo: 'aviso', lugar: 'respaldo',
      texto: `Listo: se cargó el respaldo, con ${dias === 1 ? '1 día anotado' : `${dias} días anotados`}.`,
    };
    dibujar();
  }

  async function elegirExcel(entrada) {
    const archivo = entrada.files?.[0];
    if (!archivo) return;
    let libro;
    try {
      libro = await leerLibro(new Uint8Array(await archivo.arrayBuffer()));
    } catch (error) {
      libro = { error: `No se pudo leer el archivo (${error.message}).` };
    }
    importacion = libro.error
      ? { nombre: archivo.name, error: libro.error }
      : { nombre: archivo.name, interpretado: interpretarLibro(libro.hojas, hoy) };
    vista.mensaje = null;
    dibujar();
    document.getElementById('importar')?.scrollIntoView({ block: 'start' });
  }

  /**
   * Importa lo que muestra la previa. Lo que había se aparta antes de escribir
   * (`reemplazarConRespaldo`); si no se puede apartar, no se importa nada. Y
   * queda "Deshacer", como en todo cambio grande (D-021).
   */
  function confirmarImportacion() {
    const { interpretado } = importacion ?? {};
    if (!interpretado) return;
    const resultado = aplicarImportacion(vista.estado, interpretado, hoy);
    if (!resultado.ok) {
      vista.mensaje = { tipo: 'error', lugar: 'importar', texto: resultado.errores.join(' ') };
      return dibujar();
    }
    let apartado = false;
    if (guarda) {
      const guardado = reemplazarConRespaldo(almacen, resultado.estado);
      if (!guardado.ok) {
        vista.mensaje = { tipo: 'error', lugar: 'importar', texto: guardado.error };
        return dibujar();
      }
      apartado = Boolean(guardado.rescate);
    }
    importacion = null;
    vista.antes = vista.estado;
    vista.estado = resultado.estado;
    vista.mensaje = {
      tipo: 'aviso', lugar: 'importar', deshacer: true,
      texto: `${resultado.aviso}${apartado ? ' Lo que había antes quedó también en «Copias apartadas».' : ''}`,
    };
    dibujar();
    // El botón tocado ya no está: el foco va a "Deshacer", que es lo único que
    // se puede querer hacer ahí mismo, en vez de perderse al principio.
    raiz.querySelector('#importar [data-accion="deshacer"]')?.focus();
  }

  // Los archivos se escuchan en el campo mismo, desde que se toca, y no en la
  // página. En un teléfono el selector de archivos manda la app a segundo
  // plano; al volver, `visibilitychange` redibuja y reemplaza el campo antes de
  // que llegue la elección. Ese aviso le llega al campo viejo, que ya no está
  // en la página: escuchado en la página, se perdía sin decir nada (L-031).
  // Escuchado en el campo, llega igual.
  document.addEventListener('click', (evento) => {
    const entrada = evento.target;
    if (!(entrada instanceof HTMLInputElement) || entrada.type !== 'file' || entrada.dataset.escuchado) return;
    entrada.dataset.escuchado = 'si';
    entrada.addEventListener('change', (cambio) => {
      // Ya se atendió acá: que no lo atienda también la página.
      cambio.stopPropagation();
      elegirUnArchivo(entrada);
    });
  }, true);

  function elegirUnArchivo(entrada) {
    if (entrada.dataset.cambio === 'archivo') elegirArchivo(entrada);
    if (entrada.dataset.cambio === 'excel') elegirExcel(entrada);
  }

  raiz.addEventListener('change', (evento) => {
    const campo = evento.target.dataset.cambio;
    if (campo === 'fecha') irA(evento.target.value);
    // Un archivo elegido sin tocar el campo (lo pone una herramienta, no una
    // persona) llega por acá.
    if (campo === 'archivo' || campo === 'excel') elegirUnArchivo(evento.target);
    if (campo === 'familia') aplicar(elegirFamilia(vista.estado, evento.target.dataset.nombre, evento.target.value), 'familias');
    if (campo === 'comentario') aplicar(escribirComentario(vista.estado, vista.fecha, evento.target.value), 'detalle');
    if (campo === 'hora') {
      const indice = Number(evento.target.dataset.horario);
      const resultado = fijarHora(vista.estado, vista.fecha, indice, evento.target.dataset.campo, evento.target.value);
      // El renglón nuevo, ya con su inicio, pasa a ser uno anotado más.
      const anotados = vista.estado.dias[vista.fecha]?.horarios?.length ?? 0;
      if (resultado.ok && indice === anotados && resultado.estado !== vista.estado) vista.horarioNuevo = false;
      aplicar(resultado, 'detalle');
    }
  });

  raiz.addEventListener('submit', (evento) => {
    const formulario = evento.target.dataset.formulario;
    if (!formulario) return;
    evento.preventDefault();
    if (['tratamiento', 'cambiar-dosis', 'fin-tratamiento'].includes(formulario)) {
      return enviarTratamiento(formulario, evento.target);
    }
    if (formulario === 'reglas') {
      const { familia } = evento.target.dataset;
      const campos = evento.target.elements;
      const valores = Object.fromEntries(REGLAS.map(({ campo }) => [campo, campos[campo].value]));
      const resultado = escribirReglas(vista.estado, familia, valores);
      vista.formulario = resultado.ok ? null : { cual: `reglas-${familia}`, valores };
      return aplicar(resultado, `reglas-${familia}`);
    }
    if (formulario === 'nombre') {
      const { nombre } = evento.target.dataset;
      const texto = evento.target.elements.nombre.value;
      const resultado = escribirNombre(vista.estado, nombre, texto);
      vista.formulario = resultado.ok ? null : { cual: `nombre-${nombre}`, valores: { nombre: texto } };
      return aplicar(resultado, 'familias');
    }
    if (formulario === 'marca') {
      const { familia } = evento.target.dataset;
      const nombre = evento.target.elements.nombre.value;
      const resultado = escribirMarca(vista.estado, familia, nombre);
      vista.formulario = resultado.ok ? null : { cual: `marca-${familia}`, valores: { nombre } };
      return aplicar(resultado, `marca-${familia}`);
    }
    if (formulario === 'sintoma') {
      aplicar(escribirSintoma(vista.estado, vista.fecha, evento.target.elements.sintoma.value), 'detalle');
    }
    if (formulario === 'etiqueta') {
      aplicar(escribirEtiqueta(vista.estado, vista.fecha, evento.target.elements.etiqueta.value), 'detalle');
    }
    // Una toma: el medicamento sale del botón tocado (`submitter`) o del campo
    // escrito; la hora y la cantidad, de los campos de arriba, que están fuera
    // de los formularios para que Enter en ellos no anote nada.
    if (formulario === 'toma' || formulario === 'toma-nueva') {
      const medicamento = formulario === 'toma' ? evento.submitter?.value : evento.target.elements.medicamento.value;
      // Si la hora no se tocó y el día es hoy, va la hora del toque, no la que
      // quedó escrita al dibujar: la app pudo haber estado horas en segundo
      // plano (L-013).
      const { hora, cantidad } = leerBorrador();
      const tocada = vista.borrador?.hora !== undefined;
      const resultado = anotarToma(vista.estado, vista.fecha, {
        hora: !tocada && vista.fecha === hoy ? horaLocal(new Date()) : hora, cantidad, medicamento,
      });
      if (resultado.ok) vista.borrador = null;
      aplicar(resultado, 'tomas');
    }
  });

  /**
   * Un formulario de tratamientos. Si da error, lo escrito se guarda para
   * volver a mostrarlo; si sale bien, se olvida y el formulario se vacía.
   */
  function enviarTratamiento(formulario, elemento) {
    const valores = Object.fromEntries(new FormData(elemento));
    const id = Number(elemento.dataset.id);
    let resultado;
    let cual;
    let lugar;
    if (formulario === 'tratamiento') {
      resultado = anotarTratamiento(vista.estado, valores);
      cual = 'tratamiento';
      lugar = 'nuevo-tratamiento';
    } else if (formulario === 'cambiar-dosis') {
      resultado = cambiarLaDosis(vista.estado, id, valores);
      cual = `dosis-${id}`;
      lugar = resultado.ok ? 'tratamientos' : `periodo-${id}`;
    } else {
      resultado = terminarTratamiento(vista.estado, id, valores.fin);
      cual = `fin-${id}`;
      lugar = resultado.ok ? 'tratamientos' : `periodo-${id}`;
    }
    vista.formulario = resultado.ok ? null : { cual, valores };
    aplicar(resultado, lugar);
  }

  function leerBorrador() {
    return {
      hora: raiz.querySelector('[data-toma="hora"]').value,
      cantidad: raiz.querySelector('[data-toma="cantidad"]').value,
    };
  }

  // Lo que se escribe en la hora o la cantidad se recuerda al momento, para
  // que un redibujo (marcar un síntoma, un error) no lo borre.
  raiz.addEventListener('input', (evento) => {
    // Solo el campo tocado: si se cambió la cantidad, la hora sigue siendo
    // "la de ahora", no la que estaba escrita.
    const campo = evento.target.dataset.toma;
    if (campo) vista.borrador = { ...vista.borrador, [campo]: evento.target.value };
  });

  // Instalada en el teléfono, la app no se cierra: queda en segundo plano y
  // vuelve al día siguiente tal como estaba. Si se dejó en "hoy" y ya es otro
  // día, "hoy" tiene que pasar a ser el día nuevo; si no, se anotaría el dolor
  // de hoy en la fecha de ayer.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    // Se redibuja siempre: aunque siga siendo el mismo día, la hora que trae
    // puesta una toma nueva tiene que ser la de ahora.
    const nuevoHoy = fechaLocalISO(new Date());
    if (nuevoHoy !== hoy) {
      if (vista.fecha === hoy) vista.fecha = nuevoHoy;
      hoy = nuevoHoy;
      vista.borrador = null;
    }
    dibujar();
  });

  dibujar();

  // Primero la app, después las comodidades de la versión publicada. Ninguna
  // lanza errores, y desde el archivo bajado no hacen nada.
  // La respuesta sobre la persistencia llega después: se muestra en la
  // sección del respaldo, porque cambia cuánto importa bajarlo.
  prepararLaWeb(document, navigator, location.protocol).then((respuesta) => {
    respaldo.persistencia = respuesta;
    dibujar();
  });
}

/**
 * Baja un archivo armado en el teléfono. No sale nada a internet: el archivo
 * se arma en la memoria del navegador (`Blob`) y el navegador lo guarda en
 * Descargas.
 */
function descargar(nombre, contenido) {
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }));
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  // Se libera después, no enseguida: hay navegadores que todavía están
  // leyendo el archivo cuando `click()` ya volvió.
  setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000);
}

/** Un selector que vuelve a encontrar el mismo control después de redibujar. */
function claveDelFoco(elemento) {
  const datos = elemento?.dataset;
  if (!datos) return null;
  // La familia de cada medicamento se distingue por su nombre.
  if (datos.cambio === 'familia') return `[data-cambio="familia"][data-nombre="${CSS.escape(datos.nombre)}"]`;
  // Los horarios se distinguen por su lugar en la lista y por el campo.
  if (datos.horario !== undefined) {
    const cual = datos.campo !== undefined ? `[data-campo="${CSS.escape(datos.campo)}"]` : `[data-accion="${CSS.escape(datos.accion)}"]`;
    return `[data-horario="${CSS.escape(datos.horario)}"]${cual}`;
  }
  for (const [clave, atributo] of [['pantalla', 'data-pantalla'], ['flecha', 'data-flecha'], ['toma', 'data-toma'], ['accion', 'data-accion'], ['nivel', 'data-nivel'], ['sintoma', 'data-sintoma'], ['etiqueta', 'data-etiqueta'], ['cambio', 'data-cambio'], ['fecha', 'data-fecha'], ['enviar', 'data-enviar']]) {
    if (datos[clave] !== undefined) return `[${atributo}="${CSS.escape(datos[clave])}"]`;
  }
  return null;
}

arrancar();
