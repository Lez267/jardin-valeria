// Choreographed camera, hero flower bouquets, and day->sunset->night progression
// synced to "Jardín" by Jorge Cuéllar (148s).
import * as THREE from 'three'
import { PATH, heightAt } from '../world/terrain'
import { SUN, FOG } from '../world/Landscape'
import { tod, sm, MOON } from '../night/tod'
import { SONG_DUR } from './lyrics'

// Keep the golden-hour sun warmly off to the left so it backlights the flowers without blinding the sky lyrics
const SUN_DAY = new THREE.Vector3(-0.76, 0.16, -0.63).normalize()
const SUN_SET = new THREE.Vector3(-0.72, -0.04, -0.69).normalize()
const FOG_DAY = new THREE.Color('#e9c59a')
const FOG_DUSK = new THREE.Color('#e0957f')
const FOG_NIGHT = new THREE.Color('#7a7f96')

const ease = (x) => x * x * (3 - 2 * x)
const bell = (t0, t1, ramp, t) => ease(sm(t0, t0 + ramp, t) * (1 - sm(t1 - ramp, t1, t)))

/** Time-of-day curve tailored to the emotional arc of "Jardín" (+1.75s calibrated):
 *  0:00-0:26 Golden hour ("Yo tuve un sueño")
 *  0:26-0:57 Sunset ("Tú, la dueña de las flores" #1 -> "estrella")
 *  0:55-1:10 Starry night falls ("En mi universo" at 1:00.6)
 *  1:10-2:26 Enchanted moonlit night with glowing flowers, fireflies & hearts */
export function songTodAt(t) {
  const dusk = sm(25.75, 39.75, t) * (1 - sm(55.75, 67.75, t))
  const night = sm(53.75, 68.75, t)
  const bloom = Math.max(0, t - 57.75)
  return { dusk, night, bloom }
}

const _moonDir = new THREE.Vector3()
/** Updates sky sun, rising moon, fog, and tod uniforms for song time t */
export function applySongTime(t, scene, fwdHint) {
  const { dusk, night, bloom } = songTodAt(t)
  tod.uDusk.value = dusk
  tod.uNight.value = night
  tod.uBloomT.value = bloom

  // Position moon up-right ahead of the current path direction so it stays framed in the night sky
  if (fwdHint && fwdHint.lengthSq() > 0.01) {
    const yaw = 0.22
    const fx = fwdHint.x * Math.cos(yaw) - fwdHint.z * Math.sin(yaw)
    const fz = fwdHint.x * Math.sin(yaw) + fwdHint.z * Math.cos(yaw)
    const el = 0.08 + 0.34 * sm(57.75, 132, t)
    _moonDir.set(fx * Math.cos(el), Math.sin(el), fz * Math.cos(el)).normalize()
    MOON.lerp(_moonDir, 0.04).normalize()
  }

  SUN.copy(SUN_DAY).lerp(SUN_SET, sm(21.75, 57.75, t)).lerp(MOON, night).normalize()
  FOG.color.copy(FOG_DAY).lerp(FOG_DUSK, dusk).lerp(FOG_NIGHT, night)
  if (scene?.fog) scene.fog.color.copy(FOG.color)
}

// ---------- Base walk along the garden path ----------
const P0 = 0.05
const P1 = 0.91
const STOP = 142.5
const _a = new THREE.Vector3()
const _b = new THREE.Vector3()

export function songWalkPose(t, pos, look, fwd = new THREE.Vector3()) {
  const u = Math.min(Math.max(t, 0) / STOP, 1)
  // Gentle continuous pace with a dreamy slow-down near the finale
  const easedU = u < 0.88 ? u * 1.03 : 0.9064 + (1 - 0.9064) * (1 - Math.pow(1 - (u - 0.88) / 0.12, 2))
  const p = P0 + (P1 - P0) * Math.min(easedU, 1)
  const a = PATH.getPointAt(p, _a)
  const dir = PATH.getPointAt(Math.min(p + 0.03, 1), _b).sub(a).setY(0).normalize()
  const yaw = Math.sin(t * 0.08) * 0.12
  fwd.set(dir.x * Math.cos(yaw) - dir.z * Math.sin(yaw), 0, dir.x * Math.sin(yaw) + dir.z * Math.cos(yaw))
  const eye = heightAt(a.x, a.z) + 0.88 + Math.sin(t * 0.7) * 0.024
  pos.set(a.x, eye, a.z)
  look.set(a.x + fwd.x * 6, eye - 0.22, a.z + fwd.z * 6)
  return fwd
}

// ---------- Choreographed flower close-up arcs (calibrated +1.75s) ----------
// Whenever Jorge Cuéllar sings "Tú, la dueña de las flores" or "La más bella",
// the camera glides closer and orbits a dedicated hero bouquet of flowers!
export const SONG_ARCS = [
  // Instrumental breather after "Tal que así" #1 -> gentle preview orbit
  { t0: 26.75, t1: 32.55, at: 29.65, dist: 2.8, amp: -0.55, dip: -0.05, lookY: 0.48, ramp: 1.8 },
  // Chorus 1: "Tú, la dueña de las flores" (golden sunset close-up!)
  { t0: 32.55, t1: 37.35, at: 34.95, dist: 2.35, amp: 0.78, dip: -0.22, lookY: 0.42, ramp: 1.35 },
  // Verse 2: "La más bella" (twilight glowing flower close-up!)
  { t0: 70.95, t1: 74.95, at: 72.95, dist: 2.15, amp: -0.62, dip: -0.24, lookY: 0.4, ramp: 1.15 },
  // Chorus 2: "Tú, la dueña de las flores" (moonlit glowing flowers!)
  { t0: 88.75, t1: 93.65, at: 91.15, dist: 2.35, amp: 0.82, dip: -0.22, lookY: 0.44, ramp: 1.35 },
  // Chorus 3: "Tú, la dueña de las flores" (final luminous flower close-up!)
  { t0: 115.75, t1: 120.65, at: 118.25, dist: 2.3, amp: -0.82, dip: -0.22, lookY: 0.44, ramp: 1.35 },
]

