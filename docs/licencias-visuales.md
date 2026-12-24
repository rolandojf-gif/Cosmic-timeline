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
- En el nivel especulativo (Planck, inflación) no hay temperatura del modelo que dé un color: la escena usa un gris neutro (`SPECULATIVE_COLOUR`) y, en el recalentamiento, un blanco apenas cálido.
- Los tonos del gas neutro y de la red cósmica son elegidos (`DARK_GAS`, `YOUNG_GAS`, `LATE_GAS`): gris en la edad oscura, azulado con las primeras estrellas y cálido hacia hoy.

## `brightness`

**Brillo.** El brillo real de la radiación cambia en decenas de órdenes de magnitud (∝ T⁴). En pantalla:

- se apaga del todo por debajo del punto de Draper (798 K, `DRAPER_POINT_K`), donde un cuerpo negro deja de verse a simple vista; entre 798 K y 2970 K se enciende de forma gradual;
- por encima sigue el logaritmo de T, de `GLOW_AT_RECOMBINATION` a `GLOW_AT_ELECTROWEAK`; el recalentamiento es más brillante que cualquier otro instante (`REHEAT_PEAK`);
- durante la edad oscura el gas neutro no tiene luz propia. Se dibuja en gris muy oscuro para que se vea: en la realidad sería negro.

Resultado: la radiación deja de verse hacia los 3,15 millones de años (z ≈ 292), y la edad oscura es oscura por el dato.

## `haze`

**Bruma.** Antes de la última dispersión (z\* = 1089,8, Planck 2018) la luz no viaja libre: solo se ve un resplandor a muy corta distancia, sin ningún objeto. Después se despeja mientras 1 + z cae en un factor 1,5 (`HAZE_CLEARING_FACTOR`), y la superficie de la que llega esa luz se aleja. El momento es dato; la duración del fundido y la distancia dibujada son elecciones. En el último 5 % antes de la parada, el resplandor uniforme se adelgaza (`VEIL_AT_STOP`) para que se vean las manchas de esa superficie, que también es opaca.

## `plasma`

**Plasma.** El universo temprano era casi perfectamente uniforme: no había grumos ni filamentos. Una pantalla de color liso no transmite que se está dentro de un medio opaco y agitado, así que se añade un recurso gráfico, hecho con ruido tridimensional periódico (`src/scene/noise3d.ts`):

- **Planck**: grano gris fino, imagen abstracta de lo que no sabemos.
- **Inflación**: el mismo grano, estirado por igual en todas direcciones hasta quedar liso. Sin dirección preferente ni centro.
- **Recalentamiento**: todo el campo se enciende a la vez, liso.
- **Quarks y hadrones**: hilos de luz en tres capas con paralaje, que tiemblan (`spark`, `shimmer`). Sugieren agitación. No representan partículas, campos ni estructura, y su contraste está muy exagerado.
- **Nucleosíntesis**: los hilos se han apagado y queda un grano muy suave (`COLD_GRAIN`).

Los hilos, el grano y el temblor dependen solo de la temperatura y bajan de forma continua. En el cruce de QCD no cambia nada de golpe, porque es un cruce suave y no una transición de fase (HotQCD, en [`fuentes.md`](fuentes.md)). Un test lo comprueba.

## `cmbContrast`

**Contraste del fondo de microondas.** Las fluctuaciones reales de temperatura son de una parte en 100 000 ($\Delta T / T \sim 10^{-5}$). La escena las exagera unas diez mil veces (`CMB_CONTRAST_EXAGGERATION`). Las manchas se leen del mismo campo gaussiano de materia que después forma los filamentos, repetido a cuatro escalas y en tres capas de profundidad. No son el mapa de Planck, que se observa desde la Tierra, ni reproducen su espectro angular.

## `separation`

**Separación.** Entre el primer instante con valores del modelo y hoy, el factor de escala crece unas 2·10¹⁵ veces. La escena no lo muestra: dibuja siempre la misma caja periódica comóvil de 200 Mpc/h, como si la cámara se expandiera con ella. Lo que cambia es el agrupamiento, con desplazamientos $\psi(q)$ que escalan con el factor de crecimiento $D(a)$.

## `motion`

