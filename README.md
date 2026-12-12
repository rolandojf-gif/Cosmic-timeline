# Cosmic Timeline

Un recorrido interactivo por la historia del universo, desde la época de Planck hasta hoy. Un control de tiempo permite situarse en cualquier instante de los 13.800 millones de años y ver los valores físicos de ese momento: tiempo, temperatura, factor de escala, corrimiento al rojo, ritmo de expansión y radio de la región que hoy observamos.

*An interactive journey through the history of the universe. English version available in the app.*

## Principios

1. **Los datos son siempre reales; la imagen es una interpretación; la web dice cuándo interpreta.**
2. **Sin licencia**: tiempos, temperaturas, factor de escala, corrimiento al rojo, radio de la región que hoy observamos y orden de los eventos. Salen de un modelo cosmológico publicado o de mediciones citadas.
3. **Con licencia declarada**: colores, densidad de partículas, cámara, ritmo de transiciones y escala del control. Una línea visible en la página enumera cada una.
4. **Nunca** se representa el Big Bang como una explosión vista desde fuera o con un centro. Se muestra una región del espacio expandiéndose desde dentro.
5. **Cinematográfico pero sobrio**: sin gamificación, sin cuentas, sin backend.

## Qué es dato y qué no

Cada instante lleva un nivel epistémico:

- **Observado**: contrastado con observaciones (nucleosíntesis, fondo de microondas, galaxias, dataciones).
- **Física conocida, extrapolada**: física de partículas probada en laboratorio, aplicada a energías que el universo temprano alcanzó según el modelo.
- **Especulativo**: inflación y época de Planck. La web lo dice y no muestra valores que el modelo no puede dar.

## Física

- Modelo ΛCDM plano con radiación, materia y energía oscura.
- Parámetros de Planck 2018 (TT,TE,EE+lowE+lensing+BAO).
- Radiación corregida con los grados de libertad efectivos del Modelo Estándar en el universo temprano.
- Todo se precalcula al cargar la página, en el navegador.
- Tests de fidelidad frente a valores publicados (edad, recombinación, igualdad materia-radiación, energía oscura) y tests numéricos frente a soluciones analíticas.

El universo puede ser infinito, así que la web nunca habla de su "tamaño": muestra el **radio de la región que hoy observamos** (≈ 46 000 millones de años luz hoy) tal como era en cada instante.

Fuentes completas en [`docs/fuentes.md`](docs/fuentes.md). Plan aprobado y siguiente fase en [`docs/plan.md`](docs/plan.md).

## Estado

En construcción. La versión 1 llega en cuatro pasos: física, épocas y control, interfaz (control, panel y textos en español e inglés) y escena de partículas. Los cuatro están hechos; la escena espera revisión. Ver [`docs/plan.md`](docs/plan.md).

Lo que la web interpreta, y por qué, está en [`docs/licencias-visuales.md`](docs/licencias-visuales.md).

## Controles de vista / View controls

| Tecla / Key | Español | English |
| --- | --- | --- |
| H | Oculta la interfaz y suspende las pausas automáticas. El ojo vuelve a mostrar los controles. | Hide controls and suspend automatic stops. The eye restores the controls. |
| F | Alterna la pantalla completa cuando el navegador la permite. | Toggle fullscreen when supported. |
| Esc | Sale de ambos modos o cierra las interpretaciones o el panel. | Leave both modes or close the interpretations or science drawer. |
| Mayús + F / Shift + F | Muestra los FPS reales y el tiempo de GPU disponible. | Show measured FPS and GPU time when available. |
| Espacio / Space | Reproduce o pausa. | Play or pause. |
| [ / ] | Salta entre hitos. Las flechas ajustan el tiempo con el deslizador activo. | Step through milestones. Arrow keys fine-tune the focused slider. |

**Rendimiento.** En escritorio, ↕ indica el límite automático. Se inicia en 30 FPS porque el coste cambia con la escena, resolución y GPU. Muestreamos el tiempo de GPU de forma asíncrona y la cadencia efectiva en ventanas de unos 2 s. Con un margen de GPU del 25 % para el nivel siguiente durante unos 6 s, el límite sube de 30 a 45 y luego a 60. Si la GPU supera el presupuesto o el intervalo medio se excede más de un 6 %, baja un nivel. Hay al menos 5 s entre cambios y 20 s de espera para reintentar una subida tras una bajada. Las pausas interrumpen la medición. Sin temporizador de GPU o en una prueba de diagnóstico de capas se conserva el límite inicial. El botón fija la elección hasta recargar y `?fpscap=` fija un límite inicial manual. En móvil se mantiene el límite fijo y la preferencia guardada.

**Performance.** On desktop, ↕ marks an adaptive cap. The scene starts at 30 FPS because cost varies with the scene, resolution and GPU. We sample asynchronous GPU time and actual frame intervals in roughly 2 s windows. With 25% GPU headroom for the next tier over about 6 s, the cap rises from 30 to 45 to 60. It drops one tier if GPU time exceeds the budget or average intervals exceed it by over 6%. Changes are at least 5 s apart, with a 20 s wait before retrying a higher tier after a drop. Pausing interrupts sampling. Without GPU timers or during layer diagnostics the starting cap stays fixed. The button overrides adaptation until reload and `?fpscap=` sets a manual starting cap. Mobile keeps its fixed cap and saved preference.

## Desarrollo

Requisitos: Node (versión en `.nvmrc`).

```sh
npm install
npm run dev        # servidor local
npm test           # tests (Vitest)
npm run typecheck  # TypeScript estricto
npm run verify     # typecheck + tests + build: lo mismo que ejecuta Netlify
```

La fixture de referencia se regenera con `python3 scripts/gen-reference.py` (requiere astropy y scipy; solo desarrollo).

Stack: TypeScript, Vite, Vitest y three.js. Sin framework de aplicación ni backend.

## Despliegue

Netlify ejecuta `npm run verify` y publica `dist/`. Si un test de fidelidad falla, no se despliega.

## Idiomas

Español e inglés. Los textos viven en `src/i18n/`; las cifras nunca están en los textos, se insertan desde el modelo.

## Créditos

Inspiración de calidad visual: [helios-solar](https://helios-solar-8fn.pages.dev/). No se ha reutilizado su código ni su diseño.
