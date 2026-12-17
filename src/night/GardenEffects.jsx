import { useEffect, useMemo, useRef } from 'react'
import { EffectComposer, Bloom, Vignette, DepthOfField } from '@react-three/postprocessing'
import { NightGrade } from './NightGrade'
import { REEL } from './tod'

/** Keep one composer while comparing profiles; its setter releases old MSAA buffers. */
export default function GardenEffects({ dof, multisampling }) {
  const composer = useRef()
  useEffect(() => {
    if (composer.current) composer.current.multisampling = multisampling
  }, [multisampling])

  // Stable children avoid rebuilding effect passes on every profile toggle.
  const effects = useMemo(() => <>
    {dof && <DepthOfField
      worldFocusDistance={REEL ? 4.5 : 5.4}
      worldFocusRange={REEL ? 9 : 11}
      bokehScale={REEL ? 2.2 : 1.3}
    />}
    <NightGrade />
    <Bloom mipmapBlur luminanceThreshold={0.82} luminanceSmoothing={0.25} intensity={REEL ? 0.45 : 0.36} radius={REEL ? 0.65 : 0.55} />
    <Vignette eskil={false} offset={0.35} darkness={0.42} />
  </>, [dof])

  return <EffectComposer ref={composer} multisampling={4}>{effects}</EffectComposer>
}