**Movimiento.** La cámara avanza despacio por el campo periódico y muestra su profundidad, sin bordes ni centro. Sin interacción, la escena sigue viva 20 s (`DRIFT_SECONDS`) y se detiene para no gastar energía. Con la pestaña oculta o con `prefers-reduced-motion`, la cámara permanece fija.

## `structure`

**Estructura.** La distribución de materia se calcula a partir de un campo gaussiano aleatorio con el espectro de potencia lineal $P(k) \propto k^{n_s} T(k)^2$ de Eisenstein y Hu (1998), normalizado a $\sigma_8 = 0,8102$ hoy (Planck 2018), con la aproximación truncada de Zel'dovich (Coles et al. 1993) y el crecimiento lineal $D(a)$ (Heath 1977). Ese campo es estadístico, no un mapa real.

El mismo campo se dibuja de dos formas:

- **Gas**: ocho volúmenes de densidad de $128^3$ ($64^3$ en móvil), uno por fase de crecimiento (`densityVolume.ts`). En cada instante se mezclan los dos más cercanos y se recorren con raymarching. Las fases tempranas se suavizan para que no asome la rejilla.
- **Puntos**: ver `density`.

Son elecciones: el umbral y el exponente que convierten densidad en luz (`gasFloor`, `gasPower`), la opacidad, y un relieve de ruido más fino que la resolución del volumen (`gasDetail`).

## `density`

**Número de partículas.** 524 288 puntos en escritorio y 131 072 en móvil (`PARTICLES_DESKTOP`, `PARTICLES_MOBILE`). Representan elementos de fluido de materia, no estrellas. Se eligen al azar entre los de la red de Zel'dovich, con más probabilidad donde la materia es densa, y cada uno lleva como peso la inversa de esa probabilidad: la luz media de cada región es la del conjunto completo. El reparto de brillos entre puntos vecinos es ilustrativo.

## `peaks`

**Encendido de galaxias.** Las galaxias y cúmulos se encienden en los picos de densidad lineal cuando la sobredensidad colapsada supera el umbral esférico $\delta_c = 1,686$. La escala de masa se calibra para que el pico más prominente empiece a brillar en el ancla de las primeras estrellas.

## `galaxySize`

**Tamaño de las galaxias.** Las galaxias en los picos se dibujan como sprites procedimentales orientados al azar (espirales o elípticas) cuyo tamaño aparente, concentración central y tono evolucionan con la edad, facilitando su identificación visual en la red de filamentos.

## `camera`

**Cámara y navegación interactiva.** La cámara está situada dentro de la caja periódica, mirando hacia el pico de densidad más masivo. El espacio se repite periódicamente en todas direcciones y los puntos se atenúan suavemente con la distancia, garantizando que no se aprecie ningún borde ni centro. En la vista general, el arrastre mira alrededor; Ctrl + rueda o el pellizco cambian el campo de visión, y el doble clic recupera el encuadre. Al pulsar la etiqueta galáctica, la cámara apunta al objeto y estrecha el campo de visión durante 1,5 s. En los dos hitos locales, el giro rodea el Sol o la Tierra, el desplazamiento del centro se limita al 12 % del ancho y el 7,5 % de la altura y el campo de visión se mantiene entre 40° y 72°. Al entrar o repetir una de esas paradas se recupera el encuadre inicial.

## `pointer`

**Puntero.** El movimiento del cursor gira la cámara 1,2° como máximo y deja una estela de segundo y medio que agita el plasma o aviva un poco el gas (`pointerField.ts`). Es una respuesta de la interfaz, sin significado físico. Se apaga con `prefers-reduced-motion`.

## `transitions`

**Pasos entre instantes.** Al cambiar de instante, la escena recorre el camino en 1,75 s (`TRANSITION_SECONDS`) con una curva suave de aceleración y frenado (`tween.ts`). Si el control se mueve durante el paso, el recorrido se redirige sin saltos de posición ni de velocidad. Con `prefers-reduced-motion` el cambio es instantáneo. El panel no espera: siempre muestra el instante elegido.

Las ventanas de aparición usan la edad del modelo en la parada correspondiente. El 5 % y el 0,5 % son fracciones de esa edad, no de la posición del deslizador. En la tabla se distingue el inicio de un efecto de su evolución posterior.

