import { useEffect, useMemo, useRef } from 'react'
import { EffectComposer, Bloom, Vignette, DepthOfField } from '@react-three/postprocessing'
import { NightGrade } from './NightGrade'
import { REEL } from './tod'
import { useFrame, useThree } from '@react-three/fiber'
import { mobileVisuals } from '../jardin/mobile-visuals'
import { songLive } from '../jardin/music'
import { universeAt } from '../jardin/universe'

/** Keep one composer while comparing profiles; its setter releases old MSAA buffers. */
export default function GardenEffects({ dof, multisampling }) {
  const composer = useRef()
  const focus = useRef()
  const { size } = useThree()
  const { mobile, bloomIntensity, bloomRadius } = mobileVisuals(size.width, size.height)
  useEffect(() => {
    if (composer.current) composer.current.multisampling = multisampling
  }, [multisampling])
  useFrame(() => {
    const space = REEL ? 0 : (universeAt(songLive.t)?.opacity ?? 0)
    if (focus.current) focus.current.bokehScale = (REEL ? 2.2 : 1.3) * (1 - space)
  })

  // Stable children avoid rebuilding effect passes on every profile toggle.
  const effects = useMemo(() => <>
    {dof && <DepthOfField ref={focus}
      worldFocusDistance={REEL ? 4.5 : 5.4}
      worldFocusRange={REEL ? 9 : 11}
      bokehScale={REEL ? 2.2 : 1.3}
    />}
    <NightGrade />
    <Bloom mipmapBlur luminanceThreshold={0.82} luminanceSmoothing={0.25} intensity={REEL ? 0.45 : bloomIntensity} radius={REEL ? 0.65 : bloomRadius} />
    <Vignette eskil={false} offset={0.35} darkness={0.42} />
  </>, [dof, mobile, bloomIntensity, bloomRadius])

  return <EffectComposer ref={composer} multisampling={4}>{effects}</EffectComposer>
}
