# Rendimiento de la escena

Regla: en escritorio la calidad manda. La escena arranca en cualquier equipo a la resolución de la pantalla, con todas las partículas y todos los halos. Si los fotogramas no llegan a tiempo se cede primero en fotogramas por segundo, no en imagen. En móvil el objetivo es al menos 30 fps.

## Qué cuesta cada fotograma

| Parte | Escritorio | Dónde se regula |
| --- | --- | --- |
| Medio (espuma, láminas, plasma, niebla, gas) | una pasada a pantalla completa y resolución nativa; dos mientras se funden | `shaders/media.ts`, `mediumLayer.ts` |
| Gas de la era de la materia | 36 pasos por píxel; una sola lectura en las regiones vacías | `GAS_STEPS` |
| Puntos | campo de 8,4 millones; solo se envían los bloques a la vista | `particleField.ts`, `shaders/matter.ts` |
| Halos | una de cada cuatro celdas | `HALO_EVERY` |
| Galaxias | hasta unos 7 500 sprites | `shaders/galaxies.ts` |
| Bloom y composición | pirámide a partir de media resolución | `postprocess.ts` |

El campo de materia, los ocho volúmenes de densidad y los bloques se calculan una sola vez en un Web Worker. La primera imagen no espera a ese cálculo.

## Trabajo que se ahorra sin tocar la imagen

- **Bloques a la vista.** Las partículas se agrupan en 4 096 bloques de 8³ celdas. En cada fotograma la CPU descarta los que no pueden caer en el encuadre ni dentro del alcance, contando con su desplazamiento. Un test comprueba que no se pierde ninguna partícula visible.
- **Posición en la GPU.** El desplazamiento vive en dos texturas 3D de 16 bits por canal. No hay un buffer de posiciones por partícula.
- **Halos anchos.** A partir de 32 píxeles (`HALO_BUFFER_FROM`) los halos se suman en un buffer de la mitad de lado, porque son manchas suaves sin detalle fino. Comparado en 4K en la Vía Láctea con los halos a tamaño completo, el 98,3 % de los valores de color es idéntico y el resto difiere en un nivel de 255.
- **Medio único.** Cada época usa su propio shader, así que ninguna paga por las demás.

## Calidad adaptativa

`qualityTiers.ts` define una escala por tipo de equipo.

| Escritorio | Resolución | Fotogramas |
| --- | --- | --- |
| 1, inicio | nativa, hasta 2 px por píxel CSS | 60 |
| 2 | igual | 45 |
| 3 | igual | 30 |
| 4 | hasta 1,5 px, al 75 % | 30 |
| 5 | hasta 1 px, al 60 % | 30 |

Los niveles 4 y 5 solo se alcanzan si el equipo no sostiene 30 fps durante varios segundos (`STRUGGLE_MS`). `setQualityLock(true)` los prohíbe. El número de partículas y los halos no cambian en ningún nivel. Se vuelve a subir con margen claro, y cada reintento fallido espera el doble.

## Cuándo se dibuja

- Reproducción, transición, gesto o movimiento del puntero: al ritmo del nivel.
- Sin interacción: la deriva sigue 20 s (`DRIFT_SECONDS`) y después no se dibuja ningún fotograma.
- Pestaña oculta: nada. Al volver no se acumula la deriva.
- `prefers-reduced-motion`: solo al cambiar de instante.

## Cómo medir

- `?fps` muestra fotogramas por segundo, nivel, vértices enviados y, si el navegador lo permite, milisegundos de GPU.
- `?tier=max|adapted` fija un nivel; `?fpscap=30|45|60` fija el límite de fotogramas.
- El menú ofrece «Resolución: siempre máxima», que impide bajar de nivel en ese navegador.
- `?diag=novolume,nomatter,nogalaxies,nobloom` quita partes para saber cuál cuesta. Cambian la imagen a propósito.
- `node scripts/capture-scene.mjs <carpeta>` guarda capturas sin interfaz.

El contenedor de desarrollo no tiene GPU: las capturas salen de un renderizador por software y sus tiempos no dicen nada de un equipo real. Las medidas reales están pendientes.
