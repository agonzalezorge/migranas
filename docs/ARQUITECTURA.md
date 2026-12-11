# Arquitectura

> Cómo está armado el código hoy. Las decisiones con su porqué están en
> `DECISIONES.md`; acá está el resultado. Se actualiza en el mismo cambio que
> modifica la estructura.

## La forma

```
src/
  plantilla.html   el HTML con dos huecos: estilos y guión
  estilos.css
  core/            lógica pura, sin navegador. Se prueba con node --test.
    fechas.js      fechas de calendario, día de la semana, fecha larga
    html.js        escapar texto para las pantallas
  datos/           (T-003) guardar, leer, respaldar, importar
  ui/
    app.js         arranca la app y dibuja la pantalla
tools/
  build.mjs        concatena src/ en dist/migranas.html, con las guardias
  privacidad.mjs   guardia: cero red
  sintaxis.mjs     guardia: el guión se puede leer
  navegador.mjs    guardia: core/ no toca el navegador
  datos-reales.mjs comprobación: ningún dato real en el repositorio
test/              node --test
dist/
  migranas.html    lo que se abre en el celular (se commitea)
```

## Cómo se construye

`tools/build.mjs` lee los módulos **en el orden de la lista `MODULOS`**, les
saca `import` y `export`, y los pega dentro de una función en la plantilla. En
el camino, y antes de escribir nada, frena si:

1. un módulo importa otro que no está en la lista, o que está después;
2. dos módulos declaran el mismo nombre;
3. un archivo de `src/core/` usa `document`, `window`, `localStorage`, etc.;
4. el guión resultante no se puede leer;
5. el HTML resultante tiene cualquier forma de salir a internet.

La versión sale del archivo `VERSION` y queda en `__MIGRANAS_VERSION__`.

## Por qué así

- **Un solo HTML**: se abre desde el disco del celular, sin servidor y sin
  instalar nada. Es lo que permite "cero red" sin esfuerzo.
- **Por qué hay que construir**: el navegador bloquea los módulos de
  JavaScript abiertos desde `file://`. Para tener el código partido en archivos
  y a la vez un solo archivo final, se pegan al construir.
- **`core/` sin navegador**: lo que calcula promedios se prueba con
  `node --test` sin simular un navegador. Los cálculos son lo que no puede
  mentir (RN-02), así que son lo que más tests tiene que tener.
- **Concatenar en vez de usar un empaquetador**: cero dependencias. El precio es
  que el constructor verifica a mano lo que un empaquetador verificaría: esas
  son las guardias.
- **`package.json` sin dependencias**: existe solo para decirle a Node que los
  `.js` son módulos (`"type": "module"`). No hace falta `npm install`.
