import { useEffect, useRef, useState } from 'react'
import { useValley, isGardenReady } from '../store'
import PlaybackStatus from './PlaybackStatus'
import {
  initAutoAudio,
  playSong,
  togglePlay,
  seekSong,
  nudgeSync,
  restartSong,
} from '../jardin/music'

const fmt = (sec) => {
  const s = Math.max(0, Math.floor(sec))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r < 10 ? '0' : ''}${r}`
}

const Icon = {
  play: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 5.5v13l11-6.5-11-6.5z" stroke="none" />
    </svg>
  ),
  pause: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6.5" y="5" width="4" height="14" rx="1" stroke="none" />
      <rect x="13.5" y="5" width="4" height="14" rx="1" stroke="none" />
    </svg>
  ),
  replay: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.5" fill="none" />
      <path d="M4 4v4.5h4.5" fill="none" />
    </svg>
  ),
  full: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" />
    </svg>
  ),
  sliders: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0" fill="none" />
      <circle cx="16" cy="7" r="2" fill="none" />
      <circle cx="10" cy="12" r="2" fill="none" />
      <circle cx="18" cy="17" r="2" fill="none" />
    </svg>
  ),
  hideBar: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 9l6 6 6-6" fill="none" />
    </svg>
  ),
}

export default function Overlay() {
  const {
    started,
    playing,
    songTime,
    duration,
    scrolled,
    hasAudio,
    syncOffset,
    lyricStyle,
    lyricParticles,
    quality,
    setLyricStyle,
    setLyricParticles,
    setQuality,
    sceneReady,
    fontsReady,
    audioStatus,
    audioError,
    sceneError,
    playbackError,
    starting,
    performanceTrial,
    performanceFps,
  } = useValley()
  const ready = isGardenReady({ sceneReady, fontsReady, audioStatus, sceneError })

  const menuRef = useRef()
  const [showSync, setShowSync] = useState(false)
  const [showOpts, setShowOpts] = useState(false)
  const [showBar, setShowBar] = useState(true)

  useEffect(() => {
    initAutoAudio()
    let cancelled = false
    Promise.all([document.fonts.load('186px "Great Vibes"'), document.fonts.ready])
      .then(() => {
        if (!cancelled) useValley.getState().set({ fontsReady: true })
      })
      .catch(() => {
        if (!cancelled) useValley.getState().set({ sceneError: 'No pudimos cargar las letras. Vuelve a cargar el jardín.' })
      })
    return () => { cancelled = true }
  }, [])

  // Close options popover on outside click or Escape
  useEffect(() => {
    if (!showOpts) return
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowOpts(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setShowOpts(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [showOpts])

  const toggleFull = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()

  const onScrub = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    seekSong(frac * duration)
  }

  const pct = Math.min(100, Math.max(0, (songTime / Math.max(1, duration)) * 100))

  return (
    <div className="ui">
      <header className="bar">
        <nav ref={menuRef} className="nav-wrap">
          <button
            className={`pill ${showOpts ? 'active' : ''}`}
            onClick={() => setShowOpts((v) => !v)}
            aria-expanded={showOpts}
            title="Opciones de letras, calidad y barra"
          >
            {Icon.sliders}
            <span>Opciones</span>
          </button>
          <button className="pill icon" onClick={toggleFull} aria-label="Pantalla completa" title="Pantalla completa">
            {Icon.full}
          </button>

          {showOpts && (
            <div className="opts-pop" onPointerDown={(e) => e.stopPropagation()}>
              <div className="opts-group">
                <span className="opts-label">Estilo de letras</span>
                <div className="seg">
                  <button
                    className={`seg-btn ${lyricStyle === 'stars' ? 'on' : ''}`}
                    onClick={() => setLyricStyle('stars')}
                  >
                    ✦ Destellos
                  </button>
                  <button
                    className={`seg-btn ${lyricStyle === 'calligraphy' ? 'on' : ''}`}
                    onClick={() => setLyricStyle('calligraphy')}
                  >
                    Caligrafía
                  </button>
                </div>
              </div>

              <div className="opts-group">
                <span className="opts-label">Partículas en letras</span>
                <div className="seg">
                  <button
                    className={`seg-btn ${lyricParticles === 'clean' ? 'on' : ''}`}
                    aria-pressed={lyricParticles === 'clean'}
                    onClick={() => setLyricParticles('clean')}
                  >
                    Nítidas
                  </button>
                  <button
                    className={`seg-btn ${lyricParticles === 'classic' ? 'on' : ''}`}
                    aria-pressed={lyricParticles === 'classic'}
                    onClick={() => setLyricParticles('classic')}
                  >
                    Clásicas
                  </button>
                </div>
                <span className="opts-tip">En celular, Clásicas activa las partículas originales sobre las letras.</span>
              </div>

              <div className="opts-group">
                <span className="opts-label">Calidad gráfica</span>
                <div className="seg">
                  <button
                    className={`seg-btn ${quality === 'high' ? 'on' : ''}`}
                    onClick={() => setQuality('high')}
                  >
                    Alta
                  </button>
                  <button
                    className={`seg-btn ${quality === 'medium' ? 'on' : ''}`}
                    onClick={() => setQuality('medium')}
                  >
                    Media
                  </button>
                  <button
                    className={`seg-btn ${quality === 'low' ? 'on' : ''}`}
                    onClick={() => setQuality('low')}
                  >
                    Baja
                  </button>
                </div>
              </div>

              <div className="opts-group">
                <span className="opts-label">Prueba de fluidez</span>
                <div className="seg">
                  <button className={`seg-btn ${!performanceTrial ? 'on' : ''}`} aria-pressed={!performanceTrial}
                    onClick={() => useValley.getState().set({ performanceTrial: false, performanceFps: null })}>Original</button>
                  <button className={`seg-btn ${performanceTrial ? 'on' : ''}`} aria-pressed={performanceTrial}
                    onClick={() => useValley.getState().set({ performanceTrial: true, performanceFps: null })}>Prueba fluida</button>
                </div>
                <span className="opts-tip">Misma escena; resolución interna algo menor.</span>
                <span className="opts-tip">{performanceFps === null ? 'Midiendo rendimiento…' : `Rendimiento aproximado: ${performanceFps} FPS`}</span>
              </div>

              <div className="opts-group">
                <span className="opts-label">Barra inferior</span>
                <div className="seg">
                  <button
                    className={`seg-btn ${showBar ? 'on' : ''}`}
                    onClick={() => setShowBar(true)}
                  >
                    Visible
                  </button>
                  <button
                    className={`seg-btn ${!showBar ? 'on' : ''}`}
                    onClick={() => {
                      setShowBar(false)
                      setShowSync(false)
                    }}
                  >
                    Oculta
                  </button>
                </div>
              </div>
            </div>
          )}
        </nav>
      </header>

      {/* Initial welcome veil over the live animated golden valley */}
      {!started && (
        <div className="welcome">
          <div className="welcome-card">
            <p className="welcome-anniversary">Felices 8 meses</p>
            <h1>Valeria</h1>
            <p className="welcome-quote">“Para la dueña de las flores, de parte del dueño del jardín”</p>
            <div className="welcome-actions">
              <button className="pill primary" onClick={playSong} disabled={!ready || starting} aria-busy={!ready || starting}>
                {Icon.play}
                <span>{starting ? 'Iniciando…' : ready ? 'Comenzar recorrido' : 'Preparando jardín…'}</span>
              </button>
            </div>
            {!ready && !sceneError && !audioError && <p className="welcome-hint" role="status" aria-live="polite">
              {!sceneReady ? 'Preparando las flores y la luz…' : !fontsReady ? 'Preparando las letras…' : 'Cargando la música…'}
            </p>}
            {(sceneError || audioError || playbackError) && <p className="welcome-hint load-error" role="alert">{sceneError || audioError || playbackError}</p>}
            {(sceneError || audioError) && <button className="pill retry" onClick={() => sceneError ? window.location.reload() : initAutoAudio()}>Volver a cargar</button>}
            {ready && <p className="welcome-hint">
              <span className="desktop-hint">Sube el volumen y puedes pasar el cursor por las flores</span>
              <span className="mobile-hint">Sube el volumen y arrastra para mirar las flores</span>
              <span className="hint-heart" aria-hidden="true">♥</span>
            </p>}
          </div>
        </div>
      )}

      <PlaybackStatus
        started={started} playbackError={playbackError} audioError={audioError}
        sceneError={sceneError} audioStatus={audioStatus}
        onRetry={() => sceneError ? window.location.reload() : initAutoAudio()}
      />

      {/* Vertical journey progress line */}
      {showBar && (
        <div className="journey" aria-hidden="true">
          <span style={{ transform: `scaleY(${scrolled})` }} />
        </div>
      )}

      {/* Sleek frosted-glass player & interactive timeline bar (toggleable for clean view) */}
      {started && showBar && (
        <div className="player-wrap">
          {showSync && hasAudio && (
            <div className="sync-pop">
              <span>Ajuste letra: {syncOffset >= 0 ? `+${syncOffset.toFixed(2)}s` : `${syncOffset.toFixed(2)}s`}</span>
              <button className="mini-btn" onClick={() => nudgeSync(-0.1)}>-0.10s</button>
              <button className="mini-btn" onClick={() => nudgeSync(0.1)}>+0.10s</button>
              <button className="mini-btn" onClick={() => nudgeSync(-syncOffset)}>0s</button>
            </div>
          )}

          <div className="player">
            <button
              className="pill icon play-btn"
              onClick={togglePlay}
              aria-label={playing ? 'Pausar' : 'Reproducir'}
              title={playing ? 'Pausar (Espacio)' : 'Reproducir (Espacio)'}
            >
              {playing ? Icon.pause : Icon.play}
            </button>

            <button className="pill icon subtle" onClick={restartSong} aria-label="Reiniciar" title="Reiniciar desde el inicio">
              {Icon.replay}
            </button>

            <div className="timeline-box">
              <span className="time">{fmt(songTime)}</span>
              <div
                className="scrubber"
                onClick={onScrub}
                role="slider"
                aria-label="Progreso de la canción"
                aria-valuenow={Math.round(songTime)}
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
              >
                <div className="scrubber-track">
                  <div className="scrubber-fill" style={{ width: `${pct}%` }} />
                  <div className="scrubber-dot" style={{ left: `${pct}%` }} />
                  <i className="cue-mark" style={{ left: `${(33.47 / duration) * 100}%` }} title="Tú, la dueña de las flores" />
                  <i className="cue-mark" style={{ left: `${(60.57 / duration) * 100}%` }} title="En mi universo (Noche)" />
                  <i className="cue-mark" style={{ left: `${(89.62 / duration) * 100}%` }} title="Coro nocturno" />
                </div>
              </div>
              <span className="time">{fmt(duration)}</span>
            </div>

            {hasAudio && (
              <button
                className={`pill subtle sync-btn ${showSync ? 'active' : ''}`}
                onClick={() => setShowSync((v) => !v)}
                title="Ajustar sincronización de la letra"
              >
                <span>Sync</span>
              </button>
            )}

            <button
              className="pill icon subtle"
              onClick={() => {
                setShowBar(false)
                setShowSync(false)
              }}
              aria-label="Ocultar barra inferior"
              title="Ocultar barra (puedes volver a mostrarla en Opciones)"
            >
              {Icon.hideBar}
            </button>
          </div>

          <div className="micro-hint">Arrastra para mirar · Pasa el cursor por las flores</div>
        </div>
      )}
    </div>
  )
}
