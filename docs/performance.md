# Rendimiento de la escena

Objetivo: 60 fps en escritorio y al menos 30 fps en un móvil medio, sin tener la GPU al 100 % en un portátil con gráfica integrada.

## Qué cuesta cada fotograma

| Parte | Escritorio, nivel alto | Dónde se regula |
| --- | --- | --- |
| Volumen (plasma, manchas, gas) | raymarching de 40 pasos a la mitad de resolución | `shaders/volume.ts`, `volumeDivisor` |
| Puntos | 524 288 vértices; los que no cambiarían la imagen no llegan al rasterizador | `shaders/matter.ts` |
| Galaxias | hasta unos 7 500 sprites | `shaders/galaxies.ts` |
| Bloom y composición | pirámide a partir de media resolución | `postprocess.ts` |

El campo de materia, los ocho volúmenes de densidad y la selección de puntos se calculan una sola vez en un Web Worker. La primera imagen no espera a ese cálculo.

## Calidad adaptativa

`qualityTiers.ts` define una escala de niveles. Cada nivel fija un presupuesto de píxeles, el divisor del volumen y un límite de fotogramas. El presupuesto es de píxeles y no un porcentaje: una pantalla 4K no cuesta más que una de 1440p. El controlador baja de nivel si los fotogramas no llegan a tiempo durante un rato sostenido y solo sube con margen claro.

## Cuándo se dibuja

- Reproducción, transición, gesto o movimiento del puntero: al ritmo del nivel.
- Sin interacción: la deriva sigue 20 s (`DRIFT_SECONDS`) y después no se dibuja ningún fotograma.
- Pestaña oculta: nada. Al volver no se acumula la deriva.
- `prefers-reduced-motion`: solo al cambiar de instante.

## Cómo medir

- `?fps` muestra fotogramas por segundo, nivel y, si el navegador lo permite, milisegundos de GPU.
- `?tier=high|medium|low` fija un nivel; `?fpscap=30|45|60` fija el límite de fotogramas.
- `?diag=novolume,nomatter,nogalaxies,nobloom` quita partes para saber cuál cuesta. Cambian la imagen a propósito.
- `node scripts/capture-scene.mjs <carpeta>` guarda capturas sin interfaz.

El contenedor de desarrollo no tiene GPU: las capturas salen de un renderizador por software y sus tiempos no dicen nada de un equipo real. Las medidas reales están pendientes.
