# Cambios

Formato de versión: `MAYOR.MENOR.PARCHE`. MENOR sube con cada función nueva,
PARCHE con cada arreglo. La versión vive en el archivo `VERSION` y la app la
muestra arriba a la derecha.

## 0.1.0 — 2026-12-11

### Agregado
- **El esqueleto.** La app abre desde un solo archivo, sin conexión, y muestra
  la fecha de hoy y su versión. Todavía no se puede anotar nada.
- **Las guardias de construcción**, que frenan el `build` si el archivo
  generado podría hablar con internet, si no se puede leer, si un módulo de
  `src/core/` toca el navegador o si dos módulos declaran el mismo nombre.
- **Un test que frena cualquier dato real** (planillas, respaldos) que se cuele
  al repositorio.
