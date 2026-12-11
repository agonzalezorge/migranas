# Decisiones

> Se agregan al final. Una decisión entra acá cuando no es obvia: qué se eligió,
> qué se descartó y por qué. Quien la tomó, entre paréntesis.

## D-001 · La escala es 1 a 5 con 0 = sin dolor, y sin anotar no es 0 (usuario)

Ver RN-01 y RN-02. Descartado: guardar el día sin anotar como `null` dentro de
un registro. Sin anotar es **no tener registro**, para que no haya un tercer
valor que algún cálculo trate como cero por accidente.

## D-002 · Mayo a noviembre se recodifican; diciembre no (usuario, 2026-12-11)

Tabla `1→1, 2-3→2, 4-5→3, 6-7→4, 8-10→5`. Diciembre ya está en 1-5 aunque su
encabezado diga 1-10. La regla es **por fecha**: los valores de diciembre caben
en las dos escalas, así que no se puede decidir mirándolos. Ver RN-08.

## D-003 · El 1 viejo es dolor leve y pasa a 1, no a 0 (usuario, 2026-12-11)

El registro viejo no tiene ningún 0. La importación no crea días sin dolor que
no estaban anotados como tales.

## D-004 · Las tomas del Excel entran sin hora, una por unidad (usuario, 2026-12-11)

Cada columna de medicación es un medicamento del catálogo con el nombre de la
categoría; un `2` en la celda son dos tomas ese día. **Sin hora**: se descartó
ponerles una hora fija (mediodía, 00:00) porque sería un dato falso que después
no se distingue de uno real. Las tomas nuevas sí llevan hora. Ver RN-10.

## D-005 · Un cambio de dosis es un período nuevo (usuario, 2026-12-11)

Descartado: un período por medicamento con la dosis como texto. Con eso CU-09 no
puede comparar antes y después de una subida de dosis. Ver CU-03.

## D-006 · Los tratamientos de los comentarios se cargan a mano (agente, 2026-12-11)

Los comentarios del Excel tienen los tratamientos en texto abreviado y libre. Se
descartó interpretarlos automáticamente: son pocos períodos, y un error de
lectura ahí falsea CU-09 sin avisar. El comentario entra como comentario del día
y los períodos se cargan con CU-03. **Decisión delegada: el usuario puede
cambiarla.**

## D-007 · Repositorio público, datos afuera (usuario eligió público; regla del agente, 2026-12-11)

El repositorio se creó público. Consecuencia: ningún dato real entra en él
(RN-09, regla 7 de `CLAUDE.md`). Los documentos describen la **forma** del Excel,
no su contenido; los tests usan datos inventados; `.gitignore` excluye `*.xlsx`
y respaldos. La alternativa —hacerlo privado— sigue abierta y no cambiaría
ninguna regla: los datos de salud igual no van en un repositorio.

## D-008 · La rejilla agrupa por día de la semana (agente, por delegación del usuario)

Siete bloques de lunes a domingo, hasta cinco filas cada uno, un mes por columna.
Ver CU-15, donde está el porqué completo.
