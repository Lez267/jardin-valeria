import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useValley } from '../store'
import { renderProfile, applyParticleScale } from './render-profile'
import { sampleFrame } from './frame-sample'
import { mobileVisuals } from './mobile-visuals'

/** Reversible resolution trial; geometry, camera, colors and effects stay intact. */
export default function RenderTuning({ quality, optimized }) {
  const { scene, size, gl } = useThree()
  const originalPixels = useRef(new WeakMap())
  const appliedScale = useRef(null)
  const sample = useRef({ elapsed: 0, frames: 0 })
  const skipResumeFrame = useRef(false)

  useEffect(() => {
    const reset = () => {
      sample.current = { elapsed: 0, frames: 0 }
      skipResumeFrame.current = true
    }
    document.addEventListener('visibilitychange', reset)
    return () => document.removeEventListener('visibilitychange', reset)
  }, [])

  useEffect(() => {
    sample.current = { elapsed: 0, frames: 0 }
    appliedScale.current = null
  }, [quality, optimized, scene, size.width, size.height])

  useFrame((_, dt) => {
    const phone = mobileVisuals(size.width, size.height, window.devicePixelRatio, gl.getPixelRatio())
    const scale = phone.mobile ? phone.particleScale : renderProfile(quality, window.devicePixelRatio, optimized).particleScale
    if (appliedScale.current !== scale) {
      // Update after the canvas DPR settles; shared uniforms retain their original values.
      applyParticleScale(scene, scale, originalPixels.current)
      appliedScale.current = scale
    }
    if (skipResumeFrame.current) {
      skipResumeFrame.current = false
      return
    }
    const next = sampleFrame(sample.current, dt, document.hidden)
    sample.current = next
    if (next.fps !== null) useValley.getState().set({ performanceFps: next.fps })
  })
  return null
}
