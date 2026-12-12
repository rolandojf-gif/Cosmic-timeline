// GLSL3 shaders for the 5-regime scene architecture.
// All shaders run in mediump/highp with normalized or logarithmic uniforms.

export const BACKGROUND_VERTEX_SHADER = /* glsl */ `
  uniform mat4 uCamera;
  uniform mat4 uProjInv;
  out vec3 vDir;
  void main() {
    vec4 view = uProjInv * vec4(position.xy, 1.0, 1.0);
    vDir = mat3(uCamera) * (view.xyz / view.w);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const BACKGROUND_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec3 uOrigin;
  uniform float uDarkVeil, uDarkProgress, uCmbReveal, uThermalVeil;
  uniform float uTime, uHaze, uIntensity, uCmbLevel, uSigma, uEmit, uIonized, uReion;
  uniform vec3 uColour, uCmbHot, uCmbCold;
  in vec3 vDir;
  out vec4 fragColour;

  float n3(vec3 p) { return texture(uNoise, p).r; }

  // Homogeneous, isotropic volumetric medium, but alive: broad smooth
  // thermal undulation at several depths with slow drift, so being inside
  // an opaque plasma reads as pressure and depth, never as a flat colour
  // field. No ridge filaments, no anisotropic stretch, no clumps, no
  // bands: the contrast is declared micro-fluctuation exaggeration, and
  // uThermalVeil scales it from speculative quiet to quark-plasma glare.
  float density(vec3 p, float tSpeed) {
    vec3 q = p * 0.30;
    float broad = n3(q + vec3(tSpeed, -tSpeed * 0.7, tSpeed * 0.5));
    float mid = n3(q * 1.9 + vec3(-tSpeed * 0.6, tSpeed * 0.8, 0.37));
    float fine = n3(q * 4.3 + vec3(tSpeed * 1.7, 0.61, -tSpeed * 1.3));
    float field = broad * 0.55 + mid * 0.30 + fine * 0.15;
    float contrast = mix(0.30, 1.05, uThermalVeil);
    return clamp(0.5 + (field - 0.5) * 2.0 * contrast, 0.02, 0.98);
  }

  // Microwave-background pattern on the sky: blobs of about a degree
  // (first acoustic peak) with finer structure; contrast exaggerated.
  float cmb(vec3 dir) {
    vec3 p = dir * 2.0;
    float v = (n3(p) - 0.5) * 0.5 + (n3(p * 2.7 + 0.2) - 0.5) * 0.6 + (n3(p * 6.3 + 0.7) - 0.5) * 0.3 + (n3(p * 14.0 + 0.4) - 0.5) * 0.12;
    float broad = n3(dir * 0.74 + 0.31) - 0.5;
    return clamp(v * 2.1 + broad * 2.6, -1.0, 1.0);
  }

  void main() {
    vec3 dir = normalize(vDir);
    vec3 colour = vec3(0.0);
    float transmittance = 1.0;
    // Use the same sky on both sides of last scattering. Large patches
    // already modulate the calm, still-opaque emission at the stop itself.
    float reveal = uCmbReveal;
    float hotness = 0.5;
    if (uCmbLevel > 0.0 || reveal > 0.0) hotness = smoothstep(-0.7, 0.9, cmb(dir));
    if (uHaze > 0.001) {
      float tSpeed = uTime * mix(0.004, 0.016, uThermalVeil);
      vec3 hot = mix(uColour, vec3(1.0), 0.35);
      float radiance = 0.4 + 0.75 * uEmit;
      bool doFlare = uIntensity > 1.0;
      float flare = (uIntensity - 1.0) * 3.0;
      float calm = max(reveal, 1.0 - uHaze);
      float emerge = 1.0 - uHaze * uHaze;
      vec3 cmbBase = mix(uCmbCold, uCmbHot, 0.5) * 0.9;
      cmbBase *= mix(1.0, 0.35 + 1.55 * hotness, reveal);
      vec3 cmbColdScaled = uCmbCold * 0.4;
      vec3 cmbHotScaled = uCmbHot * 1.5;
      float hazeSigma = uHaze * uSigma;

      // March into the opaque plasma; it never ends, so what remains of the
      // ray sees more of the same glow.
      float s = 0.02;
      for (int i = 0; i < 28; i++) {
        vec3 p = uOrigin + dir * s;
        float d = density(p, tSpeed);
        float sigma = mix(0.35, 1.5, d) * hazeSigma;
        float ds = 0.015 + s * 0.15;
        vec3 baseCol = mix(uColour * 0.22, hot, clamp(d * 1.2, 0.0, 1.0));
        vec3 emission = baseCol * radiance * mix(0.16, 1.75, d * d);
        // Reheating: uniform isotropic thermal flash ignites the entire volume at once
        if (doFlare) {
          emission += vec3(1.0, 0.98, 0.91) * flare;
        }
        // Near recombination the plasma is calm: what remains are the hotter
        // and colder regions of the microwave-background pattern.
        if (calm > 0.0) {
          vec3 cmbPatch = mix(cmbBase, mix(cmbColdScaled, cmbHotScaled, hotness) * (0.15 + 1.6 * hotness * hotness), emerge);
          emission = mix(emission, cmbPatch, calm);
        }
        float absorbed = 1.0 - exp(-sigma * ds * 6.0);
        colour += transmittance * absorbed * emission;
        transmittance *= 1.0 - absorbed;
        // Early ray termination once remaining transmittance contributes < 0.01%
        // (well below 8-bit display precision after ACES tone mapping).
        if (transmittance < 0.0001) break;
        s += ds;
      }
      colour += transmittance * uColour * 0.25 * radiance;
      colour *= uIntensity * uHaze;
    }
    if (uThermalVeil > 0.001 && uHaze > 0.001) {
      // The opaque raymarch averages itself flat, so the living part of
      // the plasma is layered on top like the dark-ages veil: soft
      // volumetric sheets at several depths, drifting slowly, hotter and
      // colder patches of one homogeneous bath. Declared exaggeration of
      // micro-fluctuations, no filaments, clumps or point sources.
      vec3 veil = vec3(0.0);
      float trans = 1.0;
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        float depth = 0.10 + fi * 0.13;
        vec3 p = uOrigin * 0.30 + dir * depth;
        p += vec3(uTime * 0.006, -uTime * 0.004, uTime * 0.005) * (1.5 - depth * 0.4);
        vec3 q = p * 0.85;
        vec3 warp = vec3(
          n3(q * 0.4 + vec3(0.0, 0.0, uTime * 0.003)),
          n3(q * 0.4 + vec3(0.37, uTime * 0.002, 0.19)),
          n3(q * 0.4 + vec3(uTime * 0.0025, 0.53, 0.71))
        );
        q += (warp - 0.5) * 0.55;
        float field = n3(q) * 0.68 + n3(q * 2.3 + 0.31) * 0.24 + n3(q * 5.0 + 0.73) * 0.08;
        float dens = smoothstep(0.28, 0.85, field);
        vec3 cold = uColour * 0.10;
        vec3 hot = mix(uColour, vec3(1.0), 0.45) * 1.15;
        vec3 emission = mix(cold, hot, dens * dens);
        float absorbed = 1.0 - exp(-dens * 0.34);
        veil += trans * absorbed * emission;
        trans *= 1.0 - absorbed * 0.6;
      }
      colour = mix(colour, veil * (0.35 + 0.85 * uIntensity), uThermalVeil * 0.80);
    }
    if (uCmbLevel > 0.0) {
      vec3 sky = mix(uCmbCold * 0.5, uCmbHot * 1.4, hotness) * (0.12 + 1.6 * hotness * hotness);
      colour += sky * uCmbLevel * 1.4;
    }
    if (uDarkVeil > 0.0) {
      // Dark ages: no stars, but not an empty black cut either. Neutral
      // hydrogen and helium drift through a cooling microwave background
      // while gravity slowly gathers gas into filaments and denser knots.
      // Three soft volumetric layers at different depths give parallax as
      // the camera glides; contrast and clumping grow with uDarkProgress,
      // and the tint cools from the last warm afterglow to blue-grey.
      // Everything stays diffuse: no point sources before first stars.
      float prog = clamp(uDarkProgress, 0.0, 1.0);
      vec3 veil = vec3(0.0);
      float trans = 1.0;
      for (int i = 0; i < 14; i++) {
        float fi = float(i);
        float depth = 0.12 + fi * 0.11;
        vec3 p = uOrigin * 0.35 + dir * depth;
        // Slow drift, faster in the nearer layers, so the field lives
        // even while cosmic time is paused.
        p += vec3(uTime * 0.004, uTime * 0.0016, -uTime * 0.0026) * (1.4 - depth * 0.35);
        float scale = mix(0.85, 1.55, prog);
        vec3 q = p * scale;
        vec3 warp = vec3(
          n3(q * 0.45 + vec3(0.0, 0.0, uTime * 0.002)),
          n3(q * 0.45 + vec3(0.37, uTime * 0.0015, 0.19)),
          n3(q * 0.45 + vec3(uTime * 0.0012, 0.53, 0.71))
        );
        q += (warp - 0.5) * mix(0.55, 1.15, prog);
        float broad = n3(q);
        float mid = n3(q * 2.4 + 0.31);
        float fine = n3(q * 5.1 + 0.73);
        float ridge = 1.0 - abs(2.0 * mid - 1.0);
        float field = broad * 0.58 + mid * 0.27 + fine * 0.15;
        // Filaments sharpen as structure grows; early on it is only
        // the broad, faint unevenness inherited from recombination.
        float filament = pow(ridge, mix(3.0, 7.0, prog)) * mix(0.25, 1.0, prog);
        float knot = smoothstep(mix(0.78, 0.66, prog), 0.95, field) * prog;
        float density = smoothstep(0.30, 0.82, field) * 0.75
          + filament * 0.55 + knot * 0.8;
        vec3 warm = vec3(0.075, 0.052, 0.038);
        vec3 cold = vec3(0.030, 0.045, 0.075);
        vec3 gasTint = mix(warm, cold, prog);
        vec3 knotTint = vec3(0.10, 0.085, 0.13);
        vec3 emission = gasTint * (0.35 + density)
          + knotTint * knot * 0.9;
        float absorbed = 1.0 - exp(-density * 0.16);
        veil += trans * absorbed * emission;
        trans *= 1.0 - absorbed * 0.55;
      }
      // A faint all-sky floor so voids read as deep space with gas in it,
      // never as a flat black plane.
      veil += mix(vec3(0.010, 0.008, 0.010), vec3(0.004, 0.006, 0.012), prog);
      colour += uDarkVeil * veil * 2.6;
    }
    if (uReion > 0.001) {
      // 3D volumetric reionization bubbles: ionized H II cavities expand
      // monotonically with uIonized (Planck tanh history), bordered by luminous
      // photoionization fronts against subtle neutral H I intergalactic fog.
      float thresh = mix(0.74, 0.26, uIonized);
      vec3 rColour = vec3(0.0);
      float rTrans = 1.0;
      float rs = 0.08;
      for (int i = 0; i < 20; i++) {
        vec3 rp = (uOrigin + dir * rs) * 0.52;
        float b = n3(rp) * 0.72 + n3(rp * 2.1 + vec3(0.37, 0.19, 0.61)) * 0.28;
        float signedDist = b - thresh;
        float front = exp(-(signedDist * signedDist) / 0.0009);
        float cavity = smoothstep(0.0, 0.16, signedDist);
        float neutral = smoothstep(0.0, -0.14, signedDist);

        float rds = 0.04 + rs * 0.14;
        float sigmaR = (front * 0.78 + neutral * 0.34 + cavity * 0.03) * uReion;
        float absR = 1.0 - exp(-sigmaR * rds * 2.8);
        vec3 frontCol = mix(vec3(0.03, 0.46, 0.86), vec3(0.18, 0.78, 0.98), front);
        vec3 cavCol = vec3(0.015, 0.09, 0.18);
        vec3 neutCol = vec3(0.06, 0.018, 0.042);
        vec3 emitR = frontCol * front * 0.44 + cavCol * cavity * 0.08 + neutCol * neutral * 0.12;
        rColour += rTrans * absR * emitR;
        rTrans *= 1.0 - absR;
        if (rTrans < 0.01) break;
        rs += rds;
      }
      colour += rColour * uReion;
    }
    fragColour = vec4(colour, 1.0);
  }
`;

