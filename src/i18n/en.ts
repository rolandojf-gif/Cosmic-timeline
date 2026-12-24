// English texts. `satisfies Messages` makes the typecheck fail on a missing or
// extra key; tests check that placeholders match the Spanish source.

import type { Messages } from './es';

export const en = {
  meta: {
    title: 'Cosmic Timeline',
    subtitle: 'The history of the universe, from the Planck epoch to today',
    description:
      'An interactive journey through the history of the universe, with the physical values of every instant computed with the Planck 2018 cosmological model.',
    switchLanguage: 'Español',
    switchLanguageLabel: 'View in Spanish',
    sciencePanel: 'Scientific panel',
    sciencePanelLabel: 'Open or close the scientific data panel',
    tierBadges: {
      speculative: 'Theoretical frontier',
      extrapolated: 'Collider physics',
      observed: 'Observational regime',
    },
  },
  control: {
    label: 'Cosmic time',
    valueText: '{time}, {epoch}',
    stops: 'Stops',
    rulerCaption: 'True time scale, in seconds: one tick per factor of ten.',
    keyboardHint: 'Arrows: fine steps (longer with Shift). Page Up and Page Down: next or previous stop. Space: play or pause. H toggles controls and preserves automatic stops. F toggles fullscreen. Shift + F shows performance. Escape restores the view or closes the panel.',
    play: 'Play',
    continue: 'Continue',
    continueHint: 'Continue the journey. You can also tap the cosmic scene or Play.',
    pause: 'Pause',
    reset: 'Reset',
    prevStop: 'Previous epoch',
    nextStop: 'Next epoch',
    autoPause: 'Pause at milestones',
    autoPauseLabel: 'Automatically pause when reaching cosmic milestones',
    speed: 'Speed',
    hideUi: 'Hide controls (H)',
    showUi: 'Show controls (H)',
    fullscreen: 'Enter fullscreen (F)',
    exitFullscreen: 'Exit fullscreen (F)',
    fullscreenFailed: 'Could not change fullscreen. Try again (F)',
    fpsPaused: 'Paused',
    gpuUnavailable: 'GPU unavailable',
    fpsAuto: 'Automatic limit',
    fpsLabel: 'Change scene frame rate limit',
  },
  hud: {
    temperature: 'Temperature',
    distances: 'Distances',
    kelvin: 'K',
    timesSmaller: 'times smaller than today',
    asToday: 'times today’s',
    noValue: 'no reliable value',
  },
  view: {
    menu: 'Menu',
    interpretations: 'Interpretations',
    hide: 'Hide controls',
    show: 'Show controls',
    close: 'Close',
    details: 'Read details',
    detailsTitle: 'Details',
    previous: 'Previous',
    next: 'Next',
    startHint: 'Press Play or drag the line to move through time',
    detailsOf: 'Read details: {epoch}',
    trueScale: 'True time scale',
    jumpTo: 'Go to an epoch',
    playback: 'Playback',
    image: 'Image',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    recenter: 'Recentre',
    quality: 'Resolution',
    qualityMax: 'Always full',
    frameRate: 'Frames per second',
    automatic: 'Automatic',
    keyboard: 'Keyboard',
    pointerHint: 'The wheel or a pinch zooms the image. Drag to look around; with Shift, to move the camera sideways. Double-click recentres it.',
    still: 'This device cannot draw the live scene. You are seeing still images of it; the text, the figures and the timeline work the same.',
  },
  panel: {
    time: 'Cosmic time',
    lookback: 'Time ago',
    human: 'What the universe was like',
    temperatureLabel: 'Temperature',
    temperatureHot: '{degrees} degrees, {ratio} times the temperature {reference}',
    sunCore: 'at the centre of the Sun',
    sunSurface: 'at the surface of the Sun',
    temperatureCelsius: '{celsius} °C',
    temperatureCold: '{celsius} °C, {kelvin} degrees above absolute zero',
    distancesLabel: 'Distances',
    distances: 'Everything was {factor} times closer than today.',
    observedRegion: 'Radius of the region we observe today',
    regionNear: '{km} km, about {ratio} times the distance from the Earth to the Sun',
    expansionLabel: 'Expansion',
    expansion: 'At the rate of that instant, distances would double in {time}.',
    lightLabel: 'Light',
    lightOpaque: 'The universe is opaque: no light from this moment can reach us.',
    lightStretched: 'Light leaving this moment reaches us today stretched {factor} times.',
    compositionLabel: 'Primordial composition',
    compositionBbn: '{hFrac} hydrogen and {heFrac} helium by mass (past the deuterium bottleneck).',
    technical: 'Technical data',
    temperature: 'Radiation temperature',
    thermalEnergy: 'Typical thermal energy of a particle: kT = {energy}.',
    redshift: 'Redshift z',
    redshiftMeaning: 'Light arrives stretched 1 + z = {factor} times.',
    redshiftMeaningHighZ: 'At high redshift, the stretch factor 1 + z coincides with z to this precision.',
    scaleFactor: 'Scale factor a',
    scaleFactorMeaning: 'Distances were 1/a = {factor} times smaller than today.',
    hubble: 'Hubble parameter H',
    hubbleMeaning: 'Time for distances to double, ln 2 / H: {time}.',
    hubbleRadius: 'Hubble radius c/H',
    hubbleRadiusMeaning: 'Distance at which the expansion carries things away at the speed of light.',
    observedRegionMeaning: 'Today\'s radius, {today}, multiplied by a.',
    model: 'Flat ΛCDM model with the Planck 2018 parameters and the Standard Model degrees of freedom.',
    interval: 'Interval: from {start} to {end}',
    illustrative:
      'Illustrative anchor: the control stops at an instant chosen inside an interval, not at a defined event.',
    evidence: 'What happens in this epoch',
    landmarks: 'Observed in this epoch',
    landmark: '{name} (z = {z}, t = {time}): {description}.',
    sources: 'Sources',
    modelSources: 'Model sources',
    comparisonSources: 'Sources of the comparisons',
    drawerTitle: 'Scientific panel',
    moreDetails: 'Read details',
    lessDetails: 'Less',
    pinPanel: 'Pin panel',
    unpinPanel: 'Unpin panel',
    shareLink: 'Copy link',
    linkCopied: 'Copied',
    shareLinkLabel: 'Copy link to this cosmic instant',
    closePanel: 'Close panel',
  },
  tier: {
    observed:
      'Values tested against observations: light-element abundances, the microwave background and the distribution of galaxies.',
    extrapolated:
      'Extrapolated values: particle physics tested in accelerators, applied to energies the universe reached according to the model.',
    speculative:
      'No confirmed model describes this instant. Only the time is shown; temperature, scale factor, redshift and radii have no reliable value here.',
  },
  speculative: {
    badge: 'Theoretical physics frontier',
    badgeSub: 'Estimates from theoretical models not confirmed by experiment',
    stateLabel: 'State of spacetime',
    tempLabel: 'Estimated theoretical temperature',
    forcesLabel: 'Fundamental forces',
    limitLabel: 'Limit of experimental data',
    planck: {
      state: 'Unknown: no confirmed theory of quantum gravity exists yet; any microphysical description is conjecture.',
      temp: '{temp} is a dimensional scale (the Planck temperature) where classical gravity breaks down, not a measured or confirmed temperature.',
      forces: 'Unknown: a quantum unification of forces with gravity is conjectured, without a confirmed theory.',
      limit: 'No experiment reaches the Planck energy scale ({energy}). Here we simply do not know: the control starts here because known theories cease to apply.',
    },
    inflation: {
      state: 'Hypothesis of an accelerated exponential expansion of a near-uniform, isotropic quantum vacuum driven by an inflaton field.',
      temp: 'Supercooled: expansion dilutes prior radiation, leaving only tiny isotropic quantum fluctuations stretched across all scales.',
      forces: 'Gravity decoupled; unification of strong and electroweak interactions is conjectured without experimental confirmation.',
      limit: 'The inflationary energy scale is only bounded from above by cosmic microwave background B-mode limits (below {upperBound}), with no direct detection.',
    },
    reheating: {
      state: 'Homogeneous thermalisation: if inflation occurred, the inflaton decays uniformly and isotropically, filling all space with a thermal bath.',
      temp: 'Unconstrained: the reheating temperature is unbounded between the nucleosynthesis scale ({bbnTemp}, {bbnEnergy}) and the inflationary upper bound ({upperBound}).',
      forces: 'Strong and electroweak forces decoupling during the thermalisation of the plasma.',
      limit: 'The exact reheating temperature depends on the inflation model and is unconstrained observationally between Big Bang nucleosynthesis and the inflationary upper bound ({upperBound}).',
    },
    primordialPlasma: {
      state: 'Homogeneous, isotropic relativistic thermal bath of massless elementary particles in thermal equilibrium.',
      temp: 'Continuous cooling down to the electroweak scale ({tempLow}), starting from an unconstrained reheating temperature below {upperBound}.',
      forces: 'Electromagnetic and weak forces unified into a single interaction; the Higgs field has not yet condensed mass.',
      limit: 'Colliders such as the LHC probe up to the electroweak scale; above it no laboratory data exist and the initial temperature is bounded only below {upperBound}.',
    },
  },
  evidenceLevels: {
    observed: 'Observed',
    inferred: 'Inferred',
    speculative: 'Speculative',
  },
  evidence: {
    observed: 'Observed',
    'established-physics': 'Inferred (established physics, not directly observed)',
    'model-dependent': 'Inferred (model-dependent, not directly observed)',
    speculative: 'Speculative',
  },
  units: {
    picoseconds: { one: '{value} picosecond', other: '{value} picoseconds' },
    nanoseconds: { one: '{value} nanosecond', other: '{value} nanoseconds' },
    microseconds: { one: '{value} microsecond', other: '{value} microseconds' },
    milliseconds: { one: '{value} millisecond', other: '{value} milliseconds' },
    countMillion: { one: '{value} million', other: '{value} million' },
    countBillion: { one: '{value} billion', other: '{value} billion' },
    countTrillion: { one: '{value} trillion', other: '{value} trillion' },
    countQuadrillion: { one: '{value} quadrillion', other: '{value} quadrillion' },
    seconds: '{value} s',
    minutes: '{value} min',
    hours: '{value} h',
    days: { one: '{value} day', other: '{value} days' },
    years: { one: '{value} year', other: '{value} years' },
    millionYears: { one: '{value} million years', other: '{value} million years' },
    billionYears: { one: '{value} billion years', other: '{value} billion years' },
    millimeters: '{value} mm',
    meters: '{value} m',
    kilometers: '{value} km',
    astronomicalUnits: '{value} au',
    lightYears: { one: '{value} light-year', other: '{value} light-years' },
    millionLightYears: { one: '{value} million light-years', other: '{value} million light-years' },
    billionLightYears: { one: '{value} billion light-years', other: '{value} billion light-years' },
    kelvin: '{value} K',
    electronVolts: '{value} {prefix}eV',
    hubble: '{value} km s⁻¹ Mpc⁻¹',
  },
  epochs: {
    planck: {
      name: 'Planck epoch',
      short: 'Planck',
      description:
        'Here we do not know what happens: gravity would need a quantum theory that does not exist yet. No confirmed theory describes this instant; the control starts at the Planck time because that is where known theories stop working, not because something starts there. Time is counted from the extrapolated beginning of the expansion, which is not an observed event.',
    },
    inflation: {
      name: 'Inflation',
      short: 'Inflation',
      description:
        'A hypothesis: an accelerated expansion that stretches the vacuum into near-total isotropic uniformity, diluting any prior fluctuations. Tiny isotropic quantum fluctuations stretch across all scales to seed future galaxies before reheating space into a thermal bath.',
      reheatingName: 'Reheating: Hot Big Bang',
      reheatingDescription:
        'If inflation occurred, as it halts the inflaton decays uniformly across space, filling the cosmos with a thermal bath: the hot Big Bang, with neither centre nor edge.',
      primordialPlasmaName: 'Primordial plasma',
      primordialPlasmaDescription:
        'Following reheating, the cosmos is a homogeneous, ultra-relativistic thermal bath of massless Standard Model particles. As space expands, the plasma cools continuously towards the electroweak crossover.',
    },
    quarks: {
      name: 'Quark–gluon plasma',
      short: 'Quarks',
      description:
        'Emerging from the thermal bath of reheating, this quark–gluon plasma is an opaque, homogeneous, nearly perfect fluid. It crosses the electroweak transition, where particles acquire mass through the Higgs field, while quarks and gluons move freely alongside leptons and photons. This is physics tested in colliders, applied to a primordial universe at {ewTemp} degrees.',
    },
    hadrons: {
      name: 'Hadron epoch',
      short: 'Hadrons',
      description:
        'Through a smooth analytic quantum chromodynamics crossover (at nearly zero chemical potential), quarks become confined inside protons, neutrons and other hadrons. The change is in particle content rather than a sharp transition or texture: the medium remains an opaque, homogeneous thermal bath. Near-total matter–antimatter annihilation leaves a tiny matter excess, and towards the end neutrinos decouple and the neutron-to-proton ratio freezes.',
    },
    nucleosynthesis: {
      name: 'Big Bang nucleosynthesis',
      short: 'Nucleosynthesis',
      description:
        'For the first seconds, photons break apart any newly formed nucleus: the deuterium bottleneck. Once the plasma cools enough for deuterium to survive, protons and neutrons fuse within minutes to lock in abundances of {hFrac} hydrogen and {heFrac} helium by mass, plus traces of deuterium and lithium. Those proportions are measured today in very old gas and match predictions, except for a known discrepancy in lithium.',
    },
    recombination: {
      name: 'Recombination',
      short: 'Recombination',
      description:
        'Electrons and nuclei bind into neutral atoms and the opaque plasma turns transparent. That light released at last scattering, stretched by the expansion ever since, is the cosmic microwave background: a directly observed state whose temperature variations are only tens of microkelvin (~{cmbFraction}).',
    },
    darkAges: {
      name: 'Dark ages',
      short: 'Dark ages',
      description:
        'The gas is neutral hydrogen and helium and there are no stars yet. Dark matter and gas slowly gather around the small irregularities seen in the microwave background. There is no direct observation of this epoch; the radio line of neutral hydrogen could provide one.',
    },
    firstStars: {
      name: 'First stars',
      short: 'First stars',
      description:
        'According to simulations, the first stars (Population III) ignite in small dark matter halos from hydrogen and helium without heavier elements, and were probably very massive and short-lived. They have not yet been observed directly.',
    },
    reionization: {
      name: 'Reionization',
      short: 'Reionization',
      description:
        'Ultraviolet light from the first stars and galaxies re-ionises intergalactic hydrogen through growing and merging bubbles until the medium turns transparent. The anchor is the midpoint measured by Planck 2018; spectra of distant quasars date the end, and galaxies such as MoM-z14 and JADES-GS-z14-0 already shine inside this epoch.',
    },
    milkyWay: {
      name: 'Milky Way',
      short: 'Milky Way',
      description:
        'The thick disk of our galaxy starts to form, before reionization is over: epochs overlap. The date comes from ages of subgiant stars measured one by one, and its uncertainty is much larger than that of the cosmological epochs.',
    },
    solarSystem: {
      name: 'Solar System',
      short: 'Solar System',
      description:
        'The first solids condense in the protoplanetary disk around the young Sun, whose collapse was possibly triggered by a nearby supernova (hypothesis). Their age, measured with radioactive lead clocks in meteorites, is one of the most precise dates in this history.',
    },
    earth: {
      name: 'Earth',
      short: 'Earth',
      description:
        'The Earth forms from the disk of the Solar System. Its age comes from radioactive dating of meteorites and terrestrial lead; its uncertainty is larger than the gap to the previous stop.',
    },
    today: {
      name: 'Today',
      short: 'Today',
      description:
        'The expansion started to accelerate {acceleration} ago, and dark energy has dominated over matter for {darkEnergy}. The region we can observe has the radius shown in the panel; beyond it the universe goes on, perhaps without end.',
    },
  },
  landmarks: {
    momZ14: {
      name: 'MoM-z14',
      description: 'the most distant galaxy confirmed by spectroscopy as of {date}',
    },
    jadesGsZ14: {
      name: 'JADES-GS-z14-0',
      description: 'galaxy confirmed by spectroscopy with the James Webb Space Telescope',
    },
    reheating: {
      name: 'Reheating',
      description: 'birth of the hot Big Bang: inflaton decay fills all of space with incandescent thermal plasma',
    },
  },
  licences: {
    heading: 'Declared interpretations',
    intro:
      'The values in the panel come from the model and are never adjusted. What follows is interpretation, chosen so that the history can be explored:',
    sceneLabel: 'Visual licence',
    sceneClickHint: 'View all declared interpretations',
    inScene: {
      planck: 'Abstract image: here we do not know what anything would look like. Shapes and colours are invented.',
      inflation: 'Hypothesis. The image is stretched in one direction so that it shows; the real expansion is equal in all of them.',
      reheating: 'Hypothesis: the whole field lights up at once, with no centre. Colour, brightness and duration are illustrative.',
      primordialPlasma: 'The real plasma was uniform and opaque. Chosen brightness; the threads of light suggest agitation, they are not structure.',
      quarks: 'The real plasma was uniform and opaque. Black-body colour, chosen brightness; the threads of light suggest agitation, they are not structure.',
      hadrons: 'The real crossover is smooth and the plasma stayed uniform. The droplets are an image of confinement: their size and number are not data.',
      nucleosynthesis: 'Uniform, opaque light as it cools; composition {hFrac} H and {heFrac} He (PDG BBN). The clouds and the glints are illustrative.',
      recombination: 'Patches with contrast exaggerated ~{cmbExaggeration}x; the real ones are ~{cmbFraction} (~{cmbMicrokelvin} µK).',
      darkAges: 'The gas had no light of its own: it is drawn in a faint violet blue so that it can be seen, with exaggerated contrast.',
      firstStars: 'Schematic ignition at the density peaks. These stars have not been observed yet.',
      reionization: 'The cleared regions fill the volume fraction the model gives; their shape and colour are illustrative.',
      milkyWay: 'Any one spiral galaxy of the field stands for ours; it overlaps with the end of reionization.',
      solarSystem: 'Enlarged disc; sizes, orbit, motion and colours are illustrative.',
      earth: 'Enlarged planet and disc; sizes, orbit, motion and colours are illustrative.',
      today: 'Statistical cosmic web computed with Planck 2018, not a real galaxy map. The marked galaxy is illustrative.',
    },
    controlScale: {
      name: 'control scale',
      detail:
        'The control is logarithmic by segments: each stop has a fixed position and, between two stops, time advances logarithmically. {equalShare} of the track is shared equally between segments and the rest follows their true logarithmic length. The ruler under the control shows the true scale.',
    },
    colour: {
      name: 'colour of the light',
      detail:
        'The colour is that of a black body at the model temperature, computed with the colour-matching functions of the CIE standard observer. Above {saturation} kelvin the hue no longer changes: that light is mostly ultraviolet, X-rays or gamma rays, and the screen only shows its visible part. The speculative tier has no temperature to give a hue, so the colours of Planck, inflation and reheating are invented: violet and magenta, indigo, and ember. The tints of the gas are also chosen: violet blue in the dark ages, blue with the first stars, violet as the web takes shape and warm towards today. Distant things are tinted a little bluer to give depth.',
    },
    brightness: {
      name: 'brightness',
      detail:
        'The plasma is almost equally bright for as long as its light is visible: the real one changes so much that no screen can show it. Below {draper} K ({celsius} °C) the visible glow ends and only neutral gas remains, with no light of its own. We draw it very dark so that it can be seen: in reality it would be black.',
    },
    haze: {
      name: 'haze',
      detail:
        'Until last scattering, at z = {zStar}, light cannot travel freely and all there is to see is a glow at very short range. The fog starts to tear during the last {lead} of the age at that moment and then it clears. The shape of the wisps and how quickly they go are choices.',
    },
    plasma: {
      name: 'plasma',
      detail:
        'The early universe was almost perfectly uniform. Everything that moves in it is a graphic device with greatly exaggerated contrast: it is not real structure and does not stand for particles. The threads of light suggest agitation; as quarks are confined they close into droplets, gradually and with no sudden change; and as nuclei form, quiet clouds with glints are left. Before that, the Planck foam is an image of what we do not know, inflation stretches it along one axis of the image, although the real one stretches equally in every direction, and reheating catches fire everywhere at once.',
    },
    cmbContrast: {
      name: 'microwave background contrast',
      detail:
        'At recombination, real cosmic microwave background fluctuations are only ~{fraction} (~{microkelvin} µK). To make them visible we exaggerate their contrast about {exaggeration} times. The large patches come from the same matter field that later forms the filaments; the small ones are noise. They are not the real Planck 2018 sky map, which is observed from Earth.',
    },
    separation: {
      name: 'separation',
      detail:
        'Between the first instant with model values and today, distances grow about {range} times. The scene does not show that recession: it always draws the same portion of matter, as if the camera expanded with it. What changes is how far it has gathered.',
    },
    motion: {
      name: 'motion',
      detail:
        'The camera glides slowly through the field to show its depth. With no interaction the scene stays alive for {drift} and then rests to save energy. With reduced motion preference, the camera stays fixed.',
    },
    structure: {
      name: 'structure',
      detail:
        'The matter distribution is a statistical schematic computed using the truncated Zel\'dovich approximation from the linear power spectrum normalised with Planck 2018, not a real galaxy map. We turn it into density volumes for several stages of growth and blend the two nearest to each instant. The contrast at which the gas is shown and its finest relief are choices.',
    },
    density: {
      name: 'number of particles',
      detail:
        'The field has {desktop} points on desktop and {mobile} on mobile, and one group in eight also carries a halo. They represent matter, not stars. Only the ones in view are drawn. Brightness grows faster than density so that the filaments can be read.',
    },
    peaks: {
      name: 'galaxy lighting',
      detail:
        'Galaxies and clusters light up at linear density peaks when they exceed the spherical collapse threshold. The mass scale is calibrated so that the highest peak begins shining at the first-stars anchor.',
    },
    galaxySize: {
      name: 'galaxy size',
      detail:
        'Galaxies are drawn as small procedural elliptical or spiral shapes whose apparent size and hue evolve with age, making their morphology distinguishable in the cosmic field.',
    },
    camera: {
      name: 'camera',
      detail:
        'The camera is inside a field that repeats, with no edge and no centre. Dragging looks around. At the Solar System and Earth it orbits the subject, with limited angles and zoom. Double-click restores the view.',
    },
    pointer: {
      name: 'pointer',
      detail:
        'Moving the cursor turns the camera by little more than one degree and stirs the plasma, or lights the gas under it a little. It is a response of the interface with no physical meaning, and it is off with reduced motion.',
    },
    transitions: {
      name: 'steps between instants',
      detail:
        'The scene takes {duration} to reach a selected stop and passes through the instants in between, unless reduced motion is enabled. Playback slows down at each stop, to leave time to read, and goes faster through the early universe. The reheating brightening and the recombination patches emerge smoothly shortly before each milestone. The disc and camera approach appear gradually over the last {discLead} of the logarithmic Milky Way to Solar System segment.',
    },
    grading: {
      name: 'grading and post-processing',
      detail:
        'The final image compresses the range of brightness with a film tone curve, darkens the edges a little, adds a soft halo to the brightest parts and a trace of noise that prevents banding. The curve strengthens colour and contrast, in the plasma too, and takes the most intense light towards white.',
    },
    reionizationBubbles: {
      name: 'reionization bubbles',
      detail:
        'The fraction of reionized hydrogen follows the Planck 2018 hyperbolic-tangent transition centred at z = {zRe}, and the cleared regions fill that same fraction of the volume. They grow outwards from the densest places. Their shape, the veil of neutral gas and the pale tint of the fronts are illustrative.',
    },
    localView: {
      name: 'Solar System and Earth close-ups',
      detail:
        'We enlarge the Sun and Earth within the marked galaxy. The camera approaches gradually across the whole Milky Way to Solar System segment, the disc fading in as it nears, and follows the planet between these stops. We keep a faint disc and orbital guide behind Earth, dim the galaxies and return to the wide view by Today. Sizes, orbit, colours and motion are illustrative.',
    },
    milkyWayPin: {
      name: 'Milky Way location',
      detail:
        'In the periodic cosmic web, a representative luminous spiral galaxy is highlighted illustratively to spatially contextualise the origin of our galaxy (overlapping the end of reionization), the Solar System, and the Earth.',
    },
  },
  callout: {
    reheating: 'The Hot Big Bang',
    reheatingSub: 'Reheating: birth of the thermal cosmos',
    milkyWay: 'Milky Way',
    milkyWaySub: 'Our galaxy forming',
    solarSystem: 'Solar System',
    solarSystemSub: 'Solar protoplanetary disk',
    earth: 'The Earth',
    earthSub: 'Accretion and planetary formation',
    today: 'Milky Way',
    todaySub: 'Our home in the cosmos',
    focusHint: 'Focus on this object',
    unfocusHint: 'Return to wide view',
    dismissHint: 'Click to dismiss',
  },
  ticker: {
    cosmicTime: 'Cosmic time',
    lookback: 'Lookback',
    epoch: 'Epoch',
    keyData: 'Key insight',
    items: {
      planck: 'Unknown frontier: no confirmed theory of quantum gravity yet',
      inflation: 'Hypothesis of near-uniform isotropic vacuum with tiny stretched fluctuations',
      reheating: 'Uniform thermalisation after inflation: birth of the hot Big Bang thermal bath',
      primordialPlasma: 'Homogeneous, isotropic thermal bath of massless elementary particles',
      quarks: 'Opaque, homogeneous, nearly perfect fluid of free quarks and gluons',
      hadrons: 'Smooth analytic QCD crossover: confinement into protons and neutrons in a homogeneous bath',
      nucleosynthesis: 'Deuterium bottleneck cleared: primordial fusion locks in {hFrac} hydrogen and {heFrac} helium by mass',
      recombination: 'Electrons bind to nuclei: the universe turns transparent and releases the cosmic microwave background',
      darkAges: 'Pervasive cosmic darkness before the ignition of the first stars',
      firstStars: 'Schematic Population III ignition in dark-matter halos (not yet directly observed)',
      reionization: 'Growing and merging ionized bubbles driven by ultraviolet light from the first galaxies',
      milkyWay: 'Early spiral disk assembly of our galaxy (overlapping the end of reionization)',
      solarSystem: 'Collapse of an enriched molecular cloud, possibly triggered by a nearby supernova (hypothesis)',
      earth: 'Planetary accretion, differentiation, and crust cooling in the circumstellar habitable zone',
      today: 'Dark-energy-dominated universe in accelerated cosmic expansion',
    },
  },
  flash: {
    close: 'Click to dismiss',
    milestone: 'Cosmic milestone',
    items: {
      reheating: {
        title: 'The Hot Big Bang',
        detail: 'Uniform decay of the inflaton field floods space with thermal radiation, igniting the hot universe.',
      },
      hadrons: {
        title: 'Quark confinement',
        detail: 'In a smooth analytic QCD crossover, quarks and gluons become confined into protons and neutrons within a still-homogeneous thermal bath.',
      },
      nucleosynthesis: {
        title: 'Primordial nucleosynthesis',
        detail: 'Once past the deuterium bottleneck, protons and neutrons yield {hFrac} hydrogen and {heFrac} helium by mass, with traces of deuterium and lithium.',
      },
      recombination: {
        title: 'Recombination and first light',
        detail: 'Atomic nuclei capture electrons to form neutral atoms. The cosmic fog clears and the earliest light travels freely as the microwave background.',
      },
      firstStars: {
        title: 'First stars',
        detail: 'Gravity overcomes thermal pressure in primordial overdensities, igniting the first massive stars and ending the dark ages.',
      },
      milkyWay: {
        title: 'Birth of the Milky Way',
        detail: 'Merging protogalactic fragments along cosmic filaments assemble the primordial disk of our galaxy.',
      },
      solarSystem: {
        title: 'The Solar System',
        detail: 'An enriched gas cloud collapses to form the Sun and protoplanetary disk, possibly triggered by a nearby supernova (hypothesis).',
      },
      earth: {
        title: 'Formation of Earth',
        detail: 'Collisions of planetesimals aggregate the proto-Earth, differentiating the core and allowing surface oceans to condense.',
      },
      today: {
        title: 'The cosmos today',
        detail: 'Billions of galaxies drift apart in an accelerated expansion driven by dark energy, while we trace back our cosmic heritage.',
      },
    },
  },
  scene: {
    unavailable: 'The scene is not available in this browser: it needs WebGL.',
    loadFailed: 'The scene could not be loaded. The panel and the control work as usual; reload the page to try again.',
    loadingWeb: 'Generating cosmic web…',
    webFailed: 'The cosmic web could not be generated on this device.',
  },
} satisfies Messages;
