import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useValley } from '../store'
import { renderProfile, applyParticleScale } from './render-profile'
import { sampleFrame } from './frame-sample'

/** Reversible resolution trial; geometry, camera, colors and effects stay intact. */
export default function RenderTuning({ quality, optimized }) {
  const { scene } = useThree()
  const originalPixels = useRef(new WeakMap())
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
    const { particleScale } = renderProfile(quality, window.devicePixelRatio, optimized)
    // Several materials share one uniform: remember its original value once.
    applyParticleScale(scene, particleScale, originalPixels.current)
  }, [quality, optimized, scene])

  useFrame((_, dt) => {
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