| Hito | Ventana visual |
| --- | --- |
| Planck | Grano desde el primer fotograma. La agitación se atenúa entre 10⁻⁴³ y 10⁻³⁶ s. |
| Inflación | El grano se estira de forma continua entre 10⁻³⁷·⁵ y 10⁻³² s, hasta quedar liso. |
| Recalentamiento | El encendido crece del 95 % al 100 % y mantiene el máximo hasta 10⁻²⁹·⁵ s. |
| Quarks | El plasma se enfría desde el fin del máximo hasta el cruce electrodébil, donde se alcanza el estado de quarks. |
| Hadrones | Sin ventana propia: brillo, hilos y temblor bajan con la temperatura, sin escalón en el cruce de QCD. |
| Nucleosíntesis | Sin ventana propia: los hilos ya se han apagado y queda la luz uniforme. |
| Recombinación | Las manchas aparecen del 95 % al 100 %. Después se despeja la bruma según la licencia de bruma. |
| Edad oscura | Al apagarse el brillo térmico aparece el gas neutro en gris, pleno al cruzar el punto de Draper. El contraste crece de forma logarítmica hasta Primeras estrellas. |
| Primeras estrellas | Los puntos y las galaxias se activan justo en la parada; el gas la cruza sin corte. El colapso de cada pico rige la aparición de su galaxia. |
| Reionización | Las regiones despejadas siguen la fracción de ionización, con los frentes más visibles en la parada y sin señal en los extremos. |
| Vía Láctea | La etiqueta identifica la galaxia desde la parada. El campo mantiene el crecimiento calculado. |
| Sistema Solar | La cámara se acerca a la galaxia señalada durante todo el tramo desde Vía Láctea, en tiempo logarítmico, y el disco aparece gradualmente con esa aproximación. La aproximación al planeta empieza en la parada solar. |
| Tierra | El seguimiento y el crecimiento ilustrativo se completan entre las paradas solar y terrestre. Se conserva el 42 % de opacidad del disco y se atenúa el fondo de galaxias un 90 %. |
| Hoy | Desde la Tierra hasta Hoy se disuelve la vista local y se recupera la red cósmica completa. |

## `grading`

**Etalonaje y postproceso.** La imagen pasa por la curva de tonos ACES, un halo suave sobre lo más luminoso (pirámide de seis niveles como máximo), un viñeteado y un ruido de un nivel de color que evita bandas. En el plasma opaco la saturación es 1, para respetar el tono de cuerpo negro, y el viñeteado casi desaparece; en la red cósmica es 1,08.

La resolución interna depende del equipo: hay un presupuesto de píxeles por nivel (`qualityTiers.ts`) que baja si los fotogramas no llegan a tiempo. El volumen se calcula a la mitad o a un tercio de esa resolución y se amplía. Nunca cambia un dato, solo la nitidez.

## `reionizationBubbles`

**Burbujas de reionización.** La fracción global de hidrógeno reionizado sale del modelo en tangente hiperbólica de Planck 2018 (`planck2018-vi`, `lewis2008`, con $z_{\mathrm{re}} = 7{,}82$ y $\Delta z = 0{,}5$: 50 % en la parada de reionización y ~98 % en la de la Vía Láctea). Las regiones despejadas ocupan esa misma fracción del volumen: el umbral se toma del histograma del propio campo suavizado. Crecen desde los lugares más densos hacia fuera. La forma de los bordes, el velo del gas neutro y el tono pálido de los frentes son licencia.

## `milkyWayPin`

**Posición de la Vía Láctea.** En la caja periódica de la red cósmica se señala ilustrativamente una galaxia espiral representativa para contextualizar espacialmente el nacimiento de nuestra galaxia, la posterior formación del Sistema Solar y el surgimiento de la Tierra.


## `localView`

**Primeros planos del Sistema Solar y la Tierra.** La cámara se acerca al Sol joven dentro de la galaxia que representa la Vía Láctea y sigue a la Tierra en formación por el plano del disco de polvo. Los cuerpos comparten perspectiva y movimiento de cámara con la red cósmica. Ampliamos los tamaños y las distancias locales para que se distingan. La trayectoria de la cámara, las órbitas, los ritmos de crecimiento y rotación, la superficie incandescente y los colores son ilustrativos. El crecimiento del campo galáctico y el tiempo entre épocas siguen el modelo.
