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
    technical: 'Technical data',
    temperature: 'Radiation temperature',
    thermalEnergy: 'Typical thermal energy of a particle: kT = {energy}.',
    redshift: 'Redshift z',
    redshiftMeaning: 'Light arrives stretched 1 + z = {factor} times.',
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
      state: 'Quantum foam: smooth continuous spacetime dissolves into quantum fluctuations at the Planck scale.',
      temp: 'Approximately {temp}: Planck temperature limit, where gravity requires a quantum formulation.',
      forces: 'Unified quantum gravity: all four fundamental interactions presumably operated as one.',
      limit: 'No experiment can reach Planckian energies ({energy}). A confirmed quantum theory of gravity is currently lacking.',
    },
    inflation: {
      state: 'Supercooled quantum vacuum in accelerated exponential expansion driven by the inflaton field.',
      temp: 'Supercooled: violent metric expansion dilutes prior thermal radiation, driving temperature towards absolute zero.',
      forces: 'Gravity decoupled; strong and electroweak interactions probably unified at the GUT scale.',
      limit: 'The energy scale of inflation is only bounded from above by B-mode polarization limits in the CMB, without direct detection.',
    },
    reheating: {
      state: 'Omnidirectional thermal ignition: the inflaton decays suddenly, filling space with an incandescent plasma.',
      temp: 'Approximately {temp}: the cold vacuum ignites into the true hot Big Bang upon the cessation of inflation.',
      forces: 'Strong and electroweak forces decoupling during the thermalization of the plasma.',
      limit: 'The exact reheating temperature depends on the specific inflaton potential and lacks a strict observational lower bound.',
    },
    primordialPlasma: {
      state: 'Relativistic thermal soup: ultra-dense plasma of massless fundamental particles in thermal equilibrium.',
      temp: 'Continuous cooling from {tempHigh} down to {tempLow} heading towards the electroweak scale.',
      forces: 'Electromagnetic and weak forces unified into a single interaction; the Higgs field has not yet condensed mass.',
      limit: 'Modern colliders such as the LHC test particle physics up to the electroweak scale. Above this energy no laboratory data exists.',
    },
  },
  evidence: {
    observed: 'observed',
    'established-physics': 'established physics, not directly observed',
    'model-dependent': 'model-dependent, not directly observed',
    speculative: 'speculative',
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
        'Here gravity would need a quantum theory that does not exist yet. No confirmed theory describes this instant: the control starts at the Planck time because that is where known theories stop working, not because something starts there. Time is counted from the extrapolated beginning of the expansion, which is not an observed event.',
    },
    inflation: {
      name: 'Inflation',
      short: 'Inflation',
      description:
        'A hypothesis: an accelerated expansion that stretches the vacuum and dilutes any prior fluctuations, cooling the universe down to near absolute zero. Quantum fluctuations in space stretch across macroscopic scales, seeding future galaxies.',
      reheatingName: 'Reheating: Hot Big Bang',
      reheatingDescription:
        'As inflation halts, the decay of the inflaton releases its vast energy into violent thermal reheating: the true hot Big Bang. The cold vacuum ignites into an incandescent plasma of particles filling the entire cosmos with neither center nor edge.',
      primordialPlasmaName: 'Primordial plasma',
      primordialPlasmaDescription:
        'Following the thermal ignition of the hot Big Bang, the cosmos is a dense relativistic soup of all massless Standard Model particles. As space expands, the plasma cools continuously before reaching the electroweak crossover.',
    },
    quarks: {
      name: 'Quark–gluon plasma',
      short: 'Quarks',
      description:
        'Born directly from the thermal reheating that ignited the Hot Big Bang, this boiling plasma passes through the electroweak crossover, where particles acquire mass through the Higgs field. Quarks and gluons move freely at relativistic speeds alongside leptons and photons. This is physics tested in colliders, applied to a primordial universe at trillions of degrees.',
    },
    hadrons: {
      name: 'Hadron epoch',
      short: 'Hadrons',
      description:
        'Upon cooling below the quantum chromodynamics crossover, quarks become permanently confined inside protons, neutrons and other hadrons. The near-total annihilation of matter and antimatter leaves a small matter excess and calms the fluid, turning it denser and heavier. Towards the end, neutrinos decouple and the neutron-to-proton ratio freezes.',
    },
    nucleosynthesis: {
      name: 'Big Bang nucleosynthesis',
      short: 'Nucleosynthesis',
      description:
        'Once photons stop breaking deuterium apart, protons and neutrons combine into nuclei of deuterium, helium and a little lithium. The abundances set in these minutes are measured today in very old gas and match the prediction, except for a known discrepancy in lithium.',
    },
    recombination: {
      name: 'Recombination',
      short: 'Recombination',
      description:
        'Electrons and nuclei combine into neutral atoms and light stops scattering off them. That light, stretched by the expansion ever since, is the cosmic microwave background: the oldest image of the universe we can observe.',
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
        'According to simulations, the first stars form in small dark matter halos, from hydrogen and helium without heavier elements, and were probably very massive and short-lived. They have not been observed yet.',
    },
    reionization: {
      name: 'Reionization',
      short: 'Reionization',
      description:
        'Ultraviolet light from the first galaxies strips the electrons from hydrogen again, and the gas between galaxies stops absorbing that light. The anchor is the midpoint measured by Planck; spectra of distant quasars date the end.',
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
        'The first solids condense in the disk around the young Sun. Their age, measured with radioactive lead clocks in meteorites, is one of the most precise dates in this history.',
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
    controlScale: {
      name: 'control scale',
      detail:
        'The control is logarithmic by segments: each stop has a fixed position and, between two stops, time advances logarithmically. {equalShare} of the track is shared equally between segments and the rest follows their true logarithmic length. The ruler under the control shows the true scale.',
    },
    colour: {
      name: 'colour of the light',
      detail:
        'The colour is that of a black body at the model temperature, computed with the colour-matching functions of the CIE standard observer. Above {saturation} kelvin the hue no longer changes: that light is mostly ultraviolet, X-rays or gamma rays, and the screen only shows its visible part. In the speculative tier, violet represents the quantum foam and inflationary vacuum, flashing into incandescent white during thermal reheating.',
    },
    brightness: {
      name: 'brightness',
      detail:
        'Brightness follows a logarithmic temperature scale. Below {draper} K ({celsius} °C) the plasma stops glowing visibly. In the Dark Ages there are no stars, but no flat black either: diffuse layers of neutral gas drift slowly and gather into filaments as the epoch advances, cooling in tint from the last microwave-background afterglow. It is an illustrative texture without point sources of light, with contrast exaggerated so it can be seen.',
    },
    haze: {
      name: 'haze',
      detail:
        'Until last scattering, at z = {zStar}, light cannot travel freely and the scene looks like a glowing haze. Afterwards the haze clears; how quickly it clears is a choice.',
    },
    plasma: {
      name: 'plasma',
      detail:
        'Violet Planck foam stretches into indigo strands during inflation. Their direction, contrast and cooling are illustrative. Reheating lights the whole field. Turbulence distinguishes the quark plasma from clumps in the hadron era. We boost brightness differences at this stage and during nucleosynthesis.',
    },
    cmbContrast: {
      name: 'microwave background contrast',
      detail:
        'At recombination, warm and cool patches become clearer as the haze lifts. The synthetic pattern combines noise on several scales, including broad patches, with greatly exaggerated contrast.',
    },
    separation: {
      name: 'separation',
      detail:
        'Between the first instant with model values and today, distances grow about {range} times. On screen, the separation between particles follows the logarithm of that growth, not its value.',
    },
    motion: {
      name: 'motion',
      detail:
        'The camera drifts slowly and continuously through the periodic box while the page is visible, showing depth and parallax across structures. With reduced motion preference, the camera stays fixed.',
    },
    structure: {
      name: 'structure',
      detail:
        'The distribution of matter is computed using the truncated Zel\'dovich approximation from the linear power spectrum normalised with Planck 2018. Particles follow displacements and densities derived from the deformation tensor.',
    },
    density: {
      name: 'number of particles',
      detail:
        'The scene draws {desktop} particles on desktop and {mobile} on mobile. They represent matter. The smallest points are dimmed to reduce shimmer.',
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
        'The camera moves within a periodic field. The view follows the pointer during a drag. At the Solar System and Earth stops the camera orbits the subject with limited angles, pan and zoom. Select the same stop again or double-click to reset the view.',
    },
    transitions: {
      name: 'steps between instants',
      detail:
        'The scene takes {duration} to reach a selected stop unless reduced motion is enabled. The panel updates immediately. Inflation strands, the reheating flash, hadron clumps, nucleosynthesis shading and recombination patches appear during the last {lead} of the age at each stop. Luminous points switch on at First stars. The disc and camera approach appear gradually over the last {discLead} of the logarithmic Milky Way to Solar System segment.',
    },
    grading: {
      name: 'grading and post-processing',
      detail:
        'The final image undergoes tone mapping to compress the dynamic range of glowing light, subtle edge vignetting, and fine grain to prevent colour banding across soft gradients. In the plasma regime, saturation stays neutral to preserve the true black-body hue.',
    },
    reionizationBubbles: {
      name: 'reionization bubbles',
      detail:
        'The global fraction of reionized hydrogen follows the Planck 2018 hyperbolic-tangent transition centred at z = {zRe}. The three-dimensional geometry of the bubbles, the cyan glow of photoionization fronts and the faint haze of the remaining neutral gas are a visual representation to distinguish the transitioning medium.',
    },
    localView: {
      name: 'Solar System and Earth close-ups',
      detail:
        'We enlarge the Sun and Earth within the marked galaxy. The camera approaches gradually across the whole Milky Way to Solar System segment, the disc fading in as it nears, and follows the planet between these stops. We keep a faint disc and orbital guide behind Earth, dim the galaxies and return to the wide view by Today. Sizes, orbit, colours and motion are illustrative.',
    },
    milkyWayPin: {
      name: 'Milky Way location',
      detail:
        'In the periodic cosmic web, a representative spiral galaxy is marked illustratively to spatially contextualise the origin of our galaxy, the Solar System, and the Earth.',
    },
  },
  callout: {
    reheating: 'The Hot Big Bang',
    reheatingSub: 'Reheating: birth of the thermal cosmos',
    milkyWay: 'Milky Way',
    milkyWaySub: 'Our galaxy forming',
    solarSystem: 'Solar System',
    solarSystemSub: 'Forming in the Orion Arm',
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
      planck: 'Quantum foam of spacetime at extreme Planckian densities',
      inflation: 'Superluminal metric expansion smoothing the fabric of spacetime',
      reheating: 'Inflaton field decay: birth of the hot thermal Big Bang',
      primordialPlasma: 'Unified forces and massless elementary particles in thermal equilibrium',
      quarks: 'Ultradense quark-gluon plasma in a nearly perfect fluid state',
      hadrons: 'Thermal drop below the QCD crossover: quark confinement into protons and neutrons',
      nucleosynthesis: 'Primordial fusion: formation of helium, deuterium, and lithium nuclei',
      recombination: 'Electrons bind to nuclei: the universe turns transparent and releases the cosmic microwave background',
      darkAges: 'Pervasive cosmic darkness before the ignition of the first stars',
      firstStars: 'Gravitational collapse of primordial pristine clouds: birth of Population III stars',
      reionization: 'Ultraviolet photons from the first stars and galaxies ionise intergalactic gas',
      milkyWay: 'Early galactic disk assembly along the local cosmic filament',
      solarSystem: 'Gravitational collapse of a molecular cloud enriched with supernova heavy elements',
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
        detail: 'Decay of the inflaton field floods space with thermal radiation, igniting the hot observable universe.',
      },
      hadrons: {
        title: 'Quark confinement',
        detail: 'As the plasma cools below the QCD crossover, quarks and gluons become permanently bound into protons and neutrons.',
      },
      nucleosynthesis: {
        title: 'Primordial nucleosynthesis',
        detail: 'Protons and neutrons fuse into the very first atomic nuclei of helium, deuterium, and traces of lithium.',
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
        detail: 'A molecular cloud enriched by past supernova generations collapses to form the Sun and the protoplanetary disk.',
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