export const MATTER_VERTEX_SHADER = /* glsl */ `
  uniform int uN;
  uniform float uD, uBox, uPsiScale, uLambdaScale, uGas, uGain, uProj, uPointScale, uHalo;
  uniform vec3 uCam;
  in vec3 aLambda;
  out float vBright;
  out float vDense;
  void main() {
    int i = gl_VertexID;
    uint h = uint(i) * 747796405u + 2891336453u;
    h = ((h >> ((h >> 28u) + 4u)) ^ h) * 277803737u;
    vec3 jitter = vec3(float(h & 1023u), float((h >> 10u) & 1023u), float((h >> 20u) & 1023u)) / 1023.0;
    vec3 q = (vec3(float(i % uN), float((i / uN) % uN), float(i / (uN * uN))) + jitter) / float(uN);
    vec3 x = q + uD * position * uPsiScale;
    vec3 rel = (fract(x - uCam + 0.5) - 0.5) * uBox;
    vec3 l = aLambda * uLambdaScale;
    float f = (1.0 - uD * l.x) * (1.0 - uD * l.y) * (1.0 - uD * l.z);
    float rho = min(1.0 / max(abs(f), 0.03), 30.0);
    float shown = max(0.0, 1.0 + uGain * (rho - 1.0));
    float r = length(rel);
    float fade = 1.0 - smoothstep(0.32 * uBox, 0.48 * uBox, r);
    vec4 mv = modelViewMatrix * vec4(rel, 1.0);
    vBright = uGas * fade * pow(shown, 1.35) * smoothstep(0.5, 4.0, r);
    vDense = clamp(log(rho) / log(30.0), 0.0, 1.0);
    // Points carry a fixed flux whatever their size: early on they are large
    // and soft, so the gas reads as a medium rather than grains (licence).
    float soft = 1.0 - smoothstep(0.05, 0.4, uD);
    float size = clamp((0.6 + 2.5 * soft) * uProj / max(-mv.z, 0.1), 2.0 + 3.0 * soft, 4.0 + 10.0 * soft) * uPointScale;
    // Halo layer: one particle in eight, drawn large and faint, so that
    // filaments read as continuous glowing gas.
    if (uHalo > 0.0) {
      size *= 5.0;
      if (i % 8 != 0) size = 0.0;
      vBright *= 8.0 * uHalo;
    }
    // Soften the brightest tiny cores without enlarging their raster area.
    if (uHalo == 0.0) vBright *= mix(0.64, 1.0, smoothstep(2.0, 5.5, size));
    gl_PointSize = size;
    vBright *= 9.0 / max(size * size, 1.0);
    gl_Position = projectionMatrix * mv;
#ifdef CULL_DARK_POINTS
    // o2: a point whose brightness is exactly 0 adds ±0 to every pixel it
    // covers (beyond the fade radius, in emptied voids, too close). Put it
    // outside the clip volume, sprite included, so it is never rasterised.
    if (vBright == 0.0) gl_Position = vec4(4.0, 4.0, 4.0, 1.0);
#endif
  }
`;