function computeBouquet(arc) {
  const p = new THREE.Vector3(), l = new THREE.Vector3()
  const f = songWalkPose(arc.at, p, l)
  const C = p.clone().addScaledVector(f, arc.dist)
  C.y = heightAt(C.x, C.z)
  const r0 = p.clone().sub(C).setY(0)
  return { C, r0 }
}

/** Precomputed 3D world centres of every hero flower bouquet along the song */
export const SONG_BOUQUETS = SONG_ARCS.map((arc) => {
  const { C, r0 } = computeBouquet(arc)
  arc.C = C
  arc.r0 = r0
  return C
})

// Panoramic reveals ("Yo, el dueño del jardín")
const GARDEN_REVEALS = [
  [36.95, 41.25],
  [93.15, 97.35],
  [120.15, 124.55],
]

// Starry sky gazes & gentle flight ("Si tú fueras una estrella / Yo volaría hacia ti")
const STAR_FLIGHTS = [
  { star0: 40.95, fly0: 44.55, end: 49.35 },
  { star0: 97.15, fly0: 100.65, end: 105.35 },
  { star0: 124.35, fly0: 127.75, end: 132.55 },
]

const _c = new THREE.Vector3()
const _hl = new THREE.Vector3()

/** Pure choreographed camera pose at song time t (seconds) */
export function songCamPose(t, pos, look, fwd = new THREE.Vector3()) {
  songWalkPose(t, pos, look, fwd)
  const basePos = _a.copy(pos)

  // 1) Flower close-up orbits ("Tú, la dueña de las flores", "La más bella")
  for (const arc of SONG_ARCS) {
    const w = bell(arc.t0, arc.t1, arc.ramp, t)
    if (w <= 0.0001) continue
    const ang = arc.amp * ((2 * (t - arc.t0)) / (arc.t1 - arc.t0) - 1)
    const c = Math.cos(ang), s = Math.sin(ang), r = arc.r0
    const ox = arc.C.x + r.x * c - r.z * s
    const oz = arc.C.z + r.x * s + r.z * c
    pos.set(
      pos.x + (ox - pos.x) * w,
      pos.y + arc.dip * w,
      pos.z + (oz - pos.z) * w
    )
    look.lerp(_c.set(arc.C.x, arc.C.y + arc.lookY, arc.C.z), w)
  }

  // 2) Panoramic garden lift ("Yo, el dueño del jardín")
  for (const [t0, t1] of GARDEN_REVEALS) {
    const w = bell(t0, t1, 1.4, t)
    if (w <= 0.0001) continue
    pos.y += 0.85 * w
    look.y += 0.15 * w
  }

  // 3) Star gaze + gentle soaring ("Si tú fueras una estrella / Yo volaría hacia ti")
  for (const sf of STAR_FLIGHTS) {
    const wStar = bell(sf.star0, sf.end, 1.5, t)
    const wFly = bell(sf.fly0, sf.end, 1.4, t)
    if (wStar > 0.0001) {
      look.y += 1.45 * wStar
    }
    if (wFly > 0.0001) {
      pos.y += 1.75 * wFly
      look.y += 0.85 * wFly
    }
  }

  // 4) Opening smooth glide down from above the valley into the flowers (0 .. 10.2s)
  const introE = ease(sm(0, 10.2, t))
  if (introE < 1) {
    const k = 1 - introE
    const th = 0.72 * k * k
    const bx = -fwd.x * 18 * k, bz = -fwd.z * 18 * k
    const c = Math.cos(th), s = Math.sin(th)
    pos.set(
      basePos.x + bx * c - bz * s,
      basePos.y + 8.5 * k * k + 3.0 * k,
      basePos.z + bx * s + bz * c
    )
    _hl.set(basePos.x + fwd.x * 55, basePos.y - 2.6, basePos.z + fwd.z * 55)
    look.lerpVectors(_hl, look, ease(introE))
  }

  // 5) Finale sky lift as fireflies & hearts rise ("para ti", 139 .. 145.9s)
  const fin = ease(sm(139.0, 144.2, t))
  if (fin > 0) {
    pos.y += 0.35 * fin
    look.y += 1.25 * fin
  }

  // Recompute flat forward direction from final pos -> look
  fwd.set(look.x - pos.x, 0, look.z - pos.z)
  if (fwd.lengthSq() > 1e-6) fwd.normalize()

  return fwd
}

/** Current heart-shower intensity (0..1) for glowing floating hearts during romantic peaks */
export function heartsIntensityAt(t) {
  let w = 0
  // Chorus 1 climax ("Somos complementos ... conectados uno y otro")
  w = Math.max(w, bell(48.25, 59.95, 2.2, t) * 0.7)
  // "La más bella"
  w = Math.max(w, bell(71.25, 77.75, 1.5, t) * 0.65)
  // Chorus 2 full glow
  w = Math.max(w, bell(89.25, 115.95, 2.5, t) * 0.9)
  // Chorus 3 + Finale ("para ti")
  w = Math.max(w, sm(116.25, 119.75, t))
  return Math.min(1, w)
}

export { SONG_DUR }
