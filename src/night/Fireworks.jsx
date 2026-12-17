import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from '../world/terrain'
import { tod } from './tod'
import { songLive } from '../jardin/music'
import { mobileVisuals } from '../jardin/mobile-visuals'

const TRAIL = 18         // dense continuous glowing comet streak behind every firework ray!
const ROCKET_STEPS = 22  // bright continuous rising rocket comet from horizon to apex
const LAUNCH_DUR = 0.88  // seconds the comet shoots up before bursting on the beat
const BURST_DUR = 3.5    // seconds the weeping rays glow, curve downward & twinkle out

// Vibrant romantic night palettes (punch richly through NightGrade + Bloom)
const PALETTES = {
  goldWillow: { a: [1.0, 0.88, 0.40], b: [1.0, 0.62, 0.22] },
  roseGold:   { a: [1.0, 0.42, 0.68], b: [1.0, 0.90, 0.48] },
  peachDream: { a: [1.0, 0.64, 0.44], b: [1.0, 0.94, 0.72] },
  starlight:  { a: [0.92, 0.95, 1.0], b: [1.0, 0.86, 0.48] },
  lavender:   { a: [0.76, 0.54, 1.0], b: [1.0, 0.58, 0.82] },
}

// Choreographed firework shells synced to the exact musical drops of "Jardín":
// [burstTime, x (right), y (up), z (ahead, negative = in front), radius, paletteKey, shape]
const SHOW = [
  // === WAVE 1: THE BIG 1:30 EXPLOSION ("Tú, la dueña de las flores" & "Yo, el dueño del jardín") ===
  [89.62, -6.2, 4.4, -18, 2.7, 'goldWillow', 'willow'],  // Exact beat of "Tú, la dueña de las flores"!
  [89.82,  6.5, 4.9, -19, 2.9, 'roseGold',   'peony'],   // Twin right rose-gold bloom!
  [91.45, -3.4, 5.8, -20, 2.5, 'peachDream', 'willow'],  // "...de las flores"
  [93.10,  5.6, 5.2, -18, 2.5, 'roseGold',   'heart'],   // Exact beat of "Yo, el dueño del jardín" -> Heart!
  [93.32, -7.2, 4.6, -19, 2.8, 'lavender',   'willow'],  // Left framing lavender willow
  [95.10, -5.0, 5.8, -19, 2.8, 'goldWillow', 'peony'],   // "...del jardín"
  [95.35,  7.4, 4.8, -20, 2.7, 'peachDream', 'willow'],  // Right weeping willow
  [97.45,  2.8, 6.4, -20, 2.4, 'starlight',  'peony'],   // "Si tú fueras una estrella"

  // === WAVE 2: GRAND CHORUS 3 (1:56.6 "Tú, la dueña de las flores" & "Yo, el dueño del jardín") ===
  [116.64, -6.4, 4.5, -18, 2.8, 'roseGold',   'peony'],  // Chorus 3 drop!
  [116.84,  6.6, 4.9, -19, 2.9, 'goldWillow', 'willow'], // Twin golden willow!
  [118.60, -3.6, 5.8, -20, 2.6, 'peachDream', 'willow'],
  [120.18,  5.8, 5.3, -18, 2.5, 'roseGold',   'heart'],  // "Yo, el dueño del jardín" -> Heart!
  [120.42, -6.6, 5.0, -19, 2.4, 'goldWillow', 'heart'],  // Twin golden heart!
  [122.45,  7.2, 5.0, -20, 2.7, 'lavender',   'willow'],

  // === WAVE 3: ROMANTIC FINALE ("para ti, Valeria") ===
  [142.35, -6.2, 5.4, -19, 2.8, 'goldWillow', 'willow'],
  [142.55,  6.4, 5.6, -19, 2.6, 'roseGold',   'heart'],
]

// Number of continuous glowing rays per shell (each ray has 18 dense overlapping comet points!)
const RAYS_BY_Q = { low: 54, medium: 76, high: 96 }

/**
 * Lush continuous-trail starlight & firefly fireworks synchronized to the musical drops of "Jardín".
 * Each shell shoots a bright golden comet from the horizon and bursts into curving, weeping golden/rose rays
 * or a shimmering heart right in the starry sky framing the lyrics.
 */