export const MATTER_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  in float vBright;
  in float vDense;
  out vec4 fragColour;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c);
#ifdef DISCARD_DARK_FRAGMENTS
    // Early corner discard: r >= 0.5 makes smoothstep(0.4, 0.5, r) == 1.0 → disc == 0.0 → rgb == 0.
    if (r2 >= 0.25) discard;
#endif
    float disc = exp(-r2 * 16.0) * (1.0 - smoothstep(0.4, 0.5, sqrt(r2)));
    vec3 gas = vec3(0.28, 0.30, 0.75);
    vec3 mid = vec3(0.75, 0.45, 0.95);
    vec3 dense = vec3(1.0, 0.78, 0.55);
    vec3 colour = mix(mix(gas, mid, smoothstep(0.0, 0.45, vDense)), dense, smoothstep(0.45, 1.0, vDense)) * mix(0.05, 0.02, vDense);
    vec3 rgb = colour * vBright * disc;
#ifdef DISCARD_DARK_FRAGMENTS
    // o4: a fragment whose colour is exactly 0 (the sprite's corners, where
    // disc is 0) adds ±0 to the pixel; dropping it saves the blend write.
    if (rgb == vec3(0.0)) discard;
#endif
    fragColour = vec4(rgb, 1.0);
  }
`;

export const GALAXIES_VERTEX_SHADER = /* glsl */ `
  uniform float uD, uBoost, uBox, uProj, uVisible, uDFirst;
  uniform vec3 uCam;
  in vec3 aPsi;
  in vec4 aData;
  out float vAge;
  out float vSeed;
  out float vKind;
  out float vMember;
  out float vFade;
  out vec2 vRot;
  out float vIncl;
  out float vYoung;
  void main() {
    float growthRatio = uD * aData.x * uBoost / 1.686;
    vAge = log(max(growthRatio, 1e-6));
    vSeed = aData.z;
    vKind = aData.w;
    vMember = aData.y;
    float a = vSeed * 6.2831;
    vRot = vec2(cos(a), sin(a));
    vIncl = mix(0.25, 1.0, fract(vSeed * 7.13));
    vYoung = 1.0 - smoothstep(0.3, 1.2, vAge);
    vec3 x = position + uD * aPsi;
    vec3 rel = (fract(x - uCam + 0.5) - 0.5) * uBox;
    vec4 mv = modelViewMatrix * vec4(rel, 1.0);
    float r = length(rel);
    vFade = (1.0 - smoothstep(0.32 * uBox, 0.48 * uBox, r)) * uVisible;
    // Members of groups and clusters gather only once their peak is old.
    float memberOn = vMember > 0.5 ? smoothstep(1.4, 2.4, vAge) : 1.0;
    float lit = step(0.0, vAge) * memberOn;
    // Size: a young starburst is a point; galaxies grow with age (licence).
    float size = mix(0.9, 0.55 + 1.1 * vSeed, smoothstep(0.3, 1.6, vAge));
    if (vMember > 0.5) size *= 0.6;
    gl_PointSize = lit > 0.0 ? clamp(size * uProj / max(-mv.z, 0.1), 2.0, 96.0) : 0.0;
    gl_Position = projectionMatrix * mv;
#ifdef CULL_DARK_POINTS
    if (vFade == 0.0) gl_Position = vec4(4.0, 4.0, 4.0, 1.0);
#endif
  }
