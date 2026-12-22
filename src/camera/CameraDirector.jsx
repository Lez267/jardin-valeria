import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt } from '../world/terrain'
import { useValley, live, isGardenReady } from '../store'
import { windUniforms } from '../shaders/wind'
import { songCamPose, applySongTime } from '../jardin/choreography'
import { songLive, seekSong, togglePlay } from '../jardin/music'
import { universeAt } from '../jardin/universe'

const damp = THREE.MathUtils.damp

/**
 * Choreographed + interactive musical camera for "Jardín" by Jorge Cuéllar:
 *  - Advances automatically along the valley synchronized to the song
 *  - Orbits & zooms gently onto hero flower bouquets during "Tú, la dueña de las flores" & "La más bella"
 *  - Opens panoramically on "Yo, el dueño del jardín" and lifts toward the stars on "Si tú fueras una estrella / Yo volaría hacia ti"
 *  - Always interactive without ever interrupting the choreography:
 *      - mouse move: view leans subtly & flowers part gently under your cursor
 *      - drag: look around freely (gently eases back to the choreography after a couple seconds)
 *      - scroll / arrow keys / 2-finger touch: scrub forward & back through the song & garden
 *      - Space: play / pause
 */
export default function CameraDirector() {
  const { camera, gl, scene } = useThree()
  const ready = useValley(isGardenReady)

  const s = useMemo(
    () => ({
      yaw: 0,
      pitch: 0,
      yawT: 0,
      pitchT: 0,
      lastInput: -10,
      drag: null,
      pointerT: -10,
      cx: 0,
      cy: 0,
      cxS: 0,
      cyS: 0,
      smoothInit: false,
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      choreoPos: new THREE.Vector3(),
      choreoLook: new THREE.Vector3(),
      choreoFwd: new THREE.Vector3(),
    }),
    []
  )

  const tmp = useMemo(
    () => ({
      a: new THREE.Vector3(),
      offset: new THREE.Vector3(),
      ray: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
      q: new THREE.Vector3(),
    }),
    []
  )

  // Optional ?t=seconds URL jump for quick testing
  useEffect(() => {
    if (!ready) return
    const q = new URLSearchParams(window.location.search)
    if (q.has('t')) {
      seekSong(Number(q.get('t')) || 0)
    }
  }, [ready])

  // Interactive controls (hover flowers, drag to look, scroll to scrub, Space to play/pause)
  useEffect(() => {
    const el = gl.domElement

    const onWheel = (e) => {
      e.preventDefault()
      seekSong(songLive.t + e.deltaY * 0.018)
      s.lastInput = live.time
    }

    const pointerToRay = (e) => {
      const r = el.getBoundingClientRect()
      tmp.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      tmp.ray.setFromCamera(tmp.ndc, camera)
      return tmp.ray.ray
    }

    const groundHit = (ray) => {
      let prev = 0
      for (let t = 0.5; t < 90; t += t < 10 ? 0.15 : 0.6) {
        ray.at(t, tmp.q)
        if (tmp.q.y < heightAt(tmp.q.x, tmp.q.z) + 0.35) {
          ray.at((t + prev) / 2, tmp.q)
          return tmp.q
        }
        prev = t
      }
      return null
    }

    const onDown = (e) => {
      s.drag = { x: e.clientX, y: e.clientY, yaw: s.yawT, pitch: s.pitchT }
      el.setPointerCapture?.(e.pointerId)
    }

    const onMove = (e) => {
      if (s.drag) {
        const dx = e.clientX - s.drag.x, dy = e.clientY - s.drag.y
        s.yawT = s.drag.yaw - dx * 0.004
        s.pitchT = THREE.MathUtils.clamp(s.drag.pitch - dy * 0.003, -0.5, 0.55)
        s.lastInput = live.time
        el.style.cursor = 'grabbing'
        return
      }
      const rr = el.getBoundingClientRect()
      s.cx = ((e.clientX - rr.left) / rr.width) * 2 - 1
      s.cy = -(((e.clientY - rr.top) / rr.height) * 2 - 1)
      const hit = groundHit(pointerToRay(e))
      if (hit) {
        windUniforms.uPointer.value.copy(hit)
        s.pointerT = live.time
      }
      el.style.cursor = 'grab'
    }

    const onUp = () => {
      s.drag = null
      el.style.cursor = 'grab'
    }

    const onKey = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON')) return
      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
        return
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown') {
        seekSong(songLive.t + 4)
        s.lastInput = live.time
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') {
        seekSong(songLive.t - 4)
        s.lastInput = live.time
      }
    }

    let touchY = null
    const onTouchStart = (e) => {
      if (e.touches.length) touchY = e.touches[0].clientY
    }
    const onTouchMove = (e) => {
      if (touchY === null || e.touches.length !== 2) return
      seekSong(songLive.t + (touchY - e.touches[0].clientY) * 0.08)
      touchY = e.touches[0].clientY
    }

    el.style.cursor = 'grab'
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('keydown', onKey)
    }
  }, [camera, gl, s, tmp])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = live.time

    // Relax user drag-look gently back to the choreographed camera after ~2.6s
    const idle = t - s.lastInput
    if (!s.drag && idle > 2.6) {
      s.yawT = damp(s.yawT, 0, 1.1, dt)
      s.pitchT = damp(s.pitchT, 0, 1.1, dt)
    }

    s.cxS = damp(s.cxS, s.cx, 2.2, dt)
    s.cyS = damp(s.cyS, s.cy, 2.2, dt)
    s.yaw = damp(s.yaw, s.yawT - s.cxS * 0.16, 4.5, dt)
    s.pitch = damp(s.pitch, s.pitchT + s.cyS * 0.08, 4.5, dt)
    windUniforms.uPointerOn.value = damp(windUniforms.uPointerOn.value, t - s.pointerT < 1.5 ? 1 : 0, 3, dt)

    // Choreographed pose for current song time
    songCamPose(songLive.t, s.choreoPos, s.choreoLook, s.choreoFwd)

    // Subtle idle breathing before clicking "Comenzar"
    if (!useValley.getState().started && songLive.t < 0.05) {
      s.choreoPos.x += Math.sin(t * 0.25) * 1.4
      s.choreoPos.y += Math.sin(t * 0.35) * 0.35
    }

    // Apply time-of-day sky, sun, moon and fog smoothly
    applySongTime(songLive.t, scene, s.choreoFwd)

    // Layer interactive look offsets (yaw + pitch) cleanly onto the choreographed look vector
    tmp.offset.copy(s.choreoLook).sub(s.choreoPos)
    const dist = Math.max(tmp.offset.length(), 0.5)
    const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw)
    const rx = tmp.offset.x * cy - tmp.offset.z * sy
    const rz = tmp.offset.x * sy + tmp.offset.z * cy
    const ry = tmp.offset.y + Math.tan(s.pitch) * dist * 0.7
    tmp.a.set(s.choreoPos.x + rx, s.choreoPos.y + ry, s.choreoPos.z + rz)

    if (!s.smoothInit) {
      s.pos.copy(s.choreoPos)
      s.look.copy(tmp.a)
      s.smoothInit = true
    } else {
      const followRate = 5.5
      s.pos.x = damp(s.pos.x, s.choreoPos.x, followRate, dt)
      s.pos.y = damp(s.pos.y, s.choreoPos.y, followRate, dt)
      s.pos.z = damp(s.pos.z, s.choreoPos.z, followRate, dt)
      s.look.x = damp(s.look.x, tmp.a.x, followRate, dt)
      s.look.y = damp(s.look.y, tmp.a.y, followRate, dt)
      s.look.z = damp(s.look.z, tmp.a.z, followRate, dt)
    }

    camera.position.copy(s.pos)
    camera.lookAt(s.look)
    // Apply before the camera-local lyrics update; recomputed from the base pose
    // every frame so scrubbing out of the passage restores the original view.
    const universe = universeAt(songLive.t)
    if (universe) camera.rotateX(universe.lift * .65)
  })

  return null
}
