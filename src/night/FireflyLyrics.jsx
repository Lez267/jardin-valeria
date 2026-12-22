import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from '../world/terrain'
import { tod } from './tod'
import { LYRICS } from '../jardin/lyrics'
import { songLive } from '../jardin/music'
import { heartsIntensityAt } from '../jardin/choreography'
import { useValley } from '../store'
import { lyricScale } from '../jardin/lyric-layout'
import { mobileVisuals } from '../jardin/mobile-visuals'

const GHOSTS = 4          // light-streak trail copies per firefly while flying
const MAX_PTS = 4400      // rich constellation of stars & fireflies per lyric line
const PRE_LEAD = 0.65     // seconds before each word to launch fireflies from below
const DEPART_DUR = 1.15   // seconds for fireflies to scatter upward into the sky

const HEART_COUNT = 10
const HEART_PTS = 54
const HEART_GHOSTS = 3

const TEX_W = 2048
const TEX_H = 512
const TIMING_W = 512

/** Breaks a lyric line into 1 or 2 balanced rows of words */
function splitRows(words) {
  const full = words.map((w) => w.text).join(' ')
  if (full.length <= 28 || words.length <= 3) return [words]
  const half = full.length / 2
  let best = 1, bestDiff = 1e9, acc = 0
  for (let i = 0; i < words.length - 1; i++) {
    acc += words[i].text.length + (i > 0 ? 1 : 0)
    const d = Math.abs(acc - half)
    if (d < bestDiff) { bestDiff = d; best = i + 1 }
  }
  return [words.slice(0, best), words.slice(best)]
}

/** Creates one dual-mode ping-pong slot supporting live switching between:
 *  - Mode 0 ('stars' / Destellos): 100% pure twinkling 4-point stars & fireflies + invisible DoF focus-shield
 *  - Mode 1 ('calligraphy' / Caligrafía): crisp luminous cursive revealed word-by-word + delicate dancing fireflies */
