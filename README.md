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
| H | Oculta o muestra la interfaz y conserva las pausas automáticas. También funciona con Mayús. | Toggle the interface without changing automatic stops. Shift + H works too. |
| F | Alterna la pantalla completa cuando el navegador la permite. | Toggle fullscreen when supported. |
| Esc | Sale de ambos modos o cierra las interpretaciones o el panel. | Leave both modes or close the interpretations or science drawer. |
| Mayús + F / Shift + F | Muestra los FPS reales y el tiempo de GPU disponible. | Show measured FPS and GPU time when available. |
| Espacio / Space | Reproduce o pausa. | Play or pause. |
| [ / ] | Salta entre hitos. Las flechas ajustan el tiempo con el deslizador activo. | Step through milestones. Arrow keys fine-tune the focused slider. |

Arrastra para mover la imagen con el cursor. Usa Mayús y arrastre para desplazarte lateralmente y la rueda o un pellizco para el zoom. En el Sistema Solar y la Tierra, el giro y el zoom se limitan para mantener el sujeto visible. Vuelve a pulsar la parada o haz doble clic para recentrar.

Drag to move the view with the pointer. Shift-drag to pan and scroll or pinch to zoom. Orbit and zoom are bounded at the Solar System and Earth stops. Select the current stop again or double-click to recenter.

### Enlaces de prueba / Test links

`?epoch=` admite identificadores ingleses y alias en español, como `?epoch=sistema-solar` y `?epoch=tierra`. El idioma de la pantalla se elige con `?lang=es` o `?lang=en`. Para un instante exacto, `?t=` expresa segundos desde el inicio.

`?epoch=` accepts English IDs and Spanish aliases in either language. Use `?lang=es` or `?lang=en` for the interface and `?t=` for elapsed seconds.

[Recombinación](https://cosmic-timeline.netlify.app/?lang=es&epoch=recombination) · [Edad oscura](https://cosmic-timeline.netlify.app/?lang=es&epoch=darkAges) · [Primeras estrellas](https://cosmic-timeline.netlify.app/?lang=es&epoch=firstStars) · [Vía Láctea](https://cosmic-timeline.netlify.app/?lang=es&epoch=milkyWay) · [Sistema Solar](https://cosmic-timeline.netlify.app/?lang=es&epoch=solarSystem) · [Tierra](https://cosmic-timeline.netlify.app/?lang=es&epoch=earth)

**Rendimiento.** En escritorio, ↕ indica modo automático. El botón recorre Auto → 60 → 45 → 30 → Auto. La selección manual y `?fpscap=` tienen prioridad. Móvil mantiene su preferencia fija. Auto empieza a 30 FPS y comprueba la cadencia en ventanas de unos 2 s. Para subir exige unos 6 s estables y un margen de GPU del 25 % para el nivel siguiente. Sin mediciones de GPU exige que el trabajo de CPU use menos de la mitad del presupuesto siguiente y que los refrescos del navegador promedien como máximo 17,2 ms. Una sobrecarga sostenida baja un nivel. Entre cambios hay al menos 5 s y, tras una bajada, se esperan 20 s para volver a subir. Las pausas interrumpen la medición. La CPU solo aproxima el margen de la GPU.

**Performance.** Desktop cycles through Auto (↕) → 60 → 45 → 30 → Auto. Manual selection and `?fpscap=` take priority. Mobile keeps its fixed preference. Auto starts at 30 FPS, samples roughly 2 s windows and requires about 6 s of stable pacing with 25% GPU headroom for the next tier. Without GPU samples it requires CPU work below half the next budget and browser refresh intervals averaging at most 17.2 ms. Sustained overload drops one tier. Changes are at least 5 s apart and promotions wait 20 s after a drop. Pausing interrupts sampling. CPU time is only a proxy for GPU headroom.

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

GitHub Actions ejecuta `npm run verify` en cada PR con la versión de Node de `.nvmrc`. Netlify ejecuta `npm run verify` y publica `dist/`. Si un test de fidelidad falla, no se despliega.

## Idiomas

Español e inglés. Los textos viven en `src/i18n/`; las cifras nunca están en los textos, se insertan desde el modelo.

## Créditos

Inspiración de calidad visual: [helios-solar](https://helios-solar-8fn.pages.dev/). No se ha reutilizado su código ni su diseño.