`;

export const GALAXIES_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  in float vAge;
  in float vSeed;
  in float vKind;
  in float vMember;
  in float vFade;
  in vec2 vRot;
  in float vIncl;
  in float vYoung;
  out vec4 fragColour;
  void main() {
    vec2 c = (gl_PointCoord - 0.5) * 2.0;
    // Orientation and inclination per galaxy (precomputed in vertex shader).
    vec2 p = vec2(vRot.x * c.x + vRot.y * c.y, -vRot.y * c.x + vRot.x * c.y);
    p.y /= vIncl;
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    float r = sqrt(r2);
    vec3 colour;
    if (vYoung > 0.5) {
      // First stars: a hot blue flash.
      float core = exp(-r2 * 30.0);
      colour = vec3(0.55, 0.7, 1.0) * (core * 9.0 + exp(-r * 6.0) * 0.6);
    } else {
      bool spiral = vKind < 0.62 && vMember < 0.5;
      float bulge = exp(-r2 * 60.0);
      float disk = exp(-r * 4.5);
      float body;
      vec3 tint;
      if (spiral) {
        float theta = atan(p.y, p.x);
        float arms = 0.5 + 0.5 * cos(2.0 * (theta - log(r + 0.02) * 3.2) + vSeed * 9.0);
        body = disk * (0.35 + 0.9 * arms * smoothstep(0.05, 0.25, r));
        tint = mix(vec3(0.55, 0.68, 1.0), vec3(1.0, 0.9, 0.75), bulge);
      } else {
        body = exp(-pow(r, 0.6) * 5.5);
        tint = vec3(1.0, 0.86, 0.68);
      }
      // Older galaxies are redder (licence).
      tint = mix(tint, tint * vec3(1.0, 0.92, 0.8), smoothstep(1.5, 3.0, vAge));
      colour = tint * (body * 2.2 + bulge * 6.0);
    }
    fragColour = vec4(colour * vFade, 1.0);
  }
`;

