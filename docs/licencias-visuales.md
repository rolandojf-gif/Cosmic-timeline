# Licencias visuales

La web separa lo que es dato de lo que es interpretación. Los valores físicos (tiempo, temperatura, factor de escala, corrimiento al rojo, ritmo de expansión, radios y orden de los eventos) salen del modelo o de mediciones citadas en [`fuentes.md`](fuentes.md) y nunca se ajustan para que algo "se vea mejor".

Todo lo demás es una licencia: una decisión de representación que no está en los datos. Cada licencia:

- se registra en `src/scene/visualMap.ts` (`VISUAL_LICENCES`), que es el único punto donde un dato se convierte en un parámetro visual;
- aparece en la línea de licencias de la página, que se genera desde ese registro, con su texto en español e inglés (`src/i18n/`, claves `licences.<id>`);
- tiene una entrada en este documento, con el mismo identificador como encabezado.

Los tests comprueban las tres cosas, así que una licencia no puede llegar a la pantalla sin declararse.

## `controlScale`

**Escala del control de tiempo.** El tiempo va de 5,4·10⁻⁴⁴ s a 13 800 millones de años: más de sesenta órdenes de magnitud. Con un control logarítmico puro, el Sistema Solar, la Tierra y hoy caerían en el último 0,3 % del recorrido, en el mismo píxel en un móvil.

Qué se hace:

- Cada parada tiene una posición fija en el control. Entre dos paradas, log t varía linealmente con la posición, de modo que el control es continuo, monótono y exactamente invertible.
- El ancho de cada tramo combina un reparto a partes iguales con su longitud logarítmica real: wᵢ = (1 − s)·Δᵢ/ΣΔ + s/n, con Δᵢ = log₁₀(tᵢ₊₁/tᵢ), n tramos y s = 0,6 (`DEFAULT_EQUAL_SHARE` en `src/timeline/scale.ts`). Ningún tramo baja del 5 %.
- Debajo del control, una regla con una marca por cada potencia de diez de tiempo (en segundos) muestra la escala real: donde las marcas se aprietan, el control comprime el tiempo; donde se separan, lo dilata.

Qué no se hace: el control no cambia ningún valor. La posición solo elige un instante; el panel muestra los valores del modelo en ese instante.

Posiciones de las paradas y comparación con la escala logarítmica pura: [`plan.md`](plan.md), §3.2 y §7.1.

## `colour`

**Color de la luz.** El color es el de un cuerpo negro a la temperatura del modelo: la ley de Planck ponderada con las funciones de color CIE 1931 (ajuste de Wyman, Sloan y Shirley 2013), convertida a sRGB (`src/scene/blackbody.ts`, fuentes en [`fuentes.md`](fuentes.md), sección «Color de la escena»). El color se calcula; la licencia está en cómo se usa:

- Por encima de 10⁶ K (`COLOUR_SATURATION_K`) el tono ya no cambia: es el límite de Rayleigh-Jeans, un blanco azulado. Esa luz es sobre todo ultravioleta, X o gamma; la pantalla solo muestra su parte visible.
- Por debajo del punto de Draper el color no se usa (la luz no se ve; ver `brightness`). El ajuste de las funciones de color no es fiable en ese extremo del espectro.
- En el nivel especulativo (Planck, inflación, recalentamiento) no hay temperatura del modelo que dé un color, así que la paleta es elegida: violeta e índigo en la espuma de Planck, añil en la inflación y del naranja al blanco cálido en el recalentamiento (`REHEAT_COLOUR`). Esos colores no indican energía ni temperatura.
- Los tonos del gas neutro, de la red cósmica y de los puntos son elegidos (`DARK_GAS`, `YOUNG_GAS`, `WEB_GAS`, `LATE_GAS`, `MATTER_PALETTE`): índigo muy oscuro en la edad oscura, azul con las primeras estrellas, violeta mientras se teje la red y dorado hacia hoy.

## `brightness`

**Brillo.** El brillo real de la radiación cambia en decenas de órdenes de magnitud (∝ T⁴). En pantalla:

- se apaga del todo por debajo del punto de Draper (798 K, `DRAPER_POINT_K`), donde un cuerpo negro deja de verse a simple vista; entre 798 K y 2970 K (`GLOW_FULL_FROM_K`) se enciende de forma gradual;
- por encima es constante (`PLASMA_LEVEL`): no indica cuánto más brillaban los quarks que la nucleosíntesis. El recalentamiento lleva un destello añadido (`REHEAT_FLASH`), y es el instante más luminoso;
- durante la edad oscura el gas neutro no tiene luz propia. Se dibuja en índigo muy oscuro para que se vea: en la realidad sería negro.

