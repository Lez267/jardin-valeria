// Synced music playback controller for "Jardín" by Jorge Cuéllar.
// Supports:
//  1) Automatic preload of /jardin.mp3 if placed in public/jardin.mp3
//  2) Loading any local audio file (MP3, M4A, WAV, OGG) from the user's device
//  3) Ready/error states so the journey cannot start before its resources are ready
import { useValley, isGardenReady } from '../store'
import { SONG_DUR } from './lyrics'

export const songLive = {
  t: 0,
  playing: false,
  duration: SONG_DUR,
  hasAudio: false,
  syncOffset: 0,
  seekVersion: 0, // incremented on explicit seeks so particle lyrics snap cleanly
}

let audio = null
let objectUrl = null
let lastUiSync = 0

function ensureAudio() {
  if (!audio) {
    audio = new Audio()
    audio.preload = 'auto'
    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 10) {
        songLive.duration = Math.max(SONG_DUR, audio.duration)
        useValley.getState().set({ duration: songLive.duration })
      }
    })
    const onReady = () => {
      songLive.hasAudio = true
      useValley.getState().set({ audioStatus: 'ready', audioError: '', hasAudio: true })
    }
    audio.addEventListener('canplay', onReady)
    audio.addEventListener('canplaythrough', onReady)
    audio.addEventListener('error', () => {
      pauseSong()
      songLive.hasAudio = false
      useValley.getState().set({ audioStatus: 'error', hasAudio: false, audioError: 'No pudimos preparar la música. Intenta cargarla de nuevo.' })
    })
    audio.addEventListener('ended', () => {
      songLive.playing = false
      songLive.t = songLive.duration
      useValley.getState().set({ playing: false, songTime: songLive.t, scrolled: 1 })
    })
  }
  return audio
}

/** Download the whole track before enabling the welcome button. */
let autoAudioPromise = null
export function initAutoAudio() {
  if (autoAudioPromise) return autoAudioPromise
  if (useValley.getState().audioStatus === 'ready') return Promise.resolve()
  useValley.getState().set({ audioStatus: 'loading', audioError: '', hasAudio: false })
  songLive.hasAudio = false
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30000)
  autoAudioPromise = (async () => {
    try {
      const res = await fetch('/jardin.mp3', { signal: controller.signal })
      if (!res.ok) throw new Error(`Audio HTTP ${res.status}`)
      const blob = await res.blob()
      attachAudio(blob, 'jardin.mp3')
    } catch {
      useValley.getState().set({ audioStatus: 'error', audioError: 'No pudimos cargar la música. Revisa tu conexión e inténtalo de nuevo.' })
    } finally {
      clearTimeout(timeout)
      autoAudioPromise = null
    }
  })()
  return autoAudioPromise
}

function attachAudio(blob, name) {
  const el = ensureAudio()
  el.pause()
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = URL.createObjectURL(blob)
  el.src = objectUrl
  el.load()
  useValley.getState().set({ audioName: name })
}

export function loadAudioFile(file) {
  if (!file) return
  pauseSong()
  songLive.hasAudio = false
  useValley.getState().set({ audioStatus: 'loading', audioError: '', hasAudio: false })
  attachAudio(file, file.name)
}

export async function playSong() {
  const state = useValley.getState()
  if (!isGardenReady(state) || state.starting || !audio || !songLive.hasAudio) return
  if (songLive.t >= songLive.duration - 0.3) seekSong(0)
  state.set({ starting: true, playbackError: '' })
  try {
    const target = Math.max(0, songLive.t - songLive.syncOffset)
    if (Math.abs(audio.currentTime - target) > 0.25) audio.currentTime = target
    await audio.play()
    songLive.playing = true
    useValley.getState().set({ started: true, playing: true })
  } catch {
    songLive.playing = false
    useValley.getState().set({ playing: false, playbackError: 'No pudo comenzar la música. Pulsa reproducir para intentarlo otra vez.' })
  } finally {
    useValley.getState().set({ starting: false })
  }
}

export function pauseSong() {
  songLive.playing = false
  if (audio) audio.pause()
  useValley.getState().set({ playing: false, songTime: songLive.t })
}

export function togglePlay() {
  if (songLive.playing) pauseSong()
  else playSong()
}

export function seekSong(sec) {
  if (!isGardenReady(useValley.getState())) return
  const clamped = Math.max(0, Math.min(songLive.duration, sec))
  songLive.t = clamped
  songLive.seekVersion++
  if (songLive.hasAudio && audio && audio.readyState >= 1) {
    try {
      audio.currentTime = Math.max(0, Math.min(audio.duration || songLive.duration, clamped - songLive.syncOffset))
    } catch {}
  }
  useValley.getState().set({
    started: true,
    songTime: clamped,
    scrolled: clamped / songLive.duration,
  })
}

export function nudgeSync(delta) {
  songLive.syncOffset = Math.round((songLive.syncOffset + delta) * 100) / 100
  songLive.seekVersion++
  useValley.getState().set({ syncOffset: songLive.syncOffset })
}

export function restartSong() {
  seekSong(0)
  playSong()
}

/** Called once per frame inside World Clock */
export function tickSong(dt) {
  if (songLive.playing) {
    if (songLive.hasAudio && audio && !audio.paused && audio.readyState >= 2) {
      const target = Math.max(0, audio.currentTime + songLive.syncOffset)
      // Smooth tiny audio-clock quantization jitter while tracking real playback tightly
      const diff = target - songLive.t
      if (Math.abs(diff) > 0.25) songLive.t = target
      else songLive.t += dt + diff * Math.min(1, dt * 12)
      songLive.t = Math.max(0, Math.min(songLive.duration, songLive.t))
    } else if (!songLive.hasAudio) {
      songLive.t += dt
      if (songLive.t >= songLive.duration) {
        songLive.t = songLive.duration
        songLive.playing = false
        useValley.getState().set({ playing: false, songTime: songLive.t, scrolled: 1 })
      }
    }
  }

  // Throttle React UI updates to ~6 Hz
  const now = performance.now()
  if (now - lastUiSync > 160) {
    lastUiSync = now
    const st = useValley.getState()
    const prog = songLive.t / songLive.duration
    if (Math.abs(st.songTime - songLive.t) > 0.12 || Math.abs(st.scrolled - prog) > 0.002) {
      st.set({ songTime: songLive.t, scrolled: prog })
    }
  }
}
