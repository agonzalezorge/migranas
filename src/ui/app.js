// La app: lo único que junta las piezas con el navegador. Lee lo guardado,
// dibuja la pantalla, escucha los toques y guarda.
//
// Todo lo que se puede probar sin navegador vive en otro lado —`core/anotar.js`
// decide qué cambia con cada toque, `datos/almacenamiento.js` guarda,
// `ui/pantallas/` devuelve texto—, y por eso este archivo es corto: lo que
// queda acá solo se puede ver en el recorrido por el navegador.

import { fechaLocalISO, esFecha, horaLocal } from '../core/fechas.js';
import {
  elegirNivel, fijarHora, alternarSintoma, escribirSintoma, anotarToma, quitarToma, borrarLoAnotado,
} from '../core/anotar.js';
import { mesDe, esMes } from '../core/mes.js';
import { nombreDelRespaldo, contenidoDelRespaldo, leerRespaldo, previsualizar } from '../core/respaldo.js';
import { prepararLaWeb } from '../datos/instalacion.js';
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
  // `pantalla`: 'dia' o 'mes'. `mes`: el que se mira en la pantalla del mes.
  const vista = { estado: lectura.estado, fecha: hoy, mensaje: null, borrador: null, antes: null, pantalla: 'dia', mes: mesDe(hoy) };
  // Lo de la sección del respaldo. `carga` es un respaldo elegido y todavía
  // no confirmado: mientras tanto, nada cambió.
  const respaldo = { ultimoRespaldo: leerUltimoRespaldo(almacen), persistencia: null, carga: null };

  function dibujar() {
    // Redibujar reemplaza los botones: se recuerda cuál tenía el foco para
    // devolvérselo, y que el teclado o un lector de pantalla no vuelvan al
    // principio en cada toque.
    const foco = claveDelFoco(document.activeElement);
    raiz.innerHTML = dibujarInicio({
      version: globalThis.__MIGRANAS_VERSION__, hoy, ahora: horaLocal(new Date()), lectura, guarda, ...vista,
      respaldo: { ...respaldo, copias: clavesDeRescate(almacen) },
    });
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

  function irAPantalla(pantalla) {
    if (pantalla !== 'dia' && pantalla !== 'mes') return;
    vista.pantalla = pantalla;
    // El mes que se abre es el del día que se estaba mirando.
    if (pantalla === 'mes') vista.mes = mesDe(vista.fecha);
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
    if (accion === 'nivel') aplicar(elegirNivel(vista.estado, vista.fecha, Number(boton.dataset.nivel)), 'dia');
    if (accion === 'sintoma') aplicar(alternarSintoma(vista.estado, vista.fecha, boton.dataset.sintoma), 'detalle');
    if (accion === 'ir-a-fecha') irA(boton.dataset.fecha);
    if (accion === 'ir-a-pantalla') irAPantalla(boton.dataset.pantalla);
    if (accion === 'ir-a-mes') irAMes(boton.dataset.mes);
    if (accion === 'borrar-dia') aplicar(borrarLoAnotado(vista.estado, vista.fecha), 'dia');
    if (accion === 'deshacer') deshacer();
    if (accion === 'quitar-toma') aplicar(quitarToma(vista.estado, Number(boton.dataset.id)), 'tomas');
    if (accion === 'bajar-respaldo') bajarRespaldo();
    if (accion === 'bajar-copia') bajarCopia(boton.dataset.clave);
    if (accion === 'confirmar-carga') confirmarCarga();
    if (accion === 'cancelar-carga') { respaldo.carga = null; vista.mensaje = null; dibujar(); }
  });

  function bajarRespaldo() {
    const contenido = contenidoDelRespaldo(vista.estado, { fecha: hoy, versionApp: globalThis.__MIGRANAS_VERSION__ });
    descargar(nombreDelRespaldo(hoy), contenido);
    // Se anota DESPUÉS de pedir la descarga: decir que se respaldó algo que no
    // se respaldó es peor que no anotar nada.
    if (anotarRespaldo(almacen, hoy)) respaldo.ultimoRespaldo = hoy;
    const dias = Object.keys(vista.estado.dias).length;
    vista.mensaje = {
      tipo: 'aviso', lugar: 'respaldo',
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

  raiz.addEventListener('change', (evento) => {
    const campo = evento.target.dataset.cambio;
    if (campo === 'fecha') irA(evento.target.value);
    if (campo === 'archivo') elegirArchivo(evento.target);
    if (campo === 'horaInicio' || campo === 'horaFin') {
      aplicar(fijarHora(vista.estado, vista.fecha, campo, evento.target.value), 'detalle');
    }
  });

  raiz.addEventListener('submit', (evento) => {
    const formulario = evento.target.dataset.formulario;
    if (!formulario) return;
    evento.preventDefault();
    if (formulario === 'sintoma') {
      aplicar(escribirSintoma(vista.estado, vista.fecha, evento.target.elements.sintoma.value), 'detalle');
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
  for (const [clave, atributo] of [['pantalla', 'data-pantalla'], ['flecha', 'data-flecha'], ['toma', 'data-toma'], ['accion', 'data-accion'], ['nivel', 'data-nivel'], ['sintoma', 'data-sintoma'], ['cambio', 'data-cambio'], ['fecha', 'data-fecha']]) {
    if (datos[clave] !== undefined) return `[${atributo}="${CSS.escape(datos[clave])}"]`;
  }
  return null;
}

arrancar();
