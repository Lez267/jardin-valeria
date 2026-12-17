import { Component, Suspense, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import World from './World'
import Overlay from './ui/Overlay'
import VideoView from './ui/VideoView'
import { REEL, CODE, SCENE_H } from './night/tod'
import { CodeEditor } from './night/CodeEditor'
import { ReelOverlay } from './night/Reel'
import { useValley } from './store'
import { renderProfile } from './jardin/render-profile'

class SceneBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() {
    useValley.getState().set({ sceneError: 'No pudimos preparar el jardín. Vuelve a cargar para intentarlo de nuevo.' })
  }
  render() { return this.state.failed ? null : this.props.children }
}

function SceneReady() {
  const frames = useRef(0)
  useFrame(() => {
    // The previous frame has rendered the complete, unsuspended World.
    if (++frames.current === 2) useValley.getState().set({ sceneReady: true })
  })
  return null
}

export default function App() {
  const quality = useValley((s) => s.quality)
  const performanceTrial = useValley((s) => s.performanceTrial)
  const profile = renderProfile(quality, window.devicePixelRatio, performanceTrial && !REEL)

  const viewMode = useValley((s) => s.viewMode)
  if (viewMode === 'video') return <VideoView />

  return (
    <>
      <div style={CODE ? { position: 'fixed', left: 0, top: 0, width: '100%', height: SCENE_H } : { position: 'fixed', inset: 0 }}>
        <SceneBoundary><Canvas
          frameloop={REEL ? 'never' : 'always'}
          shadows
          dpr={performanceTrial && !REEL ? profile.dpr : [1, quality === 'low' ? 1.15 : quality === 'medium' ? 1.45 : 1.75]}
          gl={{ preserveDrawingBuffer: REEL, antialias: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
          camera={{ fov: CODE ? 48 : 55, near: 0.05, far: 2000, position: [26, 46, 118] }}
        >
          <Suspense fallback={null}>
            <World quality={quality} performanceTrial={performanceTrial && !REEL} />
            {!REEL && <SceneReady />}
          </Suspense>
        </Canvas></SceneBoundary>
      </div>
      {CODE && <><style>{'html,body,#root{background:#000 !important}'}</style><CodeEditor /></>}
      {REEL ? <ReelOverlay /> : <Overlay />}
    </>
  )
}