export const GRADING_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const GRADING_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uSeed;
  uniform float uSaturation;
  uniform vec3 uOpticalHorizon;
  uniform float uHorizonPhase;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
  void main() {
    vec4 c = texture2D(tDiffuse, vUv);
    c.rgb = ACESFilmicToneMapping(c.rgb);
    c = sRGBTransferOETF(c);
    float edgeDist = length(vUv - 0.5) * 2.0;
    float rim = smoothstep(0.45, 1.35, edgeDist);
    float vignette = mix(1.0, smoothstep(1.15, 0.35, length(vUv - 0.5) * 1.4), 0.55);
    float grain = (hash(vUv * 1000.0) - 0.5) * 0.02;
    float luma = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 graded = mix(vec3(luma), c.rgb, uSaturation);

    // opticalHorizon licence: observer-frame horizon cues in the final grading
    // pass (zero extra passes, zero extra textures).
    // 1. Opaque established-physics plasma: enclosing peripheral luminous pressure.
    float breath = 0.85 + 0.15 * sin(uHorizonPhase * 0.7);
    float pressure = uOpticalHorizon.x * breath;
    vignette = mix(vignette, vignette * 0.88, pressure * rim);
    graded += vec3(0.04, 0.045, 0.055) * pressure * rim;

    // 2. Recombination clearing: gossamer outward luminance as first light frees.
    float releaseWave = smoothstep(0.35, 0.95, edgeDist) * (1.0 - smoothstep(0.95, 1.55, edgeDist));
    vignette = mix(vignette, 1.0, uOpticalHorizon.y * 0.35);
    graded += vec3(0.14, 0.095, 0.045) * uOpticalHorizon.y * releaseWave;

    // 3. Speculative tier: frosted epistemic uncertainty edge veil, clearing at tEW.
    float veilMask = uOpticalHorizon.z * smoothstep(0.4, 1.35, edgeDist);
    graded = mix(graded, vec3(0.18, 0.16, 0.24), veilMask * 0.22);

    gl_FragColor = vec4(graded * vignette + grain, 1.0);
  }
`;