Resultado: la radiación deja de verse hacia los 3,15 millones de años (z ≈ 292), y la edad oscura es oscura por el dato.

## `haze`

**Niebla.** Antes de la última dispersión (z\* = 1089,8, Planck 2018) la luz no viaja libre: solo se ve un resplandor a muy corta distancia, sin ningún objeto. El momento es dato; lo demás es elegido:

- La niebla empieza a rasgarse en el último 12 % de la edad de ese instante (`FOG_LEAD`) y en la parada queda la mitad (`FOG_AT_STOP`). Detrás solo se ve la superficie de última dispersión, que también es opaca.
- Después se despeja mientras 1 + z cae en un factor 1,5 (`HAZE_CLEARING_FACTOR`).
- Que se abra a jirones y no por igual es un recurso gráfico.

## `plasma`

**Plasma.** El universo temprano era casi perfectamente uniforme: no había grumos, hilos ni gotas. Una pantalla de color liso no transmite que se está dentro de un medio opaco y agitado, así que cada época tiene su propio recurso gráfico, hecho con ruido tridimensional periódico (`src/scene/shaders/media.ts`):

- **Planck**: espuma de hilos violetas que se pliegan. Imagen abstracta de lo que no sabemos.
- **Inflación**: la espuma se estira en láminas de color añil hasta quedar casi lisa. En la imagen el estirón sigue un eje para que se lea; la expansión real es igual en todas direcciones.
- **Recalentamiento**: el campo prende en muchos sitios a la vez, sin centro, entre 10⁻³²·³⁵ y 10⁻³² s, y pasa por un destello blanco.
- **Quarks**: hilos de luz enredados. Sugieren agitación.
- **Hadrones**: los hilos se cierran en gotas (`confined`). Sugieren el confinamiento; no son protones ni están a escala.
- **Nucleosíntesis**: nubes tranquilas (`calm`) con destellos (`sparks`), que son más frecuentes en la parada. No representan reacciones contadas.

Ninguna de esas formas es estructura real, y su contraste está muy exagerado. Entre quarks y nucleosíntesis dependen de la temperatura de forma continua (los destellos, del tiempo): en el cruce de QCD no cambia nada de golpe, porque es un cruce suave y no una transición de fase (HotQCD, en [`fuentes.md`](fuentes.md)). Un test lo comprueba.

## `cmbContrast`

**Contraste del fondo de microondas.** Las fluctuaciones reales de temperatura son de una parte en 100 000 ($\Delta T / T \sim 10^{-5}$). La escena las exagera unas diez mil veces (`CMB_CONTRAST_EXAGGERATION`). Las manchas grandes se leen del mismo campo gaussiano de materia que después forma los filamentos; las pequeñas son ruido añadido para dar nitidez. El tono de cada mancha es el del cuerpo negro a un 30 % más o un 25 % menos que la temperatura del modelo, muy por encima de la diferencia real, y con un tinte añadido que las separa más. No son el mapa de Planck, que se observa desde la Tierra, ni reproducen su espectro angular.

## `separation`

**Separación.** Entre el primer instante con valores del modelo y hoy, el factor de escala crece unas 2·10¹⁵ veces. La escena no lo muestra: dibuja siempre la misma caja periódica comóvil de 200 Mpc/h, como si la cámara se expandiera con ella. Lo que cambia es el agrupamiento, con desplazamientos $\psi(q)$ que escalan con el factor de crecimiento $D(a)$.

## `motion`

**Movimiento.** La cámara avanza despacio por el campo periódico y muestra su profundidad, sin bordes ni centro. Sin interacción, la escena sigue viva 20 s (`DRIFT_SECONDS`) y se detiene para no gastar energía. Con la pestaña oculta o con `prefers-reduced-motion`, la cámara permanece fija.

## `structure`

**Estructura.** La distribución de materia se calcula a partir de un campo gaussiano aleatorio con el espectro de potencia lineal $P(k) \propto k^{n_s} T(k)^2$ de Eisenstein y Hu (1998), normalizado a $\sigma_8 = 0,8102$ hoy (Planck 2018), con la aproximación truncada de Zel'dovich (Coles et al. 1993) y el crecimiento lineal $D(a)$ (Heath 1977). Ese campo es estadístico, no un mapa real.

El mismo campo se dibuja de dos formas:

