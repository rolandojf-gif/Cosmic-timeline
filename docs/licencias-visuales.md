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
- En el nivel especulativo (Planck, inflación) no hay temperatura del modelo: la escena usa un velo violeta-pizarra uniforme para Planck y un índigo oscuro casi uniforme e isótropo para la inflación, iluminándose en blanco incandescente durante el recalentamiento térmico del Big Bang caliente.

## `brightness`

**Brillo.** El brillo real de la radiación cambia en decenas de órdenes de magnitud (∝ T⁴). En pantalla:

- se apaga del todo por debajo del punto de Draper (798 K, `DRAPER_POINT_K`), donde un cuerpo negro deja de verse a simple vista; entre 798 K y 2970 K se enciende de forma gradual;
- por encima de 2970 K sigue el logaritmo de T, de 0,55 a 1 en 10¹² K;
- durante la Edad oscura, capas volumétricas difusas de gas neutro se desplazan despacio y se agrupan en filamentos y nudos a medida que avanza la época, con tinte que se enfría desde el último resplandor del fondo de microondas. Sin fuentes puntuales: se apagan las capas de puntos, halos y galaxias hasta Primeras estrellas. Contraste exagerado y deriva temporal ilustrativos, declarados en la licencia `brightness`.

Resultado: la radiación deja de verse hacia los 3,15 millones de años (z ≈ 292), y la edad oscura es oscura por el dato.

## `haze`

**Bruma.** Antes de la última dispersión (z\* = 1089,8, Planck 2018) la luz no viaja libre: la escena es una bruma luminosa en la que las partículas apenas se distinguen y el fondo brilla. Después, la bruma se despeja mientras 1 + z cae en un factor 1,5 (`HAZE_CLEARING_FACTOR`). El momento es dato; la duración del fundido es elección.

## `plasma`

**Plasma y homogeneidad.** El medio temprano se muestra mediante un raymarching volumétrico continuo sobre una textura periódica de ruido tridimensional (`src/scene/noise3d.ts`), priorizando el principio de homogeneidad creciente hacia el pasado (sin filamentos turbulentos ni grumos inventados), pero sin caer en un campo de color plano: un velo térmico volumétrico con deriva lenta y ondulación suave a varias profundidades hace sentir la presión y la opacidad de estar dentro del plasma. El contraste de las microfluctuaciones está exagerado y declarado (las reales son de una parte en cien mil) y su intensidad sigue a la época, máxima en el plasma de quarks y nula una vez transparente el universo:

- **Época de Planck**: velo epistémico violeta-pizarra casi uniforme y sin estructura ni turbulencia («aquí no sabemos»).
- **Inflación cósmica**: vacío índigo oscuro casi completamente uniforme e isótropo, con fluctuaciones suaves e isótropas apenas perceptibles (sin hebras ni dirección preferente).
- **Recalentamiento / Big Bang caliente**: calentamiento térmico uniforme e isótropo en todo el campo visual (sin centro ni filamentos turbulentos), enfriándose de forma continua hasta coincidir exactamente con el estado del plasma de quarks en el cruce electrodébil.
- **Plasma de quarks y gluones**: fluido casi perfecto, opaco, homogéneo y en calma (sin filamentos turbulentos), con incandescencia blanco-azulada de Rayleigh-Jeans y escala logarítmica de brillo.
- **Época hadrónica y nucleosíntesis**: cruce analítico suave de la cromodinámica cuántica a ~156,5 MeV con potencial químico casi nulo (sin descenso térmico brusco ni grumos). El cambio respecto a los quarks es de contenido de partículas (confinamiento en protones y neutrones), no de textura: el baño sigue homogéneo y opaco, distinguiéndose suavemente por radiancia y bloom más contenidos hasta enfriarse en ámbar-naranja antes de la recombinación (en nucleosíntesis fija ~75 % H y ~25 % He en masa).

## `cmbContrast`

**Contraste del fondo de microondas.** Las fluctuaciones de temperatura en el fondo cósmico de microondas tienen una amplitud real de apenas una parte en 100 000 ($\Delta T / T \sim 10^{-5}$, decenas de microkelvin). La escena usa un patrón sintético multiescala (~1°) con contraste exagerado unas $10^4$ veces (`CMB_CONTRAST_EXAGGERATION`) para que sea visible al despejarse la bruma. No es el mapa real de Planck 2018, porque ese mapa representa la esfera celeste vista desde la Tierra y no el medio visto desde dentro.

## `separation`

**Separación.** Entre el primer instante con valores del modelo y hoy, el factor de escala crece unas 2·10¹⁵ veces. El campo se evalúa en una caja periódica comóvil de 200 Mpc/h, donde los desplazamientos de materia $\psi(q)$ se escalan linealmente con el factor de crecimiento $D(a)$.

