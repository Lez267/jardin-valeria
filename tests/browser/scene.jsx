import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import World from '../../src/World'
import { songLive } from '../../src/jardin/music'
import { useValley } from '../../src/store'
import { renderWithContext } from '../../src/jardin/export-context'
import '@fontsource/great-vibes/400.css'

useValley.setState({ started: true, playing: false, sceneReady: true, fontsReady: true, audioStatus: 'ready', lyricStyle: 'calligraphy' })
const params = new URLSearchParams(location.search)
const width = Number(params.get('w')) || 390
const height = Number(params.get('h')) || 844
const quality = params.get('q') || 'high'
const initialTime = Number(params.get('t')) || 74.4

function Driver({ clock, ready }) {
  const { advance, gl } = useThree()
  const elapsed = useRef(0)
  useEffect(() => {
    let active = true
    document.fonts.load('186px "Great Vibes"').then(() => {
      if (!active) return
      ready((t, frames = 24) => {
        clock.current = t
        songLive.t = t
        renderWithContext(gl.getContext(), () => {
          // A monotonic simulation clock also supports reverse song seeking.
          for (let i = 0; i < frames; i++) advance(elapsed.current += 1 / 60)
        })
        return gl
      })
    })
    return () => { active = false }
  }, [advance, gl, ready, clock])
  return null
}

function Audit() {
  const clock = useRef(initialTime)
  const driver = useRef()
  const stop = useRef(false)
  const [status, setStatus] = useState('Preparando escena…')
  const [time, setTime] = useState(initialTime)
  const [running, setRunning] = useState(false)
  const ready = useCallback(fn => {
    driver.current = fn
    fn(initialTime)
    setStatus('Lista')
  }, [])

  async function scan() {
    stop.current = false
    setRunning(true)
    const records = []
    let frames = 0
    try {
      const ctx = driver.current(time).getContext()
      const pixels = new Uint8Array(ctx.drawingBufferWidth * ctx.drawingBufferHeight * 4)
      let previous = null
      for (let i = 0; i <= 1320 && !stop.current; i++) {
        const t = 60 + i / 60
        driver.current(t, 1)
        ctx.readPixels(0, 0, ctx.drawingBufferWidth, ctx.drawingBufferHeight, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels)
        let sum = 0, peak = 0
        for (let k = 0; k < pixels.length; k += 4) {
          const value = pixels[k] + pixels[k + 1] + pixels[k + 2]
          sum += value
          peak = Math.max(peak, value)
        }
        const mean = sum / (pixels.length / 4) / 3
        if (peak === 0 || (previous > 2 && mean < previous * .25)) records.push({ t, mean, previous, peak })
        previous = mean
        frames++
        if (i % 4 === 0) {
          setStatus(`Revisando ${t.toFixed(1)} s · caídas ${records.length}`)
          await new Promise(resolve => setTimeout(resolve, 0))
        }
      }
      setStatus(JSON.stringify({ frames, stopped: stop.current, blackOrAbruptDrops: records }))
      driver.current(time)
    } catch (error) {
      setStatus(`ERROR: ${error.message}`)
    } finally {
      setRunning(false)
    }
  }

  return <>
    <nav style={{ padding: 8, display: 'flex', gap: 10 }}>
      <label>Tiempo <input aria-label="Tiempo" type="number" step=".1" value={time} onChange={e => setTime(Number(e.target.value))} /></label>
      <button disabled={running} onClick={() => driver.current?.(time)}>Mostrar</button>
      <button disabled={running || !driver.current} onClick={scan}>Auditar secuencia</button>
      <button onClick={() => { stop.current = true }}>Detener auditoría</button>
      <span>{quality}</span>
    </nav>
    <pre role="status">{status}</pre>
    <div style={{ width, height, margin: '0 auto' }}>
      <Canvas frameloop="never" dpr={Number(params.get('dpr')) || 1.75} shadows
        gl={{ preserveDrawingBuffer: true, antialias: false, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        camera={{ fov: 55, near: .05, far: 2000, position: [26, 46, 118] }}>
        <Suspense fallback={null}>
          <World quality={quality} exportTime={clock} />
          <Driver clock={clock} ready={ready} />
        </Suspense>
      </Canvas>
    </div>
  </>
}

createRoot(document.getElementById('root')).render(<Audit />)