- **Gas**: ocho volúmenes de densidad de $128^3$ ($64^3$ en móvil), uno por fase de crecimiento (`densityVolume.ts`). En cada instante se mezclan los dos más cercanos y se recorren con raymarching a la resolución de la pantalla. Las fases tempranas se suavizan para que no asome la rejilla.
- **Puntos**: ver `density`.

Son elecciones: el umbral y el exponente que convierten densidad en luz (`gasFloor`, `gasPower`), la opacidad, y un relieve de ruido en hebras más fino que la resolución del volumen (`gasDetail`).

## `density`

**Número de partículas.** El campo tiene 8 388 608 puntos en escritorio (cuatro por cada celda de una rejilla de 128³) y 524 288 en móvil (dos por celda, 64³): `PARTICLES_DESKTOP` y `PARTICLES_MOBILE`. Representan elementos de fluido de materia, no estrellas. Una de cada cuatro celdas lleva además un halo ancho y tenue que hace continuos los filamentos, con un punto más brillante en su centro.

Cada punto parte de un lugar al azar dentro de su celda y se mueve con el desplazamiento de Zel'dovich interpolado en ese lugar. Solo se dibujan los bloques que caen en el encuadre y dentro del alcance; los demás no cambiarían la imagen. El número de puntos no es un dato.

Son elecciones: la densidad se convierte en luz con un exponente mayor que uno, los filamentos (dos ejes colapsados) reciben más luz, el contraste se amplifica mientras el real es bajo (`matterGain`) y el reparto de brillos entre puntos vecinos es ilustrativo.

## `peaks`

**Encendido de galaxias.** Las galaxias y cúmulos se encienden en los picos de densidad lineal cuando la sobredensidad colapsada supera el umbral esférico $\delta_c = 1,686$. La escala de masa se calibra para que el pico más prominente empiece a brillar en el ancla de las primeras estrellas.

## `galaxySize`

**Tamaño de las galaxias.** Las galaxias en los picos se dibujan como sprites procedimentales orientados al azar (espirales o elípticas) cuyo tamaño aparente, concentración central y tono evolucionan con la edad, facilitando su identificación visual en la red de filamentos.

## `camera`

**Cámara y navegación interactiva.** La cámara está situada dentro de la caja periódica, mirando hacia el pico de densidad más masivo. El espacio se repite periódicamente en todas direcciones y los puntos se atenúan suavemente con la distancia, garantizando que no se aprecie ningún borde ni centro. En la vista general, el arrastre mira alrededor; la rueda o el pellizco cambian el campo de visión, y el doble clic recupera el encuadre. Al pulsar la etiqueta galáctica, la cámara apunta al objeto y estrecha el campo de visión durante 1,5 s. En los dos hitos locales, el giro rodea el Sol o la Tierra, el desplazamiento del centro se limita al 12 % del ancho y el 7,5 % de la altura y el campo de visión se mantiene entre 40° y 72°. Al entrar o repetir una de esas paradas se recupera el encuadre inicial.

## `pointer`

**Puntero.** El movimiento del cursor gira la cámara 1,2° como máximo y deja una estela de segundo y medio que agita el plasma o aviva un poco el gas (`pointerField.ts`). Es una respuesta de la interfaz, sin significado físico. Se apaga con `prefers-reduced-motion`.

## `transitions`

**Pasos entre instantes.** Al cambiar de instante, la escena recorre el camino en 1,75 s (`TRANSITION_SECONDS`) con una curva suave de aceleración y frenado (`tween.ts`). Si el control se mueve durante el paso, el recorrido se redirige sin saltos de posición ni de velocidad. Con `prefers-reduced-motion` el cambio es instantáneo. El panel no espera: siempre muestra el instante elegido.

La reproducción reparte el recorrido a partes iguales entre las paradas (`journey.ts`). El tiempo avanza despacio justo después de cada una, para poder leer, y acelera camino de la siguiente. Hasta la recombinación va 1,6 veces más deprisa (`EARLY_PACE`), porque el plasma cambia poco.

Las ventanas de aparición usan la edad del modelo en la parada correspondiente. Los porcentajes son fracciones de esa edad, no de la posición del deslizador. En la tabla se distingue el inicio de un efecto de su evolución posterior.