## `motion`

**Movimiento.** La cámara recorre el campo periódico con una deriva lenta y continua mientras la página está visible, mostrando la profundidad y el paralaje de las estructuras cósmicas sin bordes ni centro. Si la pestaña se oculta o si el sistema tiene activada la preferencia de movimiento reducido (`prefers-reduced-motion`), la cámara permanece fija.

## `structure`

**Estructura.** La distribución de materia es un esquema estadístico —no un mapa real de galaxias observadas— calculado a partir de un campo gaussiano aleatorio con el espectro de potencia lineal $P(k) \propto k^{n_s} T(k)^2$ de Eisenstein y Hu (1998), normalizado a $\sigma_8 = 0,8102$ hoy (Planck 2018). Las posiciones y densidades siguen la aproximación truncada de Zel'dovich (Coles et al. 1993) y los autovalores del tensor de deformación, modulados por el factor de crecimiento lineal $D(a)$ (Heath 1977).

## `density`

**Número de partículas.** 2 097 152 partículas ($128^3$) en escritorio y 262 144 ($64^3$) en móvil (`PARTICLES_DESKTOP`, `PARTICLES_MOBILE`). Representan elementos de fluido de materia en la red de Zel'dovich. Los núcleos más pequeños se atenúan para reducir el centelleo al moverse.

## `peaks`

**Encendido de galaxias.** Las galaxias y cúmulos se encienden en los picos de densidad lineal cuando la sobredensidad colapsada supera el umbral esférico $\delta_c = 1,686$. La escala de masa se calibra para que el pico más prominente empiece a brillar en el ancla de las primeras estrellas.

## `galaxySize`

**Tamaño de las galaxias.** Las galaxias en los picos se dibujan como sprites procedimentales orientados al azar (espirales o elípticas) cuyo tamaño aparente, concentración central y tono evolucionan con la edad, facilitando su identificación visual en la red de filamentos.

## `camera`

**Cámara y navegación interactiva.** La cámara está situada dentro de la caja periódica, mirando hacia el pico de densidad más masivo. El espacio se repite periódicamente en todas direcciones y los puntos se atenúan suavemente con la distancia, garantizando que no se aprecie ningún borde ni centro. En la vista general se puede navegar con el ratón o con gestos de pantalla táctil. Se usa el arrastre para orientar la vista o desplazarse lateralmente, rueda del ratón o pellizco táctil para ajustar el campo de visión (zoom) con amortiguación suave, y doble clic para restablecer la vista de deriva frontal original. Al pulsar la etiqueta galáctica, la cámara apunta al objeto y estrecha el campo de visión durante 1,5 s. En los dos hitos locales, el giro rodea el Sol o la Tierra, el desplazamiento del centro se limita al 12 % del ancho y el 7,5 % de la altura y el campo de visión se mantiene entre 40° y 72°. Al entrar o repetir una de esas paradas se recupera el encuadre inicial.

## `transitions`

**Pasos entre instantes.** Al cambiar de instante, la escena recorre el camino en 1,75 s (`TRANSITION_SECONDS`) con una curva suave de aceleración y frenado (`tween.ts`). Si el control se mueve durante el paso, el recorrido se redirige sin saltos de posición ni de velocidad. Con `prefers-reduced-motion` el cambio es instantáneo. El panel no espera: siempre muestra el instante elegido.

Las ventanas de aparición usan la edad del modelo en la parada correspondiente. El 5 % y el 0,5 % son fracciones de esa edad, no de la posición del deslizador. En la tabla se distingue el inicio de un efecto de su evolución posterior.

| Hito | Ventana visual |
| --- | --- |
| Planck | Velo epistémico uniforme desde el primer fotograma, sin estructura ni turbulencia. |
| Inflación | Transición suave hacia el vacío índigo casi uniforme e isótropo (sin hebras ni bandas). |
| Recalentamiento | Calentamiento uniforme e isótropo en todo el campo del 95 % al 100 % y enfriamiento continuo hasta el cruce electrodébil. |
| Quarks | Baño térmico opaco y homogéneo en calma desde el cruce electrodébil. |
| Hadrones | Transición suave a través del cruce analítico QCD (sin grumos ni saltos bruscos), atenuando suavemente la radiancia y el bloom. |
| Nucleosíntesis | Baño homogéneo y opaco en calma con suelo de luminancia elevado (`plasmaFloor`), enfriándose hacia el ámbar de la recombinación. |
| Recombinación | El patrón sintético aparece del 95 % al 100 %. Después se despeja la bruma según la licencia de bruma. |
| Edad oscura | Al apagarse el brillo térmico aparecen capas difusas de gas neutro en deriva lenta, plenas al cruzar el umbral de Draper; el contraste y el agrupamiento crecen logarítmicamente hasta Primeras estrellas y el velo cede a la capa de gas iluminado tras el encendido. |
| Primeras estrellas | Se activan las capas de puntos justo en la parada. El colapso de cada pico rige la aparición de las galaxias. |
| Reionización | Las burbujas siguen la fracción de ionización, con máximo en la parada y sin señal visible en los extremos. |
| Vía Láctea | La etiqueta identifica la galaxia espiral representativa desde la parada (solapada con el final de la reionización). El campo mantiene el crecimiento calculado. |
| Sistema Solar | La cámara se acerca a la galaxia señalada durante todo el tramo desde Vía Láctea, en tiempo logarítmico, y el disco aparece gradualmente con esa aproximación. La aproximación al planeta empieza en la parada solar. |
| Tierra | El seguimiento y el crecimiento ilustrativo se completan entre las paradas solar y terrestre. Se conserva el 42 % de opacidad del disco y se atenúa el fondo de galaxias un 90 %. |
| Hoy | Desde la Tierra hasta Hoy se disuelve la vista local y se recupera la red cósmica completa. |