export default function Fireworks({ quality = 'high' }) {
  const { camera, size } = useThree()
  const groupRef = useRef()
  const raysPerShell = RAYS_BY_Q[quality] || RAYS_BY_Q.high

  const { points, flashPoints, uniforms } = useMemo(() => {
    const R = rng(90130)
    const vertsPerShell = raysPerShell * TRAIL + ROCKET_STEPS
    const totalVerts = SHOW.length * vertsPerShell

    const aOrigin = new Float32Array(totalVerts * 3)
    const aVel    = new Float32Array(totalVerts * 3)
    const aCol    = new Float32Array(totalVerts * 3)
    const aTiming = new Float32Array(totalVerts * 4) // [burstT, trailIdx, isRocket, drag]
    const aSeed   = new Float32Array(totalVerts * 4) // [r1, r2, r3, isStar]

    const fPos  = new Float32Array(SHOW.length * 3)
    const fCol  = new Float32Array(SHOW.length * 3)
    const fMeta = new Float32Array(SHOW.length * 2)

    let v = 0
    SHOW.forEach(([burstT, bx, by, bz, radius, palKey, shape], sIdx) => {
      const pal = PALETTES[palKey] || PALETTES.goldWillow

      fPos.set([bx, by, bz], sIdx * 3)
      fCol.set(pal.a, sIdx * 3)
      fMeta.set([burstT, radius], sIdx * 2)

      // 1) Continuous rising comet from horizon up to burst apex
      const launchDx = (R() - 0.5) * 2.2
      const launchDy = -(by + 1.8)
      for (let k = 0; k < ROCKET_STEPS; k++, v++) {
        aOrigin.set([bx, by, bz], v * 3)
        aVel.set([launchDx, launchDy, 0], v * 3)
        aCol.set([1.0, 0.92, 0.62], v * 3)
        aTiming.set([burstT, k, 1.0, 1.0], v * 4)
        aSeed.set([R(), R(), R(), k === 0 ? 1.0 : 0.0], v * 4)
      }

      // 2) Burst rays (evenly distributed on sphere / heart so every shell looks full & sculptural!)
      const goldenAngle = Math.PI * (3 - Math.sqrt(5))
      const heartTilt = (R() - 0.5) * 0.22
      const cosT = Math.cos(heartTilt), sinT = Math.sin(heartTilt)

      for (let i = 0; i < raysPerShell; i++) {
        let vx, vy, vz
        let col = pal.a
        let drag = 1.35 + R() * 0.25

        if (shape === 'heart') {
          const a = (i / raysPerShell) * Math.PI * 2
          const hx = 16 * Math.sin(a) ** 3
          const hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)
          const isInner = i % 4 === 0
          const spd = radius * (isInner ? 0.95 : 1.55) * (0.96 + R() * 0.08)
          const rawX = (hx / 17) * spd
          const rawY = (hy / 17) * spd
          vx = rawX * cosT
          vy = rawY
          vz = rawX * sinT + (R() - 0.5) * 0.5
          col = isInner ? pal.b : pal.a
          drag = 1.55 + R() * 0.15
        } else if (shape === 'peony') {
          // Fibonacci sphere distribution -> perfectly round, balanced peony bloom!
          const isInner = i < raysPerShell * 0.38
          const idx = isInner ? i : i - Math.floor(raysPerShell * 0.38)
          const count = isInner ? Math.floor(raysPerShell * 0.38) : raysPerShell - Math.floor(raysPerShell * 0.38)
          const y = 1 - ((idx + 0.5) / count) * 2
          const r = Math.sqrt(Math.max(0, 1 - y * y))
          const theta = goldenAngle * idx + (R() - 0.5) * 0.25
          const spd = radius * (isInner ? 0.85 + R() * 0.18 : 1.55 + R() * 0.24)
          vx = Math.cos(theta) * r * spd
          vy = y * spd
          vz = Math.sin(theta) * r * spd
          col = isInner ? pal.b : pal.a
          drag = isInner ? 1.65 : 1.35 + R() * 0.2
        } else {
          // Lush weeping Golden Willow chrysanthemum (Fibonacci sphere with organic variation)
          const y = 1 - ((i + 0.5) / raysPerShell) * 2
          const r = Math.sqrt(Math.max(0, 1 - y * y))
          const theta = goldenAngle * i + (R() - 0.5) * 0.35
          const spd = radius * (1.15 + R() * 0.55)
          vx = Math.cos(theta) * r * spd
          vy = y * spd
          vz = Math.sin(theta) * r * spd
          col = R() < 0.65 ? pal.a : pal.b
          drag = 1.2 + R() * 0.25
        }

        const r1 = R(), r2 = R(), r3 = R()
        const isStar = r2 > 0.65 ? 1.0 : 0.0
        for (let k = 0; k < TRAIL; k++, v++) {
          aOrigin.set([bx, by, bz], v * 3)
          aVel.set([vx, vy, vz], v * 3)
          aCol.set(col, v * 3)
          aTiming.set([burstT, k, 0.0, drag], v * 4)
          aSeed.set([r1, r2, r3, isStar], v * 4)
        }
      }
    })

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(aOrigin, 3))
    geo.setAttribute('aVel', new THREE.BufferAttribute(aVel, 3))
    geo.setAttribute('aCol', new THREE.BufferAttribute(aCol, 3))
    geo.setAttribute('aTiming', new THREE.BufferAttribute(aTiming, 4))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4))

    const sharedUniforms = {
      uT: { value: 0 },
      uNight: tod.uNight,
      uPx: { value: Math.min(window.devicePixelRatio, 2) },
      uLayoutScale: { value: 1 },
    }

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      uniforms: sharedUniforms,
      vertexShader: /* glsl */ `
        uniform float uT, uNight, uPx, uLayoutScale;
        attribute vec3 aVel, aCol;
        attribute vec4 aTiming, aSeed;
        varying vec3 vCol;
        varying float vA, vStar, vTwinkle;

        void main() {
          float burstT = aTiming.x;
          float k = aTiming.y;
          float isRocket = aTiming.z;
          float drag = aTiming.w;

          vec3 pos = position;
          float alpha = 0.0;
          float sz = 1.0;
          vStar = 0.0;
          vTwinkle = 0.5;
          vCol = aCol;

          if (isRocket > 0.5) {
            float dt = uT - (burstT - ${LAUNCH_DUR.toFixed(2)}) - k * 0.012;
            float u = dt / ${LAUNCH_DUR.toFixed(2)};
            if (u >= 0.0 && u <= 1.02) {
              float easeU = 1.0 - pow(1.0 - clamp(u, 0.0, 1.0), 2.1);
              float wobble = sin(u * 12.0 + aSeed.x * 20.0) * 0.1 * (1.0 - easeU);
              pos = position + aVel * (1.0 - easeU) + vec3(wobble, 0.0, 0.0);
              float tail = pow(1.0 - k / ${ROCKET_STEPS}.0, 1.5);
              alpha = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.94, 1.02, u)) * tail;
              sz = k < 0.5 ? 5.6 : 3.4 * tail;
              vStar = k < 0.5 ? 1.0 : 0.0;
              vTwinkle = 0.9;
            }
          } else {
            // Dense 18-step curved comet tail (0.016s spacing -> silky continuous glowing rays!)
            float dt = uT - burstT - k * 0.016;
            float lifeDur = ${BURST_DUR.toFixed(2)} * (0.82 + aSeed.x * 0.28);
            if (dt >= 0.0 && dt <= lifeDur) {
              float u = dt / lifeDur;
              float disp = (1.0 - exp(-drag * dt)) / drag;
              float grav = 0.78 + aSeed.z * 0.22;
              pos = position + aVel * disp + vec3(0.0, -0.5 * grav * dt * dt, 0.0);

              float trailT = k / ${TRAIL}.0;
              float trailFade = k < 0.5 ? 1.0 : pow(1.0 - trailT, 1.45) * 0.78;
              float fadeIn = smoothstep(0.0, 0.035, u);
              float fadeOut = 1.0 - smoothstep(0.42, 1.0, u);
              float tw = 0.5 + 0.5 * sin(uT * (9.0 + aSeed.y * 12.0) + aSeed.x * 80.0);
              float crackle = mix(1.0, 0.35 + 0.95 * pow(tw, 2.0), smoothstep(0.4, 0.9, u));

              alpha = fadeIn * fadeOut * trailFade * crackle;
              // White-hot golden core at head & burst, warming into rich gold/rose trails
              vCol = mix(vec3(1.0, 0.97, 0.88), aCol, smoothstep(0.0, 0.18, u) * (0.55 + 0.45 * trailT));
              vStar = (k < 0.5 && aSeed.w > 0.5) ? 1.0 : 0.0;
              vTwinkle = tw;
              sz = k < 0.5 ? (vStar > 0.5 ? 6.8 : 4.8) * (1.15 - 0.3 * u) : 3.2 * (1.0 - 0.45 * trailT);
            }
          }

          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          vA = alpha * smoothstep(0.15, 0.65, uNight) * smoothstep(2.0, 6.0, -mv.z);
          gl_PointSize = min(sz * uPx * 22.0 / max(-mv.z, 1.0), 22.0 * uPx) * uLayoutScale;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        varying float vA, vStar, vTwinkle;
        void main() {
          if (vA < 0.008) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float shape;
          if (vStar > 0.5) {
            float core = pow(smoothstep(0.32, 0.0, d), 2.0);
            float rayH = exp(-abs(uv.y) * 24.0) * smoothstep(0.5, 0.0, abs(uv.x));
            float rayV = exp(-abs(uv.x) * 24.0) * smoothstep(0.5, 0.0, abs(uv.y));
            shape = core + (rayH + rayV) * (0.4 + 0.45 * vTwinkle);
          } else {
            float core = smoothstep(0.48, 0.0, d);
            shape = core * core;
          }
          gl_FragColor = vec4(vCol * shape * vA * 10.5, 1.0);
        }
      `,
    })

    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    pts.renderOrder = 16

    // Soft atmospheric bloom flash at each burst center
    const fGeo = new THREE.BufferGeometry()
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3))
    fGeo.setAttribute('aCol', new THREE.BufferAttribute(fCol, 3))
    fGeo.setAttribute('aMeta', new THREE.BufferAttribute(fMeta, 2))

    const fMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      uniforms: sharedUniforms,
      vertexShader: /* glsl */ `
        uniform float uT, uNight, uPx, uLayoutScale;
        attribute vec3 aCol;
        attribute vec2 aMeta;
        varying vec3 vCol;
        varying float vA;
        void main() {
          float dt = uT - aMeta.x;
          float flash = (dt >= 0.0 && dt < 0.55) ? sin((dt / 0.55) * 3.1416) * (1.0 - dt / 0.55) : 0.0;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vCol = mix(vec3(1.0, 0.96, 0.85), aCol, 0.45);
          vA = flash * smoothstep(0.15, 0.65, uNight);
          gl_PointSize = min(aMeta.y * 26.0 * uPx * 22.0 / max(-mv.z, 1.0), 260.0 * uPx) * uLayoutScale;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        varying float vA;
        void main() {
          if (vA < 0.005) discard;
          float d = length(gl_PointCoord - 0.5);
          float g = smoothstep(0.5, 0.0, d);
          g = g * g * g;
          gl_FragColor = vec4(vCol * g * vA * 4.2, 1.0);
        }
      `,
    })

    const fPts = new THREE.Points(fGeo, fMat)
    fPts.frustumCulled = false
    fPts.renderOrder = 15

    return { points: pts, flashPoints: fPts, uniforms: sharedUniforms }
  }, [raysPerShell])

  const tmp = useMemo(
    () => ({
      fwd: new THREE.Vector3(),
      initialized: false,
      yaw: 0,
      pos: new THREE.Vector3(),
    }),
    []
  )

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    uniforms.uT.value = songLive.t
    const { fireworkScale, fireworkLift } = mobileVisuals(size.width, size.height)
    uniforms.uLayoutScale.value = fireworkScale

    // Track camera horizontal heading directly from quaternion (never stale matrixWorld)
    tmp.fwd.set(0, 0, -1).applyQuaternion(camera.quaternion)
    const targetYaw = Math.atan2(-tmp.fwd.x, -tmp.fwd.z)

    if (!tmp.initialized) {
      tmp.pos.copy(camera.position)
      tmp.yaw = targetYaw
      tmp.initialized = true
    } else {
      const kPos = 1 - Math.exp(-20 * dt)
      tmp.pos.lerp(camera.position, kPos)
      let diff = targetYaw - tmp.yaw
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      tmp.yaw += diff * (1 - Math.exp(-12 * dt))
    }

    if (groupRef.current) {
      groupRef.current.scale.set(fireworkScale, fireworkScale, 1)
      groupRef.current.position.copy(tmp.pos)
      groupRef.current.position.y += fireworkLift
      groupRef.current.rotation.set(0, tmp.yaw, 0)
    }
  })

  return (
    <group ref={groupRef}>
      <primitive object={flashPoints} />
      <primitive object={points} />
    </group>
  )
}