| Hito | Ventana visual |
| --- | --- |
| Planck | Espuma desde el primer fotograma. Empieza a estirarse en 10⁻³⁹·⁵ s. |
| Inflación | Las láminas sustituyen a la espuma entre 10⁻³⁷·⁶ y 10⁻³⁶ s y se alisan hasta 10⁻³²·³⁵ s. |
| Recalentamiento | Prende entre 10⁻³²·³⁵ y 10⁻³² s, llega al destello máximo entre 10⁻³¹·² y 10⁻³⁰·⁴ s y se asienta en 10⁻²⁶ s. |
| Quarks | Los hilos del plasma asoman por debajo del destello y quedan solos en 10⁻²⁶ s. |
| Hadrones | Los hilos se cierran en gotas mientras la temperatura baja de seis veces la de la parada hasta la de la parada. |
| Nucleosíntesis | Las gotas se deshacen en nubes entre un tercio de la temperatura de los hadrones y tres veces la de la parada. Los destellos crecen y se apagan alrededor de ella. |
| Recombinación | La niebla se rasga del 88 % al 100 % de la edad de la parada. Después se despeja según la licencia de niebla. |
| Edad oscura | Al apagarse el brillo térmico aparece el gas neutro en índigo, pleno al cruzar el punto de Draper. El contraste crece de forma logarítmica hasta Primeras estrellas. |
| Primeras estrellas | Los puntos y las galaxias se activan justo en la parada; el gas la cruza sin corte. El colapso de cada pico rige la aparición de su galaxia. |
| Reionización | Las regiones despejadas siguen la fracción de ionización, con los frentes más visibles en la parada y sin señal en los extremos. |
| Vía Láctea | La etiqueta identifica la galaxia desde la parada. El campo mantiene el crecimiento calculado. |
| Sistema Solar | La cámara se acerca a la galaxia señalada durante todo el tramo desde Vía Láctea, en tiempo logarítmico, y el disco aparece gradualmente con esa aproximación. La aproximación al planeta empieza en la parada solar. |
| Tierra | El seguimiento y el crecimiento ilustrativo se completan entre las paradas solar y terrestre. Se conserva el 42 % de opacidad del disco y se atenúa el fondo de galaxias un 90 %. |
| Hoy | Desde la Tierra hasta Hoy se disuelve la vista local y se recupera la red cósmica completa. |

## `grading`

**Etalonaje y postproceso.** La imagen pasa por la curva de tonos AgX con algo más de contraste (`AGX_CONTRAST`), que lleva la luz más intensa hacia el blanco en vez de saturarla. El halo sale solo de lo que supera el blanco de la escena (`BLOOM_THRESHOLD`, con una entrada suave), en una pirámide de seis niveles como máximo. Se añade un viñeteado y un ruido de un nivel de color que evita bandas.

La saturación se refuerza en toda la línea temporal: 1,42 hasta la recombinación y 1,35 en la era de la materia. Por eso el tono de cuerpo negro se ve más intenso que el calculado, aunque el orden de los colores es el del modelo.

En escritorio la resolución interna es la de la pantalla (hasta 2 píxeles físicos por píxel CSS). Solo baja si el equipo no sostiene 30 fotogramas por segundo durante varios segundos (`qualityTiers.ts`). Nunca cambia un dato, solo la nitidez.

## `reionizationBubbles`

**Burbujas de reionización.** La fracción global de hidrógeno reionizado sale del modelo en tangente hiperbólica de Planck 2018 (`planck2018-vi`, `lewis2008`, con $z_{\mathrm{re}} = 7{,}82$ y $\Delta z = 0{,}5$: 50 % en la parada de reionización y ~98 % en la de la Vía Láctea). Las regiones despejadas ocupan esa misma fracción del volumen: el umbral se toma del histograma del propio campo suavizado. Crecen desde los lugares más densos hacia fuera. La forma de los bordes, el velo del gas neutro y el tono pálido de los frentes son licencia.

## `milkyWayPin`

**Posición de la Vía Láctea.** En la caja periódica de la red cósmica se señala ilustrativamente una galaxia espiral representativa para contextualizar espacialmente el nacimiento de nuestra galaxia, la posterior formación del Sistema Solar y el surgimiento de la Tierra.


## `localView`

**Primeros planos del Sistema Solar y la Tierra.** La cámara se acerca al Sol joven dentro de la galaxia que representa la Vía Láctea y sigue a la Tierra en formación por el plano del disco de polvo. Los cuerpos comparten perspectiva y movimiento de cámara con la red cósmica. Ampliamos los tamaños y las distancias locales para que se distingan. La trayectoria de la cámara, las órbitas, los ritmos de crecimiento y rotación, la superficie incandescente y los colores son ilustrativos. El crecimiento del campo galáctico y el tiempo entre épocas siguen el modelo.
