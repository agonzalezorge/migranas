# Arquitectura

> Cómo está armado el código. Todavía no hay código: esto es lo planeado, y se
> reescribe en T-001 con lo que efectivamente quede.

## La forma

```
src/
  core/      lógica pura: modelo, cálculos, recodificación. Sin navegador.
  datos/     guardar, leer, respaldar, importar. Toca localStorage.
  ui/        pantallas. Toca document.
  estilos.css
tools/
  build.mjs  concatena src/ en dist/migranas.html y corre las guardias
test/        node --test
dist/
  migranas.html   lo que se abre en el celular (se commitea)
```

## Por qué así

- **Un solo HTML**: se abre desde el disco del celular, sin servidor y sin
  instalar nada. Es lo que permite "cero red" sin esfuerzo.
- **`core/` sin navegador**: lo que calcula promedios se puede testear con
  `node --test` sin simular un navegador. Los cálculos son lo que no puede
  mentir (RN-02), así que son lo que más tests tiene que tener.
- **Concatenar en vez de usar un empaquetador**: cero dependencias. El precio es
  que el constructor tiene que verificar a mano lo que un empaquetador
  verificaría (nombres repetidos, imports que faltan): esas son las guardias.