function createLyricSlot() {
  const textCanvas = document.createElement('canvas')
  textCanvas.width = TEX_W
  textCanvas.height = TEX_H
  const textTex = new THREE.CanvasTexture(textCanvas)
  textTex.colorSpace = THREE.SRGBColorSpace
  textTex.anisotropy = 8
  textTex.minFilter = THREE.LinearFilter
  textTex.magFilter = THREE.LinearFilter

  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = TEX_W
  shadowCanvas.height = TEX_H
  const shadowTex = new THREE.CanvasTexture(shadowCanvas)
  shadowTex.minFilter = THREE.LinearFilter
  shadowTex.magFilter = THREE.LinearFilter

  const timingData = new Float32Array(TIMING_W * 2 * 4)
  const timingTex = new THREE.DataTexture(timingData, TIMING_W, 2, THREE.RGBAFormat, THREE.FloatType)
  timingTex.minFilter = THREE.LinearFilter
  timingTex.magFilter = THREE.LinearFilter

  // Shared 3D plane:
  //  - In 'stars' mode (uMode = 0): invisible DoF focus-shield + soft daytime-only warm contrast mist
  //  - In 'calligraphy' mode (uMode = 1): razor-sharp luminous cursive calligraphy with velvety drop shadow
  const planeGeo = new THREE.PlaneGeometry(1, 1)
  const planeUniforms = {
    uTextMap: { value: textTex },
    uShadowMap: { value: shadowTex },
    uTimingMap: { value: timingTex },
    uT: { value: -10 },
    uNight: tod.uNight,
    uDusk: tod.uDusk,
    uTwoRow: { value: 0 },
    uAccent: { value: 0 },
    uVisible: { value: 0 },
    uMode: { value: 0 }, // 0 = stars (Destellos), 1 = calligraphy (Caligrafía)
    uGlow: { value: 1 },
  }

  const planeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    // Always draw the lyrics in front, while writing their focal depth.
    // Disabling depthTest also disables depth writes in WebGL.
    depthTest: true,
    depthFunc: THREE.AlwaysDepth,
    uniforms: planeUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTextMap, uShadowMap, uTimingMap;
      uniform float uT, uNight, uDusk, uTwoRow, uAccent, uVisible, uMode, uGlow;
      varying vec2 vUv;

      void main() {
        if (uVisible < 0.5) discard;
        float rowV = uTwoRow > 0.5 ? (vUv.y >= 0.48 ? 0.25 : 0.75) : 0.25;
        vec2 tm = texture2D(uTimingMap, vec2(vUv.x, rowV)).rg;
        float rev = smoothstep(tm.x - 0.18, tm.x + 0.16, uT);
        float dis = 1.0 - smoothstep(tm.y - 0.04, tm.y + 0.55, uT);
        float mask = rev * dis;
        if (mask < 0.004) discard;

        float shadA = texture2D(uShadowMap, vUv).a;
        float textA = texture2D(uTextMap, vUv).a;
        // Write depth = 5.5m (sharp DoF plane) everywhere inside the soft letter aura so DoF never blurs either style!
        if (max(textA, shadA) * mask < 0.025) discard;

        float dayW = 1.0 - smoothstep(0.15, 0.75, uNight);

        if (uMode < 0.5) {
          // Mode 0: 'stars' (Destellos) — completely clear at night/sunset, subtle warm contrast mist by day only
          vec3 tint = mix(vec3(0.028, 0.01, 0.003), vec3(0.035, 0.006, 0.014), uDusk);
          float alpha = shadA * mask * dayW * 0.44;
          gl_FragColor = vec4(tint, alpha);
        } else {
          // Mode 1: 'calligraphy' (Caligrafía) — crisp luminous cursive painted word-by-word
          float tip = smoothstep(0.24, 0.0, abs(uT - tm.x)) * rev;
          vec3 shadCol = mix(vec3(0.015, 0.018, 0.045), mix(vec3(0.035, 0.012, 0.004), vec3(0.045, 0.008, 0.018), uDusk), dayW);
          float shadOp = shadA * mix(0.55, 0.78, dayW);

          vec3 dayInk = vec3(1.0, 0.98, 0.90);
          vec3 goldInk = vec3(1.0, 0.90, 0.58);
          vec3 roseInk = vec3(1.0, 0.78, 0.84);
          vec3 baseInk = mix(dayInk, mix(goldInk, roseInk, uAccent * 0.28), smoothstep(0.15, 0.85, uNight));
          float nightBoost = mix(1.05, 2.75, uNight) * (1.0 + uDusk * 0.12 + tip * 0.65);
          nightBoost = mix(1.0, nightBoost, uGlow);
          vec3 inkCol = baseInk * nightBoost;

          float outA = clamp(textA + shadOp * (1.0 - textA), 0.0, 1.0) * mask;
          vec3 outCol = mix(shadCol, inkCol, clamp(textA / max(outA / max(mask, 0.001), 0.001), 0.0, 1.0));
          gl_FragColor = vec4(outCol, outA);
        }
      }
    `,
  })

  const planeMesh = new THREE.Mesh(planeGeo, planeMat)
  planeMesh.frustumCulled = false
  planeMesh.renderOrder = 20

  // Living golden fireflies & 4-point twinkling star glints
  const N = MAX_PTS * GHOSTS
  const geo = new THREE.BufferGeometry()
  for (const [name, size] of [
    ['position', 3],
    ['aTarget', 3],
    ['aDepart', 3],
    ['aS', 4],
    ['aTime', 3],
  ]) {
    geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(N * size), size))
  }
  geo.setDrawRange(0, 0)

  const sparkUniforms = {
    uT: { value: -10 },
    uNight: tod.uNight,
    uDusk: tod.uDusk,
    uPx: { value: Math.min(window.devicePixelRatio, 2) },
    uMode: { value: 0 }, // 0 = full star constellation, 1 = delicate fireflies painting/orbiting calligraphy
    uLayoutScale: { value: 1 },
    uSparkGlow: { value: 1 },
    uCalSpark: { value: 1 },
  }

  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: sparkUniforms,
    vertexShader: /* glsl */ `
      uniform float uT, uNight, uDusk, uPx, uMode, uLayoutScale, uSparkGlow, uCalSpark;
      attribute vec3 aTarget, aDepart, aTime;
      attribute vec4 aS; // xyz seeds, w = accent
      varying float vA, vAccent, vStar, vTwinkle;

      vec3 posAt(float t) {
        vec3 s = aS.xyz;
        float gIn = smoothstep(0.0, 1.0, (t - aTime.x) / ${PRE_LEAD.toFixed(2)});
        float gOut = smoothstep(0.0, 1.0, (t - aTime.y) / ${DEPART_DUR.toFixed(2)});

        // Tighter shimmer in 'stars' mode so letter shapes stay crisp; looser fairy orbit in 'calligraphy' mode
        float driftAmp = mix(0.0045, 0.036, uMode);
        vec3 holdP = aTarget + vec3(
          sin(t * (1.8 + s.x) + s.y * 50.0) * driftAmp,
          cos(t * (1.6 + s.y) + s.x * 45.0) * driftAmp,
          sin(t * 1.5 + s.z * 40.0) * 0.015
        );

        float angIn = s.z * 6.2832 + gIn * 2.6;
        vec3 curlIn = vec3(cos(angIn), sin(angIn), sin(angIn * 0.7) * 0.3) * sin(gIn * 3.1416) * (0.14 + s.x * 0.16);
        float angOut = s.x * 6.2832 + gOut * 2.4;
        vec3 curlOut = vec3(cos(angOut), sin(angOut) * 0.5, cos(angOut * 0.6) * 0.3) * sin(gOut * 3.1416) * (0.16 + s.y * 0.22);

        vec3 p = mix(position, holdP, gIn) + curlIn;
        p = mix(p, aDepart, gOut * gOut) + curlOut;
        return p;
      }

      void main() {
        float k = aTime.z;
        float t = uT - k * 0.028;
        float gIn = smoothstep(0.0, 1.0, (uT - aTime.x) / ${PRE_LEAD.toFixed(2)});
        float gOut = smoothstep(0.0, 1.0, (uT - aTime.y) / ${DEPART_DUR.toFixed(2)});

        float appear = smoothstep(0.02, 0.28, (uT - aTime.x) / ${PRE_LEAD.toFixed(2)});
        float vanish = 1.0 - smoothstep(0.14, 1.0, gOut);
        float life = appear * vanish;

        float moving = max(sin(gIn * 3.1416), sin(gOut * 3.1416));
        float trail = k < 0.5 ? 1.0 : moving * pow(1.0 - k / ${GHOSTS}.0, 1.8) * 0.72;
        float held = gIn * (1.0 - gOut);

        float isStar = (k < 0.5 && aS.y > 0.82) ? 1.0 : 0.0;
        float tw = 0.5 + 0.5 * sin(uT * (3.2 + aS.x * 3.4) + aS.z * 65.0);

        float starModeBlink = isStar > 0.5
          ? (0.55 + 0.85 * pow(tw, 2.0))
          : mix(0.6 + 0.4 * sin(uT * 2.6 + aS.z * 50.0), 0.82 + 0.18 * tw, held);

        // In 'calligraphy' mode, keep ~30% of fireflies flying & gently twinkling on desktop; hide on phones for clean legibility
        float calKeep = step(0.68, aS.x);
        float calHold = step(0.86, aS.y) * (0.35 + 0.65 * pow(tw, 2.0));
        float calBlink = calKeep * mix(calHold, 1.0, clamp(moving * 1.45, 0.0, 1.0)) * uCalSpark;

        float blink = mix(starModeBlink, calBlink, uMode);
        float isMobile = step(uSparkGlow, 0.99);
        float mobileThin = mix(1.0, step(0.42, aS.z), isMobile * (1.0 - uMode));
        float travelDamp = mix(1.0, mix(1.0, 0.35, moving), isMobile);

        vec4 mv = modelViewMatrix * vec4(posAt(t), 1.0);
        vA = life * blink * mobileThin * trail * travelDamp * smoothstep(0.4, 1.5, -mv.z);
        vAccent = aS.w;
        vStar = isStar;
        vTwinkle = tw;

        float baseSz = k < 0.5 ? (isStar > 0.5 ? 4.4 : mix(3.0, 2.35, held)) : 1.9;
        gl_PointSize = min(baseSz * uPx * 6.3 / max(-mv.z, 0.5) * (1.0 + 0.22 * moving), 16.0 * uPx) * uLayoutScale;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNight, uDusk, uMode, uSparkGlow;
      varying float vA, vAccent, vStar, vTwinkle;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5 || vA < 0.01) discard;

        float shape;
        if (vStar > 0.5) {
          float core = pow(smoothstep(0.32, 0.0, d), 2.2);
          float rayH = exp(-abs(uv.y) * 26.0) * smoothstep(0.5, 0.0, abs(uv.x));
          float rayV = exp(-abs(uv.x) * 26.0) * smoothstep(0.5, 0.0, abs(uv.y));
          shape = core + (rayH + rayV) * (0.35 + 0.45 * vTwinkle);
        } else {
          float core = smoothstep(0.46, 0.0, d);
          shape = core * core;
        }

        vec3 gold = vec3(1.0, 0.90, 0.54);
        vec3 rose = vec3(1.0, 0.72, 0.80);
        vec3 starWhite = vec3(1.0, 0.97, 0.86);
        vec3 col = mix(mix(gold, rose, vAccent * 0.28), starWhite, vStar * 0.55);

        float energy = mix(2.6, 7.6, uNight) * (1.0 + uDusk * 0.25) * uSparkGlow;
        gl_FragColor = vec4(col * shape * vA * energy, 1.0);
      }
    `,
  })

  const sparkPts = new THREE.Points(geo, sparkMat)
  sparkPts.frustumCulled = false
  sparkPts.renderOrder = 21

  return {
    textCanvas,
    shadowCanvas,
    textTex,
    shadowTex,
    timingData,
    timingTex,
    planeMesh,
    planeUniforms,
    geo,
    sparkUniforms,
    sparkPts,
    lineId: -1,
  }
}

/** Populates both the crisp calligraphy/shield textures and the star/firefly swarm for a lyric line */
function fillSlot(slot, line, seedBase) {
  const tCx = slot.textCanvas.getContext('2d', { willReadFrequently: true })
  const sCx = slot.shadowCanvas.getContext('2d')
  tCx.clearRect(0, 0, TEX_W, TEX_H)
  sCx.clearRect(0, 0, TEX_W, TEX_H)

  const rows = splitRows(line.words)
  const isTwoRow = rows.length > 1
  const isFinale = line.cue === 'finale'
  let fontSize = isFinale ? 245 : isTwoRow ? 148 : 186

  const setupFonts = (sz) => {
    const f = `${sz}px "Great Vibes", cursive`
    tCx.font = f
    sCx.font = f
    if ('letterSpacing' in tCx) tCx.letterSpacing = isTwoRow ? '2px' : '3px'
    if ('letterSpacing' in sCx) sCx.letterSpacing = isTwoRow ? '2px' : '3px'
    tCx.textAlign = 'left'
    tCx.textBaseline = 'alphabetic'
    sCx.textAlign = 'left'
    sCx.textBaseline = 'alphabetic'
  }

  const measureAll = () => {
    const spW = tCx.measureText(' ').width * 1.15
    let maxW = 0
    const res = rows.map((rowWords) => {
      const widths = rowWords.map((w) => tCx.measureText(w.text).width)
      const totalW = widths.reduce((a, b) => a + b, 0) + spW * Math.max(0, rowWords.length - 1)
      maxW = Math.max(maxW, totalW)
      return { rowWords, widths, totalW }
    })
    return { measured: res, spaceW: spW, maxRowW: maxW }
  }

  setupFonts(fontSize)
  let { measured, spaceW, maxRowW } = measureAll()
  if (maxRowW > TEX_W - 180) {
    fontSize = Math.floor(fontSize * ((TEX_W - 180) / maxRowW))
    setupFonts(fontSize)
    ;({ measured, spaceW, maxRowW } = measureAll())
  }

  const rowMeta = []
  measured.forEach(({ rowWords, widths, totalW }, rIdx) => {
    const baseline = isTwoRow ? (rIdx === 0 ? 198 : 390) : 310
    let x = (TEX_W - totalW) * 0.5
    const spans = []

    // Soft velvety shadow + DoF focus-shield mask
    sCx.save()
    sCx.fillStyle = '#ffffff'
    sCx.shadowColor = '#ffffff'
    sCx.shadowBlur = 26
    sCx.shadowOffsetY = 4
    let sx = x
    for (let i = 0; i < rowWords.length; i++) {
      sCx.fillText(rowWords[i].text, sx, baseline)
      sx += widths[i] + spaceW
    }
    sCx.restore()

    // Crisp cursive stroke (used directly in 'calligraphy' mode & sampled for stars in 'stars' mode)
    tCx.fillStyle = '#ffffff'
    for (let i = 0; i < rowWords.length; i++) {
      const w = rowWords[i]
      const ww = widths[i]
      tCx.fillText(w.text, x, baseline)
      const nextWord = rowWords[i + 1] || rows[rIdx + 1]?.[0]
      const nextT = nextWord ? nextWord.t : line.end
      const dur = Math.max(0.18, Math.min(0.48, (nextT - w.t) * 0.55))
      spans.push({ x0: x, x1: x + ww, t: w.t, dur })
      x += ww + spaceW
    }
    rowMeta.push({ spans })
  })

  slot.textTex.needsUpdate = true
  slot.shadowTex.needsUpdate = true

  const td = slot.timingData
  const globalLeft = (TEX_W - maxRowW) * 0.5
  for (let r = 0; r < 2; r++) {
    const meta = rowMeta[Math.min(r, rowMeta.length - 1)]
    for (let c = 0; c < TIMING_W; c++) {
      const px = (c / (TIMING_W - 1)) * TEX_W
      let span = meta.spans[0]
      let bestD = 1e9
      for (const sp of meta.spans) {
        const d = px < sp.x0 ? sp.x0 - px : px > sp.x1 ? px - sp.x1 : 0
        if (d < bestD) { bestD = d; span = sp }
      }
      const frac = span.x1 > span.x0 ? Math.min(1, Math.max(0, (px - span.x0) / (span.x1 - span.x0))) : 0
      const revealT = span.t + frac * span.dur
      const normX = Math.min(1, Math.max(0, (px - globalLeft) / Math.max(1, maxRowW)))
      const departT = line.end + normX * 0.32
      const idx = (r * TIMING_W + c) * 4
      td[idx] = revealT
      td[idx + 1] = departT
      td[idx + 2] = 0
      td[idx + 3] = 1
    }
  }
  slot.timingTex.needsUpdate = true

  const targetWorldW = isFinale ? 2.6 : Math.min(4.85, Math.max(2.75, maxRowW / 255))
  const scale = maxRowW > 1 ? targetWorldW / maxRowW : 0.0025
  const planeW = TEX_W * scale
  const planeH = TEX_H * scale
  const yOffset = isTwoRow ? 0.36 : 0.22

  slot.planeMesh.scale.set(planeW, planeH, 1)
  slot.planeMesh.position.set(0, yOffset, 0)
  slot.planeUniforms.uTwoRow.value = isTwoRow ? 1 : 0
  slot.planeUniforms.uAccent.value = line.cue === 'flowers' || line.cue === 'beauty' || line.cue === 'finale' ? 1 : 0
  slot.planeUniforms.uVisible.value = 1

  const img = tCx.getImageData(0, 0, TEX_W, TEX_H).data
  const Rn = rng(seedBase)
  const pts = []
  const step = 3
  for (let y = 0; y < TEX_H; y += step) {
    for (let x = 0; x < TEX_W; x += step) {
      if (img[(y * TEX_W + x) * 4 + 3] > 140) {
        pts.push([x + (Rn() - 0.5) * 1.1, y + (Rn() - 0.5) * 1.1])
      }
    }
  }
  while (pts.length > MAX_PTS) {
    pts.splice(Math.floor(Rn() * pts.length), 1)
  }

  const A = (n) => slot.geo.attributes[n].array
  const P = A('position')
  const Tgt = A('aTarget')
  const Dep = A('aDepart')
  const S = A('aS')
  const Tm = A('aTime')

  let v = 0
  for (const [px, py] of pts) {
    const row = isTwoRow ? (py < TEX_H * 0.52 ? rowMeta[0] : rowMeta[1]) : rowMeta[0]
    let span = row.spans[0]
    let bestD = 1e9
    for (const sp of row.spans) {
      const d = px < sp.x0 ? sp.x0 - px : px > sp.x1 ? px - sp.x1 : 0
      if (d < bestD) { bestD = d; span = sp }
    }
    const frac = span.x1 > span.x0 ? Math.min(1, Math.max(0, (px - span.x0) / (span.x1 - span.x0))) : 0
    const arriveT = span.t + frac * span.dur + (Rn() - 0.5) * 0.08
    const startT = arriveT - PRE_LEAD

    const normX = Math.min(1, Math.max(0, (px - globalLeft) / Math.max(1, maxRowW)))
    const departT = line.end + normX * 0.32 + Rn() * 0.22

    const tx = (px / TEX_W - 0.5) * planeW
    const ty = (0.5 - py / TEX_H) * planeH + yOffset
    const tz = 0.02 + (Rn() - 0.5) * 0.03

    const sx = tx * 1.04 + (Rn() - 0.5) * 1.5
    const sy = ty - 0.72 - Math.pow(Rn(), 1.3) * 0.85
    const sz = (Rn() - 0.5) * 0.85

    const dx = tx + (Rn() - 0.5) * 1.4 + (normX - 0.5) * 0.5
    const dy = ty + 0.85 + Rn() * 1.05
    const dz = tz + (Rn() - 0.5) * 0.9

    const r1 = Rn(), r2 = Rn(), r3 = Rn()
    const accent = line.cue === 'flowers' || line.cue === 'beauty' || line.cue === 'finale' ? 1.0 : 0.0

    for (let k = 0; k < GHOSTS; k++, v++) {
      P.set([sx, sy, sz], v * 3)
      Tgt.set([tx, ty, tz], v * 3)
      Dep.set([dx, dy, dz], v * 3)
      S.set([r1, r2, r3, accent], v * 4)
      Tm.set([startT, departT, k], v * 3)
    }
  }

  for (const n of ['position', 'aTarget', 'aDepart', 'aS', 'aTime']) {
    slot.geo.attributes[n].needsUpdate = true
  }
  slot.geo.setDrawRange(0, v)
}

/** Floating rose-pink & warm-gold firefly hearts framing the sky during romantic choruses */
function createHeartsSystem() {
  const N = HEART_COUNT * HEART_PTS * HEART_GHOSTS
  const geo = new THREE.BufferGeometry()
  const pos = new Float32Array(N * 3)
  const off = new Float32Array(N * 3)
  const seeds = new Float32Array(N * 4)
  const meta = new Float32Array(N * 3)

  const Rn = rng(2026)
  const layout = [
    [-2.7, 0.1, 0.3, 0.28, 0.0],
    [2.8, 0.25, 0.4, 0.3, 0.12],
    [-2.3, -0.75, -0.2, 0.22, 0.25],
    [2.4, -0.65, 0.2, 0.24, 0.37],
    [-1.7, 0.85, 0.6, 0.21, 0.5],
    [1.8, 0.9, 0.7, 0.23, 0.62],
    [-3.1, -0.3, 0.8, 0.25, 0.73],
    [3.1, -0.2, 0.9, 0.25, 0.84],
    [-0.9, 1.05, 1.0, 0.18, 0.91],
    [1.0, 1.1, 1.1, 0.19, 0.44],
  ]

  let v = 0
  for (let h = 0; h < HEART_COUNT; h++) {
    const [cx, cy, cz, sz, phase] = layout[h]
    for (let i = 0; i < HEART_PTS; i++) {
      const a = (i / HEART_PTS) * Math.PI * 2
      const hx = 16 * Math.sin(a) ** 3
      const hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)
      const ox = (hx / 17) * sz
      const oy = (hy / 17) * sz
      const r1 = Rn(), r2 = Rn(), r3 = Rn()
      for (let k = 0; k < HEART_GHOSTS; k++, v++) {
        pos.set([cx, cy, cz], v * 3)
        off.set([ox, oy, (r3 - 0.5) * 0.04], v * 3)
        seeds.set([r1, r2, r3, h % 2 === 0 ? 1.0 : 0.65], v * 4)
        meta.set([phase, sz, k], v * 3)
      }
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aOff', new THREE.BufferAttribute(off, 3))
  geo.setAttribute('aS', new THREE.BufferAttribute(seeds, 4))
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 3))

  const uniforms = {
    uT: { value: 0 },
    uIntensity: { value: 0 },
    uNight: tod.uNight,
    uPx: { value: Math.min(window.devicePixelRatio, 2) },
  }

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uT, uIntensity, uNight, uPx;
      attribute vec3 aOff, aMeta;
      attribute vec4 aS;
      varying float vA, vPink;
      void main() {
        float k = aMeta.z;
        float cycle = 7.5;
        float t = uT - k * 0.04;
        float u = fract(t / cycle + aMeta.x);
        float g = smoothstep(0.0, 0.22, u);
        float fade = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.74, 1.0, u));
        float pulse = 1.0 + 0.07 * sin(t * 3.4 + aMeta.x * 12.0);
        vec3 startP = position + vec3((aS.x - 0.5) * 1.4, -1.6 - aS.y * 0.8, (aS.z - 0.5) * 0.8);
        vec3 floatP = position + aOff * pulse + vec3(sin(t * 0.9 + aMeta.x * 20.0) * 0.18, u * 1.25 - 0.35, 0.0);
        float curlA = aS.z * 6.2832 + g * 3.5;
        vec3 curl = vec3(cos(curlA), sin(curlA), 0.0) * sin(g * 3.1416) * 0.22;
        vec3 p = mix(startP, floatP, g) + curl;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float blink = 0.72 + 0.28 * sin(uT * 4.2 + aS.x * 40.0);
        float trail = k < 0.5 ? 1.0 : pow(1.0 - k / ${HEART_GHOSTS}.0, 1.8) * 0.55;
        vA = uIntensity * fade * blink * trail * smoothstep(0.4, 1.8, -mv.z);
        vPink = aS.w;
        gl_PointSize = min((k < 0.5 ? 2.8 : 1.9) * uPx * 6.0 / max(-mv.z, 0.5), 10.0 * uPx);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNight;
      varying float vA, vPink;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.45 || vA < 0.02) discard;
        float core = smoothstep(0.45, 0.0, d);
        core *= core;
        vec3 col = mix(vec3(1.0, 0.84, 0.52), vec3(1.0, 0.48, 0.68), vPink);
        float energy = mix(3.2, 8.6, uNight);
        gl_FragColor = vec4(col * core * vA * energy, 1.0);
      }
    `,
  })

  const pts = new THREE.Points(geo, mat)
  pts.frustumCulled = false
  pts.renderOrder = 22
  return { pts, uniforms }
}

