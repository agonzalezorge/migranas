# Migrañas — instrucciones para agentes

Registro diario de dolor de cabeza en un solo archivo HTML, offline, con los
datos en el dispositivo del usuario y sin ninguna petición de red.

## Antes de tocar código, leer en este orden

1. **`docs/PLAN.md`** — qué hay que hacer ahora. **Sin instrucción específica del
   usuario, este archivo manda.**
2. **`docs/PRODUCTO.md`** — qué hace la app, casos de uso y reglas de negocio.
3. **`docs/LECCIONES.md`** — las trampas en las que este proyecto ya cayó.
4. `docs/ARQUITECTURA.md` y `docs/DECISIONES.md` — cómo está armado y por qué.
5. `docs/USO.md` — cómo se abre y se publica, desde el lado del usuario.

El instructivo original (escrito desde Viajecor) ya está volcado en estos
documentos; no hace falta buscarlo.

## Comandos

```bash
node tools/build.mjs      # genera dist/migranas.html y public/
node --test               # corre los tests
```

La app se publica en Vercel desde `main` (D-013, `docs/USO.md`). `public/` no se
commitea: lo arma Vercel con el mismo build.

Sin `npm install`: el proyecto **no tiene dependencias**.

## Las siete reglas que no se rompen

1. **Cero red.** Ni una petición a internet, ni una fuente de un CDN, ni un
   `fetch`. Es la razón de ser de la app: acá hay datos de salud. Una guardia de
   construcción lo verifica en cada `build`.
2. **`core/` no toca el navegador.** Si un archivo de `src/core/` menciona
   `document`, `window` o `localStorage`, está mal ubicado.
3. **Un día sin anotar NO es un día sin dolor.** Son tres estados distintos y
   ninguno se puede confundir con otro: *sin dolor* (0), *con dolor* (1 a 5) y
   *sin anotar* (no hay registro). Un promedio que cuente los días sin anotar
   como ceros dice que estás mejor de lo que estás. Ver RN-02.
4. **Ningún cálculo tiene un límite de filas escrito a mano.** Así es como una
   planilla empieza a mentir en silencio el día que pasa de la fila 1000.
5. **Todo texto que agrupe se normaliza** antes de comparar: `Ibuprofeno` e
   `ibuprofeno ` son el mismo medicamento.
6. **La app cuenta, no interpreta.** Muestra números y gráficos; no diagnostica,
   no aconseja, no alarma y no sugiere cambiar ninguna medicación. Los umbrales
   los fija el usuario con lo que le dijo su médico. Ver RN-05.
7. **El repositorio es público: ningún dato real entra en él.** Ni el Excel, ni
   un respaldo, ni niveles de dolor, ni nombres de medicamentos o dosis del
   usuario, ni conteos sacados de sus datos — tampoco en documentos, tests,
   mensajes de commit o capturas. Los tests usan datos inventados. Ver RN-09.

## Al terminar una tarea

En el **mismo commit** que el código:

- Marcar el caso de uso como hecho en `docs/PRODUCTO.md`.
- Actualizar el estado de la tarea en `docs/PLAN.md`.
- Anotar la decisión no trivial en `docs/DECISIONES.md` (agregando al final).
- Anotar la trampa descubierta en `docs/LECCIONES.md` (agregando al final).
- **Subir `VERSION`** (MENOR si es una función nueva, PARCHE si es un arreglo) y
  abrirle su entrada en `CHANGELOG.md`. El usuario lee ese número arriba a la
  derecha en la app para saber si ya le llegó el cambio: una versión que no se
  mueve le miente.
- Regenerar y commitear `dist/migranas.html`.

Una tarea no está terminada si los documentos quedaron atrás.

**Y después, publicarla: el agente sube a `main`**, sin pedirle al usuario que
mergee (decidido por el usuario el 2026-12-11, D-014). Vercel publica `main`
solo, y el usuario recibe el cambio la próxima vez que abre la app. Por eso se
sube a `main` **solo lo terminado**: tests en verde, ronda de mutaciones y
recorrido en el navegador hechos, documentos al día. Lo que está a medias
espera en la rama de trabajo. Si `main` tiene commits que la rama no tiene, se
mergean, nunca se fuerza el push.

## Cómo se prueba, que no es solo correr los tests

1. **`node --test` en verde** no alcanza para decir que algo funciona.
2. **Ronda de mutaciones** después de cada módulo: cambiá el código a propósito
   (invertí una comparación, sacá una guarda, cambiá un signo) y mirá si algún
   test se queja. Una mutación que sobrevive significa una de dos cosas: falta un
   test, o ese código es redundante y hay que borrarlo. Las dos respuestas son
   buenas; dejarlo como está no.
3. **Recorrido en el navegador** para cualquier cambio de pantalla, con
   Playwright en 390×900. Hay errores que ningún test de este proyecto puede ver
   —estilos que no se aplican, botones que no llevan a ningún lado, una página
   que se ensancha y encoge la app entera— y todos aparecieron ahí.
4. **Una guardia de construcción hay que probarla rompiendo algo real, en el
   archivo donde el error ocurre.** Probarla en un fragmento inventado no es
   probarla.

## Cómo hablarle al usuario

El usuario está aprendiendo a construir software. El acuerdo:

- **Explicar el porqué**, no solo el qué. Una decisión técnica sin una frase que
  la justifique es una oportunidad de aprendizaje perdida.
- **No decir que algo funciona sin probarlo.** "Debería andar" y "lo probé y
  anda" se escriben distinto.
- **Las decisiones de producto son del usuario**, no del agente. Ante dos
  interpretaciones razonables, preguntar — o decir cuál se eligió y por qué, para
  que pueda corregir.
- **Avisar los riesgos reales antes de correrlos**: borrar datos, recodificar un
  historial, cambiar algo que no se puede deshacer.
- **No publicar nada** sin que lo pidan explícitamente.
- Responder en español.
