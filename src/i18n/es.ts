// Spanish texts: the source of the message keys. en.ts must match them.
//
// Texts never contain figures. Every number is interpolated from the model or
// from epochs.ts through a {placeholder}, so a text cannot contradict the data.

import type { Evidence, EvidenceLevel, EpochId } from '../timeline';
import type { Tier } from '../physics';

export interface EpochText {
  /** Full name, shown as the panel heading. */
  readonly name: string;
  /** Short label for the list of stops. */
  readonly short: string;
  readonly description: string;
  readonly reheatingName?: string;
  readonly reheatingDescription?: string;
  readonly primordialPlasmaName?: string;
  readonly primordialPlasmaDescription?: string;
}

export interface LandmarkText {
  readonly name: string;
  readonly description: string;
}

/** Plural forms selected with Intl.PluralRules. */
export interface Plural {
  readonly one: string;
  readonly other: string;
}

export const es = {
  meta: {
    title: 'Cosmic Timeline',
    subtitle: 'La historia del universo, de la época de Planck a hoy',
    description:
      'Recorrido interactivo por la historia del universo con los valores físicos de cada instante, calculados con el modelo cosmológico de Planck 2018.',
    switchLanguage: 'English',
    switchLanguageLabel: 'Ver en inglés',
    sciencePanel: 'Panel científico',
    sciencePanelLabel: 'Abrir o cerrar el panel de datos científicos',
    tierBadges: {
      speculative: 'Frontera teórica',
      extrapolated: 'Física de aceleradores',
      observed: 'Régimen observacional',
    },
  },
  control: {
    label: 'Tiempo cósmico',
    valueText: '{time}, {epoch}',
    stops: 'Paradas',
    rulerCaption: 'Escala real del tiempo, en segundos: una marca por cada factor diez.',
    keyboardHint: 'Flechas: avance fino (con Mayús, más largo). Re Pág y Av Pág: parada siguiente o anterior. Espacio: reproducir o pausar. H alterna la interfaz y conserva las pausas. F alterna la pantalla completa. Mayús + F muestra el rendimiento. Escape restaura la vista o cierra el panel.',
    play: 'Reproducir',
    continue: 'Continuar',
    continueHint: 'Continuar el viaje. También puedes tocar la escena o pulsar Reproducir.',
    pause: 'Pausar',
    reset: 'Reiniciar',
    prevStop: 'Época anterior',
    nextStop: 'Época siguiente',
    autoPause: 'Pausa en hitos',
    autoPauseLabel: 'Pausar automáticamente al alcanzar hitos cósmicos',
    speed: 'Velocidad',
    hideUi: 'Ocultar interfaz (H)',
    showUi: 'Mostrar interfaz (H)',
    fullscreen: 'Pantalla completa (F)',
    exitFullscreen: 'Salir de pantalla completa (F)',
    fullscreenFailed: 'No se pudo cambiar la pantalla completa. Volver a intentar (F)',
    fpsPaused: 'En pausa',
    gpuUnavailable: 'GPU no disponible',
    fpsAuto: 'Límite automático',
    fpsLabel: 'Cambiar límite de fotogramas por segundo de la escena',
  },
  hud: {
    temperature: 'Temperatura',
    distances: 'Distancias',
    kelvin: 'K',
    timesSmaller: 'veces menores que hoy',
    asToday: 'vez las de hoy',
    noValue: 'sin valor fiable',
  },
  view: {
    menu: 'Menú',
    interpretations: 'Interpretaciones',
    hide: 'Ocultar interfaz',
    show: 'Mostrar interfaz',
    close: 'Cerrar',
    details: 'Ver detalles',
    detailsTitle: 'Detalles',
    previous: 'Anterior',
    next: 'Siguiente',
    startHint: 'Pulsa Reproducir o arrastra la línea para recorrer el tiempo',
    detailsOf: 'Ver detalles: {epoch}',
    trueScale: 'Escala real del tiempo',
    jumpTo: 'Ir a una época',
    playback: 'Reproducción',
    image: 'Imagen',
    zoomIn: 'Acercar',
    zoomOut: 'Alejar',
    recenter: 'Recentrar',
    quality: 'Resolución',
    qualityMax: 'Siempre máxima',
    frameRate: 'Fotogramas por segundo',
    automatic: 'Automático',
    keyboard: 'Teclado',
    pointerHint: 'La rueda o un pellizco acercan la imagen. Arrastrar mira alrededor; con Mayús, desplaza la cámara. Doble clic recupera el encuadre.',
    still: 'Este dispositivo no puede dibujar la escena en vivo. Se muestran imágenes fijas de ella; el texto, las cifras y la línea temporal funcionan igual.',
  },
  panel: {
    time: 'Tiempo cósmico',
    lookback: 'Hace',
    human: 'Así era el universo',
    temperatureLabel: 'Temperatura',
    temperatureHot: '{degrees} grados, {ratio} veces la temperatura {reference}',
    sunCore: 'del centro del Sol',
    sunSurface: 'de la superficie del Sol',
    temperatureCelsius: '{celsius} °C',
    temperatureCold: '{celsius} °C, a {kelvin} grados del cero absoluto',
    distancesLabel: 'Distancias',
    distances: 'Todo estaba {factor} veces más cerca que hoy.',
    observedRegion: 'Radio de la región que hoy observamos',
    regionNear: '{km} km, unas {ratio} veces la distancia de la Tierra al Sol',
    expansionLabel: 'Expansión',
    expansion: 'Al ritmo de ese instante, las distancias se duplicarían en {time}.',
    lightLabel: 'Luz',
    lightOpaque: 'El universo es opaco: ninguna luz de este momento puede llegarnos.',
    lightStretched: 'La luz que sale de aquí nos llega hoy estirada {factor} veces.',
    compositionLabel: 'Composición primordial',
    compositionBbn: '{hFrac} de hidrógeno y {heFrac} de helio en masa (superado el cuello de botella del deuterio).',
    technical: 'Datos técnicos',
    temperature: 'Temperatura de la radiación',
    thermalEnergy: 'Energía térmica típica de una partícula: kT = {energy}.',
    redshift: 'Corrimiento al rojo z',
    redshiftMeaning: 'La luz llega estirada 1 + z = {factor} veces.',
    redshiftMeaningHighZ: 'A alto corrimiento al rojo, el factor de estiramiento 1 + z coincide con z a esta precisión.',
    scaleFactor: 'Factor de escala a',
    scaleFactorMeaning: 'Las distancias eran 1/a = {factor} veces menores que hoy.',
    hubble: 'Parámetro de Hubble H',
    hubbleMeaning: 'Tiempo en que se duplicarían las distancias, ln 2 / H: {time}.',
    hubbleRadius: 'Radio de Hubble c/H',
    hubbleRadiusMeaning: 'Distancia a la que la expansión aleja las cosas a la velocidad de la luz.',
    observedRegionMeaning: 'El radio de hoy, {today}, multiplicado por a.',
    model: 'Modelo ΛCDM plano con los parámetros de Planck 2018 y los grados de libertad del Modelo Estándar.',
    interval: 'Intervalo: de {start} a {end}',
    illustrative:
      'Ancla ilustrativa: el control se detiene en un instante elegido dentro de un intervalo, no en un suceso definido.',
    evidence: 'Lo que ocurre en esta época',
    landmarks: 'Observado en esta época',
    landmark: '{name} (z = {z}, t = {time}): {description}.',
    sources: 'Fuentes',
    modelSources: 'Fuentes del modelo',
    comparisonSources: 'Fuentes de las comparaciones',
    drawerTitle: 'Panel científico',
    moreDetails: 'Ver detalles',
    lessDetails: 'Menos',
    pinPanel: 'Fijar panel',
    unpinPanel: 'Desfijar panel',
    shareLink: 'Copiar enlace',
    linkCopied: 'Copiado',
    shareLinkLabel: 'Copiar enlace a este instante cósmico',
    closePanel: 'Cerrar panel',
  },
  tier: {
    observed:
      'Valores contrastados con observaciones: abundancias de los elementos ligeros, fondo de microondas y distribución de galaxias.',
    extrapolated:
      'Valores extrapolados: física de partículas probada en aceleradores, aplicada a energías que el universo alcanzó según el modelo.',
    speculative:
      'Ningún modelo confirmado describe este instante. Solo se muestra el tiempo; temperatura, factor de escala, corrimiento al rojo y radios no tienen aquí un valor fiable.',
  } satisfies Record<Tier, string>,
  speculative: {
    badge: 'Frontera de la física teórica',
    badgeSub: 'Estimaciones de modelos no confirmados experimentalmente',
    stateLabel: 'Estado del espacio-tiempo',
    tempLabel: 'Temperatura teórica estimada',
    forcesLabel: 'Fuerzas fundamentales',
    limitLabel: 'Límite del dato experimental',
    planck: {
      state: 'Desconocido: aquí no existe aún una teoría confirmada de gravedad cuántica; cualquier descripción microfísica es conjetura.',
      temp: '{temp} es una escala dimensional (temperatura de Planck) donde falla la gravedad clásica, no una temperatura medida ni confirmada.',
      forces: 'Desconocidas: se conjetura una unificación cuántica de las fuerzas con la gravedad, sin teoría confirmada.',
      limit: 'Ningún experimento alcanza la escala de energía de Planck ({energy}). Aquí simplemente no sabemos: el control empieza aquí porque dejan de valer las teorías conocidas.',
    },
    inflation: {
      state: 'Hipótesis de vacío cuántico en expansión exponencial acelerada, casi uniforme e isótropa, impulsada por un campo inflatón.',
      temp: 'Superenfriada: la expansión diluye la radiación previa, dejando solo diminutas fluctuaciones cuánticas isótropas estiradas a todas las escalas.',
      forces: 'Gravedad desacoplada; se conjetura unificación de las interacciones fuerte y electrodébil, sin confirmación experimental.',
      limit: 'La escala de energía inflacionaria solo tiene cota superior por límites en modos B del fondo de microondas (por debajo de {upperBound}), sin detección directa.',
    },
    reheating: {
      state: 'Termalización homogénea: si hubo inflación, el inflatón decae de forma uniforme e isótropa llenando todo el espacio de un baño térmico.',
      temp: 'Sin valor fijo: la temperatura de recalentamiento no está acotada entre la escala de nucleosíntesis ({bbnTemp}, {bbnEnergy}) y la cota superior inflacionaria ({upperBound}).',
      forces: 'Fuerzas fuerte y electrodébil desacoplándose durante la termalización del plasma.',
      limit: 'La temperatura exacta de recalentamiento depende del modelo inflacionario y carece de restricción observacional entre la nucleosíntesis primordial y la cota superior inflacionaria ({upperBound}).',
    },
    primordialPlasma: {
      state: 'Baño térmico relativista homogéneo e isótropo de partículas elementales sin masa en equilibrio térmico.',
      temp: 'Enfriamiento continuo hasta la escala electrodébil ({tempLow}), desde una temperatura de recalentamiento sin fijar por debajo de {upperBound}.',
      forces: 'Fuerzas electromagnética y débil unificadas en una sola interacción; el campo de Higgs aún no condensa masa.',
      limit: 'Los colisionadores como el LHC exploran hasta la escala electrodébil; por encima no hay datos de laboratorio y la temperatura inicial queda acotada solo bajo {upperBound}.',
    },
  },
  evidenceLevels: {
    observed: 'Observado',
    inferred: 'Inferido',
    speculative: 'Especulativo',
  } satisfies Record<EvidenceLevel, string>,
  evidence: {
    observed: 'Observado',
    'established-physics': 'Inferido (física establecida, sin observación directa)',
    'model-dependent': 'Inferido (dependiente de modelos, sin observación directa)',
    speculative: 'Especulativo',
  } satisfies Record<Evidence, string>,
  units: {
    picoseconds: { one: '{value} picosegundo', other: '{value} picosegundos' },
    nanoseconds: { one: '{value} nanosegundo', other: '{value} nanosegundos' },
    microseconds: { one: '{value} microsegundo', other: '{value} microsegundos' },
    milliseconds: { one: '{value} milisegundo', other: '{value} milisegundos' },
    countMillion: { one: '{value} millón de', other: '{value} millones de' },
    countBillion: { one: '{value} mil millones de', other: '{value} mil millones de' },
    countTrillion: { one: '{value} billón de', other: '{value} billones de' },
    countQuadrillion: { one: '{value} mil billones de', other: '{value} mil billones de' },
    seconds: '{value} s',
    minutes: '{value} min',
    hours: '{value} h',
    days: { one: '{value} día', other: '{value} días' },
    years: { one: '{value} año', other: '{value} años' },
    millionYears: { one: '{value} millón de años', other: '{value} millones de años' },
    billionYears: { one: '{value} mil millones de años', other: '{value} mil millones de años' },
    millimeters: '{value} mm',
    meters: '{value} m',
    kilometers: '{value} km',
    astronomicalUnits: '{value} ua',
    lightYears: { one: '{value} año luz', other: '{value} años luz' },
    millionLightYears: { one: '{value} millón de años luz', other: '{value} millones de años luz' },
    billionLightYears: { one: '{value} mil millones de años luz', other: '{value} mil millones de años luz' },
    kelvin: '{value} K',
    electronVolts: '{value} {prefix}eV',
    hubble: '{value} km s⁻¹ Mpc⁻¹',
  } satisfies Record<string, string | Plural>,
  epochs: {
    planck: {
      name: 'Época de Planck',
      short: 'Planck',
      description:
        'Aquí no sabemos qué ocurre: la gravedad necesitaría una teoría cuántica que todavía no existe. Ninguna teoría confirmada describe este instante; el control empieza en el tiempo de Planck porque ahí dejan de valer las conocidas, no porque ahí empiece algo. El tiempo se cuenta desde el inicio extrapolado de la expansión, que no es un suceso observado.',
    },
    inflation: {
      name: 'Inflación',
      short: 'Inflación',
      description:
        'Una hipótesis: una expansión acelerada que estira el vacío hasta hacerlo casi uniforme e isótropo y diluye cualquier fluctuación previa. Diminutas fluctuaciones cuánticas isótropas se estiran a todas las escalas, sembrando las futuras galaxias antes de recalentar el espacio en un baño térmico.',
      reheatingName: 'Recalentamiento: Big Bang caliente',
      reheatingDescription:
        'Si hubo inflación, al frenar el campo inflatón decae de manera uniforme en todo el espacio y llena el cosmos de un baño térmico: el Big Bang caliente, sin centro ni frontera.',
      primordialPlasmaName: 'Plasma primordial',
      primordialPlasmaDescription:
        'Tras el recalentamiento, el cosmos es un baño térmico homogéneo y ultrarrelativista de partículas del Modelo Estándar sin masa. Al expandirse el espacio, el plasma se enfría de forma continua en su camino hacia el cruce electrodébil.',
    },
    quarks: {
      name: 'Plasma de quarks y gluones',
      short: 'Quarks',
      description:
        'Heredero del baño térmico del recalentamiento, este plasma de quarks y gluones es un fluido casi perfecto, opaco y homogéneo. Atraviesa el cruce electrodébil, donde las partículas adquieren masa con el campo de Higgs, mientras quarks y gluones se mueven libres junto a leptones y fotones. Es física probada en colisionadores, aplicada a un universo primordial a {ewTemp} grados.',
    },
    hadrons: {
      name: 'Época hadrónica',
      short: 'Hadrones',
      description:
        'Mediante un cruce analítico suave de la cromodinámica cuántica (a potencial químico casi nulo), los quarks quedan confinados en protones, neutrones y otros hadrones. El cambio es de contenido de partículas, no una ruptura brusca: el medio sigue siendo un baño térmico opaco y homogéneo. La aniquilación casi total de materia y antimateria deja un tenue exceso de materia y, hacia el final, los neutrinos se desacoplan y queda fijada la proporción entre neutrones y protones.',
    },
    nucleosynthesis: {
      name: 'Nucleosíntesis primordial',
      short: 'Nucleosíntesis',
      description:
        'Durante los primeros segundos, los fotones rompen cualquier núcleo recién formado: es el cuello de botella del deuterio. Cuando el plasma se enfría lo bastante para que el deuterio sobreviva, protones y neutrones se fusionan en pocos minutos hasta fijar unas abundancias de {hFrac} de hidrógeno y {heFrac} de helio en masa, más trazas de deuterio y litio. Esas proporciones se miden hoy en gas muy antiguo y coinciden con la predicción, salvo una discrepancia conocida en el litio.',
    },
    recombination: {
      name: 'Recombinación',
      short: 'Recombinación',
      description:
        'Electrones y núcleos se unen en átomos neutros y el plasma opaco se vuelve transparente. Esa luz liberada en la última dispersión, estirada desde entonces por la expansión, es el fondo cósmico de microondas: un estado real observado directamente, con variaciones de temperatura de apenas decenas de microkelvin (~{cmbFraction}).',
    },
    darkAges: {
      name: 'Edad oscura',
      short: 'Edad oscura',
      description:
        'El gas es hidrógeno y helio neutros y aún no hay estrellas. La materia oscura y el gas se agrupan poco a poco alrededor de las pequeñas irregularidades que se ven en el fondo de microondas. No hay observación directa de esta época; la línea de radio del hidrógeno neutro podría darla.',
    },
    firstStars: {
      name: 'Primeras estrellas',
      short: 'Primeras estrellas',
      description:
        'Según las simulaciones, las primeras estrellas (Población III) se encienden en pequeños halos de materia oscura a partir de hidrógeno y helio sin elementos más pesados, y probablemente fueron muy masivas y de vida corta. Aún no se han observado directamente.',
    },
    reionization: {
      name: 'Reionización',
      short: 'Reionización',
      description:
        'La luz ultravioleta de las primeras estrellas y galaxias vuelve a ionizar el hidrógeno entre galaxias mediante burbujas que crecen y se fusionan hasta volver transparente el medio intergaláctico. El ancla es el punto medio medido por Planck 2018; los espectros de cuásares lejanos fechan el final, y galaxias como MoM-z14 y JADES-GS-z14-0 ya brillan en esta época.',
    },
    milkyWay: {
      name: 'Vía Láctea',
      short: 'Vía Láctea',
      description:
        'Empieza a formarse el disco grueso de nuestra galaxia, antes de que termine la reionización: las épocas se solapan. La fecha sale de edades de estrellas subgigantes medidas una a una, y su incertidumbre es mucho mayor que la de las épocas cosmológicas.',
    },
    solarSystem: {
      name: 'Sistema Solar',
      short: 'Sistema Solar',
      description:
        'Se condensan los primeros sólidos del disco protoplanetario que rodea al Sol joven, cuyo colapso pudo haber sido desencadenado por una supernova cercana (hipótesis). Su edad, medida con relojes radiactivos de plomo en meteoritos, es una de las fechas más precisas de esta historia.',
    },
    earth: {
      name: 'Tierra',
      short: 'Tierra',
      description:
        'La Tierra se forma a partir del disco del Sistema Solar. Su edad sale de la datación radiactiva de meteoritos y del plomo terrestre; su incertidumbre es mayor que la separación con la parada anterior.',
    },
    today: {
      name: 'Hoy',
      short: 'Hoy',
      description:
        'La expansión empezó a acelerarse hace {acceleration}, y la energía oscura domina sobre la materia desde hace {darkEnergy}. La región que podemos observar tiene el radio que muestra el panel; fuera de ella el universo continúa, quizá sin fin.',
    },
  } satisfies Record<EpochId, EpochText>,
  landmarks: {
    momZ14: {
      name: 'MoM-z14',
      description: 'la galaxia más lejana confirmada por espectroscopia a fecha de {date}',
    },
    jadesGsZ14: {
      name: 'JADES-GS-z14-0',
      description: 'galaxia confirmada por espectroscopia con el telescopio espacial James Webb',
    },
    reheating: {
      name: 'Recalentamiento',
      description: 'nacimiento del Big Bang caliente: el decaimiento del inflatón llena todo el espacio de un plasma térmico incandescente',
    },
  } satisfies Record<string, LandmarkText>,
  licences: {
    heading: 'Interpretaciones declaradas',
    intro:
      'Los valores del panel salen del modelo y no se ajustan. Lo que sigue es interpretación, elegida para que la historia se pueda recorrer:',
    sceneLabel: 'Licencia visual',
    sceneClickHint: 'Ver todas las interpretaciones declaradas',
    inScene: {
      planck: 'Imagen abstracta: aquí no sabemos qué aspecto tendría nada. Formas y colores son inventados.',
      inflation: 'Hipótesis. La imagen se estira en una dirección para que se note; la expansión real es igual en todas.',
      reheating: 'Hipótesis: todo el campo se enciende a la vez, sin centro. Color, brillo y duración ilustrativos.',
      primordialPlasma: 'El plasma real era uniforme y opaco. Brillo elegido; los hilos de luz sugieren agitación, no son estructura.',
      quarks: 'El plasma real era uniforme y opaco. Color de cuerpo negro, brillo elegido; los hilos de luz sugieren agitación, no son estructura.',
      hadrons: 'El cruce real es suave y el plasma seguía siendo uniforme. Las gotas son una imagen del confinamiento: su tamaño y número no son datos.',
      nucleosynthesis: 'Luz uniforme y opaca que se enfría; composición {hFrac} H y {heFrac} He (PDG BBN). Las nubes y los destellos son ilustrativos.',
      recombination: 'Manchas con el contraste exagerado ~{cmbExaggeration}×; las reales son de ~{cmbFraction} (~{cmbMicrokelvin} µK).',
      darkAges: 'El gas no tenía luz propia: aquí se dibuja en azul violáceo tenue para que se vea, con el contraste exagerado.',
      firstStars: 'Encendido esquemático en los picos de densidad. Estas estrellas aún no se han observado.',
      reionization: 'Las regiones despejadas ocupan la fracción de volumen del modelo; su forma y color son ilustrativos.',
      milkyWay: 'Una galaxia espiral cualquiera del campo representa a la nuestra; se solapa con el final de la reionización.',
      solarSystem: 'Disco ampliado; tamaños, órbita, movimiento y colores ilustrativos.',
      earth: 'Planeta y disco ampliados; tamaños, órbita, movimiento y colores ilustrativos.',
      today: 'Red cósmica estadística calculada con Planck 2018, no un mapa real de galaxias. La galaxia señalada es ilustrativa.',
    },
    controlScale: {
      name: 'escala del control',
      detail:
        'El control es logarítmico por tramos: cada parada tiene una posición fija y, entre dos paradas, el tiempo avanza de forma logarítmica. El {equalShare} del recorrido se reparte a partes iguales entre los tramos y el resto sigue su duración logarítmica real. La regla bajo el control muestra la escala real.',
    },
    colour: {
      name: 'color de la luz',
      detail:
        'El color es el que tendría un cuerpo negro a la temperatura del modelo, calculado con las funciones de color del observador patrón CIE. Por encima de {saturation} kelvin el tono ya no cambia: esa luz es sobre todo ultravioleta, rayos X o gamma, y la pantalla solo muestra su parte visible. En el tramo especulativo no hay temperatura que dé un color, así que los colores de Planck, la inflación y el recalentamiento son inventados: violeta y magenta, añil y brasa. Los tonos del gas también son elegidos: azul violáceo en la edad oscura, azul con las primeras estrellas, violeta cuando se dibuja la red y cálido hacia hoy. Lo lejano se tiñe un poco más de azul para dar profundidad.',
    },
    brightness: {
      name: 'brillo',
      detail:
        'El brillo del plasma es casi el mismo mientras la luz se ve: el real cambia tanto que ninguna pantalla puede mostrarlo. Por debajo de {draper} K ({celsius} °C) cesa el resplandor visible y queda gas neutro sin luz propia. Lo dibujamos muy oscuro para que se vea: en la realidad sería negro.',
    },
    haze: {
      name: 'bruma',
      detail:
        'Hasta la última dispersión, a z = {zStar}, la luz no viaja libre y solo se ve un resplandor a muy corta distancia. La niebla empieza a rasgarse durante el último {lead} de la edad de ese momento y después se despeja. La forma de los jirones y la rapidez con que se van son elecciones.',
    },
    plasma: {
      name: 'plasma',
      detail:
        'El universo temprano era casi perfectamente uniforme. Todo lo que se mueve en él es un recurso gráfico, con el contraste muy exagerado: ni es estructura real ni representa partículas. Los hilos de luz sugieren agitación; al confinarse los quarks se cierran en gotas, poco a poco y sin ningún cambio brusco; y al formarse los núcleos quedan nubes tranquilas con destellos. Antes de eso, la espuma de Planck es una imagen de lo que no sabemos, la inflación la estira a lo largo de un eje de la imagen, aunque la real estira por igual en todas direcciones, y el recalentamiento prende en todas partes a la vez.',
    },
    cmbContrast: {
      name: 'contraste del fondo de microondas',
      detail:
        'En la recombinación, las fluctuaciones reales del fondo cósmico son de apenas ~{fraction} (~{microkelvin} µK). Para hacerlas visibles usamos un contraste exagerado unas {exaggeration} veces. Las manchas grandes salen del mismo campo de materia que después forma los filamentos; las pequeñas son ruido. No son el mapa real de Planck 2018, que se observa desde la Tierra.',
    },
    separation: {
      name: 'separación',
      detail:
        'Entre el primer instante con valores del modelo y hoy las distancias crecen unas {range} veces. La escena no muestra ese alejamiento: dibuja siempre la misma porción de materia, como si la cámara se expandiera con ella. Lo que cambia es cuánto se ha agrupado.',
    },
    motion: {
      name: 'movimiento',
      detail:
        'La cámara avanza despacio por el campo para mostrar su profundidad. Sin interacción, la escena sigue viva {drift} y después se detiene para no gastar energía. Con preferencia de movimiento reducido, la cámara permanece fija.',
    },
    structure: {
      name: 'estructura',
      detail:
        'La distribución de materia es un esquema estadístico calculado mediante la aproximación de Zel\'dovich truncada a partir del espectro lineal de potencias normalizado con Planck 2018, no un mapa real de galaxias. La convertimos en volúmenes de densidad para varias fases de crecimiento y mezclamos los dos más cercanos a cada instante. El contraste con que se ve el gas y su relieve más fino son elecciones.',
    },
    density: {
      name: 'número de partículas',
      detail:
        'El campo tiene {desktop} puntos en escritorio y {mobile} en móvil, y uno de cada cuatro grupos lleva además un halo. Representan materia, no estrellas. Solo se dibujan los que caen a la vista. El brillo crece más deprisa que la densidad para que se lean los filamentos.',
    },
    peaks: {
      name: 'encendido de galaxias',
      detail:
        'Las galaxias y cúmulos se encienden en los picos de densidad lineal cuando superan el umbral de colapso esférico. La escala de masa se calibra para que el pico más alto comience a brillar en el ancla de las primeras estrellas.',
    },
    galaxySize: {
      name: 'tamaño de las galaxias',
      detail:
        'Las galaxias se representan como pequeñas formas procedimentales elípticas o espirales cuyo tamaño aparente y tono evolucionan con la edad, facilitando distinguir su morfología en el campo cósmico.',
    },
    camera: {
      name: 'cámara',
      detail:
        'La cámara está dentro de un campo que se repite, sin borde ni centro. El arrastre mira alrededor. En Sistema Solar y Tierra gira en torno al objeto, con ángulos y zoom limitados. Doble clic recupera el encuadre.',
    },
    pointer: {
      name: 'puntero',
      detail:
        'El movimiento del cursor gira la cámara poco más de un grado y agita el plasma o aviva un poco el gas bajo él. Es una respuesta de la interfaz, sin significado físico, y se apaga con movimiento reducido.',
    },
    transitions: {
      name: 'pasos entre instantes',
      detail:
        'La escena tarda {duration} en llegar a la parada elegida y atraviesa los instantes intermedios, salvo con movimiento reducido. La reproducción va más despacio junto a cada parada, para que dé tiempo a leer, y más deprisa en el universo temprano. El encendido del recalentamiento y las manchas de la recombinación aparecen de forma suave poco antes de cada hito. El disco y la aproximación de cámara aparecen poco a poco durante el último {discLead} del tramo logarítmico de Vía Láctea a Sistema Solar.',
    },
    grading: {
      name: 'etalonaje y postproceso',
      detail:
        'La imagen final comprime el rango de brillos con una curva de tonos de cine, oscurece un poco los bordes, añade un halo suave a lo más luminoso y un ruido mínimo que evita bandas en los degradados. La curva refuerza el color y el contraste, también en el plasma, y lleva la luz más intensa hacia el blanco.',
    },
    reionizationBubbles: {
      name: 'burbujas de reionización',
      detail:
        'La fracción de hidrógeno reionizado sigue la transición en tangente hiperbólica de Planck 2018, centrada en z = {zRe}, y las regiones despejadas ocupan esa misma fracción del volumen. Crecen desde los lugares más densos hacia fuera. Su forma, el velo del gas neutro y el tono pálido de los frentes son ilustrativos.',
    },
    localView: {
      name: 'primeros planos del Sistema Solar y la Tierra',
      detail:
        'En la galaxia señalada ampliamos el Sol y la Tierra. La cámara se acerca poco a poco durante todo el tramo de Vía Láctea a Sistema Solar, con el disco apareciendo gradualmente, y sigue al planeta entre ambas paradas. Mantenemos un disco tenue y una guía orbital detrás de la Tierra, atenuamos las galaxias y recuperamos la vista general al llegar a Hoy. El tamaño, la órbita, el color y el movimiento son ilustrativos.',
    },
    milkyWayPin: {
      name: 'posición de la Vía Láctea',
      detail:
        'En la red cósmica periódica, se señala ilustrativamente una galaxia espiral luminosa representativa para contextualizar espacialmente el origen de nuestra galaxia (solapado con el final de la reionización), el Sistema Solar y la Tierra.',
    },
  },
  callout: {
    reheating: 'El Big Bang caliente',
    reheatingSub: 'Recalentamiento: nacimiento del cosmos térmico',
    milkyWay: 'Vía Láctea',
    milkyWaySub: 'Nuestra galaxia en formación',
    solarSystem: 'Sistema Solar',
    solarSystemSub: 'Disco protoplanetario solar',
    earth: 'La Tierra',
    earthSub: 'Acreción y formación planetaria',
    today: 'Vía Láctea',
    todaySub: 'Nuestro lugar en el cosmos',
    focusHint: 'Enfocar este objeto',
    unfocusHint: 'Volver al encuadre general',
    dismissHint: 'Clic para ocultar',
  },
  ticker: {
    cosmicTime: 'Tiempo cósmico',
    lookback: 'Hace',
    epoch: 'Época',
    keyData: 'Dato clave',
    items: {
      planck: 'Frontera desconocida: sin teoría confirmada de gravedad cuántica',
      inflation: 'Hipótesis de vacío casi uniforme e isótropo con diminutas fluctuaciones estiradas',
      reheating: 'Termalización uniforme tras la inflación: nace el baño térmico del Big Bang caliente',
      primordialPlasma: 'Baño térmico homogéneo e isótropo de partículas elementales sin masa',
      quarks: 'Fluido casi perfecto, opaco y homogéneo de quarks y gluones libres',
      hadrons: 'Cruce analítico suave QCD: confinamiento en protones y neutrones en un baño homogéneo',
      nucleosynthesis: 'Cuello de botella del deuterio superado: el plasma fija {hFrac} de hidrógeno y {heFrac} de helio en masa',
      recombination: 'Los electrones se unen a los núcleos: el universo se vuelve transparente y libera el fondo cósmico',
      darkAges: 'Oscuridad cósmica total antes del encendido de las primeras estrellas',
      firstStars: 'Encendido esquemático de Población III en halos de materia oscura (sin observación directa aún)',
      reionization: 'Burbujas ionizadas que crecen y se fusionan por la luz ultravioleta de las primeras galaxias',
      milkyWay: 'Disco espiral primitivo de nuestra galaxia (solapado con el final de la reionización)',
      solarSystem: 'Colapso de una nube molecular enriquecida, posiblemente desencadenado por una supernova cercana (hipótesis)',
      earth: 'Acreción planetaria y enfriamiento de la corteza en la zona habitable',
      today: 'Universo dominado por la energía oscura en expansión cósmica acelerada',
    },
  },
  flash: {
    close: 'Clic para ocultar',
    milestone: 'Hito cósmico',
    items: {
      reheating: {
        title: 'El Big Bang caliente',
        detail: 'El decaimiento uniforme del inflatón llena el espacio de radiación térmica: nace el universo caliente.',
      },
      hadrons: {
        title: 'Confinamiento de quarks',
        detail: 'En un cruce analítico suave de la cromodinámica cuántica, los quarks y gluones quedan confinados en protones y neutrones dentro de un baño térmico aún homogéneo.',
      },
      nucleosynthesis: {
        title: 'Nucleosíntesis primordial',
        detail: 'Superado el cuello de botella del deuterio, protones y neutrones forman {hFrac} de hidrógeno y {heFrac} de helio en masa, con trazas de deuterio y litio.',
      },
      recombination: {
        title: 'Recombinación y primera luz',
        detail: 'Los núcleos capturan electrones formando átomos neutros. La niebla se disipa y la primera luz viaja libre como el fondo cósmico.',
      },
      firstStars: {
        title: 'Primeras estrellas',
        detail: 'La gravedad vence la presión térmica en las sobredensidades primordiales. Los primeros soles masivos ponen fin a la edad oscura.',
      },
      milkyWay: {
        title: 'Nacimiento de la Vía Láctea',
        detail: 'La fusión de protogalaxias a lo largo de los filamentos cósmicos da forma al disco primordial de nuestra galaxia.',
      },
      solarSystem: {
        title: 'El Sistema Solar',
        detail: 'Una nube de gas enriquecida colapsa formando el Sol y el disco protoplanetario, posiblemente desencadenado por una supernova cercana (hipótesis).',
      },
      earth: {
        title: 'Formación de la Tierra',
        detail: 'Colisiones de planetesimales agregan la Tierra primitiva; se forma el núcleo metálico, la Luna y los primeros océanos.',
      },
      today: {
        title: 'El cosmos actual',
        detail: 'Miles de millones de galaxias se alejan aceleradamente impulsadas por la energía oscura, con la humanidad observando su historia.',
      },
    },
  },
  scene: {
    unavailable: 'La escena no está disponible en este navegador: necesita WebGL.',
    loadFailed: 'No se ha podido cargar la escena. El panel y el control funcionan igual; recarga la página para volver a intentarlo.',
    loadingWeb: 'Generando la red cósmica…',
    webFailed: 'No se ha podido generar la red cósmica en este dispositivo.',
  },
};

export type Messages = typeof es;