/**
 * Dual-mode interactive 3D lyrics (live-switchable between 'stars' Destellos and 'calligraphy' Caligrafía)
 * + floating rose-gold hearts, synced word-by-word to "Jardín" by Jorge Cuéllar.
 */
export default function FireflyLyrics() {
  const { camera, size } = useThree()
  const anchorRef = useRef()
  const lettersRef = useRef()
  const fontsReady = useRef(false)
  const state = useRef({
    nextSlot: 0,
    lastSeek: -1,
    initPos: false,
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
  })

  const slots = useMemo(() => [createLyricSlot(), createLyricSlot()], [])
  const hearts = useMemo(() => createHeartsSystem(), [])
  const tmp = useMemo(
    () => ({
      fwd: new THREE.Vector3(),
      camUp: new THREE.Vector3(),
      worldUp: new THREE.Vector3(0, 1, 0),
      targetPos: new THREE.Vector3(),
      targetQuat: new THREE.Quaternion(),
      lookMat: new THREE.Matrix4(),
    }),
    []
  )

  useEffect(() => {
    let dead = false
    Promise.all([document.fonts.load('186px "Great Vibes"'), document.fonts.ready])
      .then(() => {
        if (!dead) {
          fontsReady.current = true
          slots[0].lineId = -1
          slots[1].lineId = -1
        }
      })
      .catch(() => {
        if (!dead) fontsReady.current = true
      })
    return () => {
      dead = true
    }
  }, [slots])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = songLive.t
    const st = state.current
    const { lyricStyle, lyricParticles } = useValley.getState()
    const modeVal = lyricStyle === 'calligraphy' ? 1 : 0
    const layoutScale = lyricScale(size.width, size.height, camera.fov)
    const phone = mobileVisuals(size.width, size.height, undefined, undefined, {
      classicParticles: lyricParticles === 'classic',
    })
    lettersRef.current?.scale.setScalar(layoutScale)

    camera.getWorldDirection(tmp.fwd)
    tmp.camUp.set(0, 1, 0).applyQuaternion(camera.quaternion)
    tmp.targetPos.copy(camera.position).addScaledVector(tmp.fwd, 5.5).addScaledVector(tmp.camUp, 0.94)

    tmp.lookMat.lookAt(camera.position, tmp.targetPos, tmp.worldUp)
    tmp.targetQuat.setFromRotationMatrix(tmp.lookMat)

    if (!st.initPos) {
      st.pos.copy(tmp.targetPos)
      st.quat.copy(tmp.targetQuat)
      st.initPos = true
    } else {
      const kPos = 1 - Math.exp(-24 * dt)
      const kQuat = 1 - Math.exp(-16 * dt)
      st.pos.lerp(tmp.targetPos, kPos)
      st.quat.slerp(tmp.targetQuat, kQuat)
    }

    if (anchorRef.current) {
      anchorRef.current.position.copy(st.pos)
      anchorRef.current.quaternion.copy(st.quat)
    }

    for (const s of slots) {
      s.planeUniforms.uT.value = t
      s.planeUniforms.uMode.value = modeVal
      s.planeUniforms.uGlow.value = phone.lyricGlow
      s.sparkUniforms.uT.value = t
      s.sparkUniforms.uMode.value = modeVal
      s.sparkUniforms.uLayoutScale.value = layoutScale * phone.lyricHeightScale
      s.sparkUniforms.uSparkGlow.value = phone.lyricSparkGlow
      s.sparkUniforms.uCalSpark.value = phone.calligraphySparks
    }
    hearts.uniforms.uT.value = t
    hearts.uniforms.uIntensity.value = heartsIntensityAt(t)

    if (!fontsReady.current) return

    if (st.lastSeek !== songLive.seekVersion) {
      st.lastSeek = songLive.seekVersion
      for (const s of slots) {
        s.geo.setDrawRange(0, 0)
        s.planeUniforms.uVisible.value = 0
        s.lineId = -1
      }
    }

    const desired = []
    for (let i = 0; i < LYRICS.length; i++) {
      const ln = LYRICS[i]
      if (t >= ln.start - PRE_LEAD && t <= ln.end + DEPART_DUR) {
        desired.push(ln)
      }
    }
    const toLoad = desired.slice(-2)
    for (const ln of toLoad) {
      if (slots[0].lineId === ln.id || slots[1].lineId === ln.id) continue
      let pick = st.nextSlot
      if (toLoad.some((d) => d.id === slots[pick].lineId) && !toLoad.some((d) => d.id === slots[1 - pick].lineId)) {
        pick = 1 - pick
      }
      fillSlot(slots[pick], ln, 4000 + ln.id * 137)
      slots[pick].lineId = ln.id
      st.nextSlot = 1 - pick
    }
  })

  return (
    <group ref={anchorRef}>
      <group ref={lettersRef}>
        <primitive object={slots[0].planeMesh} />
        <primitive object={slots[0].sparkPts} />
        <primitive object={slots[1].planeMesh} />
        <primitive object={slots[1].sparkPts} />
      </group>
      <primitive object={hearts.pts} />
    </group>
  )
}
