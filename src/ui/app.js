// La app: lo único que junta las piezas con el navegador. Lee lo guardado,
// dibuja la pantalla, escucha los toques y guarda.
//
// Todo lo que se puede probar sin navegador vive en otro lado —`core/anotar.js`
// decide qué cambia con cada toque, `datos/almacenamiento.js` guarda,
// `ui/pantallas/` devuelve texto—, y por eso este archivo es corto: lo que
// queda acá solo se puede ver en el recorrido por el navegador.

import { fechaLocalISO, esFecha } from '../core/fechas.js';
import { elegirNivel, fijarHora, alternarSintoma, escribirSintoma } from '../core/anotar.js';
import { prepararLaWeb } from '../datos/instalacion.js';
import { almacenDelNavegador, leerEstado, guardarEstado, puedeGuardarAlgo } from '../datos/almacenamiento.js';
import { dibujarInicio } from './pantallas/inicio.js';

function arrancar() {
  const raiz = document.getElementById('app');
  const almacen = almacenDelNavegador();
  const lectura = leerEstado(almacen);
  const guarda = puedeGuardarAlgo(almacen);

  let hoy = fechaLocalISO(new Date());
  const vista = { estado: lectura.estado, fecha: hoy, mensaje: null };

  function dibujar() {
    // Redibujar reemplaza los botones: se recuerda cuál tenía el foco para
    // devolvérselo, y que el teclado o un lector de pantalla no vuelvan al
    // principio en cada toque.
    const foco = claveDelFoco(document.activeElement);
    raiz.innerHTML = dibujarInicio({
      version: globalThis.__MIGRANAS_VERSION__, hoy, lectura, guarda, ...vista,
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
    vista.estado = resultado.estado;
    vista.mensaje = resultado.aviso ? { tipo: 'aviso', texto: resultado.aviso, lugar } : null;
    dibujar();
  }

  function irA(fecha) {
    if (!esFecha(fecha) || fecha > hoy) return;
    vista.fecha = fecha;
    vista.mensaje = null;
    dibujar();
  }

  raiz.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-accion]');
    if (!boton || boton.disabled) return;
    const { accion } = boton.dataset;
    if (accion === 'nivel') aplicar(elegirNivel(vista.estado, vista.fecha, Number(boton.dataset.nivel)), 'dia');
    if (accion === 'sintoma') aplicar(alternarSintoma(vista.estado, vista.fecha, boton.dataset.sintoma), 'detalle');
    if (accion === 'ir-a-fecha') irA(boton.dataset.fecha);
  });

  raiz.addEventListener('change', (evento) => {
    const campo = evento.target.dataset.cambio;
    if (campo === 'fecha') irA(evento.target.value);
    if (campo === 'horaInicio' || campo === 'horaFin') {
      aplicar(fijarHora(vista.estado, vista.fecha, campo, evento.target.value), 'detalle');
    }
  });

  raiz.addEventListener('submit', (evento) => {
    if (!evento.target.matches('[data-formulario="sintoma"]')) return;
    evento.preventDefault();
    aplicar(escribirSintoma(vista.estado, vista.fecha, evento.target.elements.sintoma.value), 'detalle');
  });

  // Instalada en el teléfono, la app no se cierra: queda en segundo plano y
  // vuelve al día siguiente tal como estaba. Si se dejó en "hoy" y ya es otro
  // día, "hoy" tiene que pasar a ser el día nuevo; si no, se anotaría el dolor
  // de hoy en la fecha de ayer.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const nuevoHoy = fechaLocalISO(new Date());
    if (nuevoHoy === hoy) return;
    if (vista.fecha === hoy) vista.fecha = nuevoHoy;
    hoy = nuevoHoy;
    dibujar();
  });

  dibujar();

  // Primero la app, después las comodidades de la versión publicada. Ninguna
  // lanza errores, y desde el archivo bajado no hacen nada.
  prepararLaWeb(document, navigator, location.protocol);
}

/** Un selector que vuelve a encontrar el mismo control después de redibujar. */
function claveDelFoco(elemento) {
  const datos = elemento?.dataset;
  if (!datos) return null;
  for (const [clave, atributo] of [['flecha', 'data-flecha'], ['nivel', 'data-nivel'], ['sintoma', 'data-sintoma'], ['cambio', 'data-cambio'], ['fecha', 'data-fecha']]) {
    if (datos[clave] !== undefined) return `[${atributo}="${CSS.escape(datos[clave])}"]`;
  }
  return null;
}

arrancar();