## `grading`

**Etalonaje y postproceso.** La composición en pantalla utiliza mapeo de tonos ACES Filmic para preservar los matices de luminosidad sin saturar bruscamente en blanco, viñeteado óptico suave hacia las esquinas y un grano muy fino (0,02) para evitar bandas de color en los degradados del plasma. En el régimen de plasma opaco la saturación se mantiene en 1,0 (frente a 1,2 en la red cósmica tardía) para respetar fielmente el tono de cuerpo negro sin exagerar el azul en el límite de Rayleigh-Jeans; además, durante la nucleosíntesis se eleva de forma uniforme el suelo de luminancia (`plasmaFloor`) para leerla como incandescencia homogénea calmada.

## `reionizationBubbles`

**Burbujas de reionización.** La fracción global de hidrógeno reionizado $x_{\mathrm{H}}(z)$ sale directamente del modelo en tangente hiperbólica de Planck 2018 (`planck2018-vi`, `lewis2008`, con $z_{\mathrm{re}} = 7{,}82$ y $\Delta z = 0{,}5$: 50 % ionizado en la parada de reionización y ~98 % en la de la Vía Láctea), cubriendo el intervalo desde $z = 15$ hasta $z = 5{,}3$ donde se sitúan galaxias observadas tempranas como MoM-z14 y JADES-GS-z14-0. Lo que es licencia visual es su puesta en escena: la geometría volumétrica tridimensional de las burbujas sobre la textura de ruido, el resplandor cian de los frentes de fotoionización y la tenue bruma del gas neutro restante.

## `milkyWayPin`

**Posición de la Vía Láctea.** En la caja periódica de la red cósmica se señala ilustrativamente una galaxia espiral luminosa representativa para contextualizar espacialmente el nacimiento de nuestra galaxia (solapado con el final de la reionización), la posterior formación del Sistema Solar y el surgimiento de la Tierra.


## `localView`

**Primeros planos del Sistema Solar y la Tierra.** La cámara se acerca al Sol joven dentro de la galaxia que representa la Vía Láctea y sigue a la Tierra en formación por el plano del disco de polvo. Los cuerpos comparten perspectiva y movimiento de cámara con la red cósmica. Ampliamos los tamaños y las distancias locales para que se distingan. La trayectoria de la cámara, las órbitas, los ritmos de crecimiento y rotación, la superficie incandescente y los colores son ilustrativos. El crecimiento del campo galáctico y el tiempo entre épocas siguen el modelo.

## `opticalHorizon`

**Horizonte óptico.** Tres modulaciones sutiles en el pase final (`GRADING_FRAGMENT_SHADER`, mediante `uOpticalHorizon` y `uHorizonPhase`, sin pases ni texturas adicionales) hacen perceptible cuándo la luz está atrapada, cuándo se libera y dónde termina el conocimiento confirmado:

- **Presión fotónica en el plasma opaco** (`opticalPressure = haze * visible`): una envolvente luminosa periférica muy tenue y un pulso isótropo lento (pausado con `prefers-reduced-motion`) traducen visualmente el corto recorrido libre medio de los fotones antes de la recombinación.
- **Liberación en la recombinación** (`clearingRelease = 4 * haze * (1 - haze) * visible`): al caer la profundidad óptica en `z*`, esa envolvente se libera brevemente hacia el exterior mientras la primera luz empieza a viajar libre.
- **Velo epistémico en el tramo especulativo** (`epistemicVeil`): un velo esmerilado sutil en los bordes señala la frontera de incertidumbre teórica en Planck, inflación y recalentamiento, y desaparece de golpe al alcanzar el cruce electrodébil donde comienza la física probada.
