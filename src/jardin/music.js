// Synced music playback controller for "Jardín" by Jorge Cuéllar.
// Supports:
//  1) Automatic preload of /jardin.mp3 if placed in public/jardin.mp3
//  2) Loading any local audio file (MP3, M4A, WAV, OGG) from the user's device
//  3) Smooth fallback clock so the full choreographed lyric journey works even before audio is attached
import { useValley } from '../store'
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
    audio.addEventListener('ended', () => {
      songLive.playing = false
      songLive.t = songLive.duration
      useValley.getState().set({ playing: false, songTime: songLive.t, scrolled: 1 })
    })
  }
  return audio
}

/** Check if public/jardin.mp3 exists and preload it automatically */
let autoChecked = false
export async function initAutoAudio() {
  if (autoChecked) return
  autoChecked = true
  try {
    const res = await fetch('/jardin.mp3', { method: 'HEAD' })
    if (res.ok) {
      const ct = res.headers.get('content-type') || ''
      if (ct.startsWith('audio/') || ct.includes('octet-stream')) {
        const el = ensureAudio()
        el.src = '/jardin.mp3'
        el.load()
        songLive.hasAudio = true
        useValley.getState().set({ hasAudio: true, audioName: 'jardin.mp3' })
      }
    }
  } catch {
    // no local /jardin.mp3 yet — user can upload or run visual preview
  }
}

export function loadAudioFile(file) {
  if (!file) return
  const el = ensureAudio()
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = URL.createObjectURL(file)
  el.src = objectUrl
  el.load()
  songLive.hasAudio = true
  const wasPlaying = songLive.playing
  el.addEventListener(
    'canplay',
    () => {
      el.currentTime = Math.max(0, Math.min(el.duration || SONG_DUR, songLive.t - songLive.syncOffset))
      if (wasPlaying) el.play().catch(() => {})
    },
    { once: true }
  )
  useValley.getState().set({ hasAudio: true, audioName: file.name })
}

export function playSong() {
  if (songLive.t >= songLive.duration - 0.3) {
    seekSong(0)
  }
  songLive.playing = true
  if (songLive.hasAudio && audio) {
    const target = Math.max(0, songLive.t - songLive.syncOffset)
    if (Math.abs(audio.currentTime - target) > 0.25) {
      try { audio.currentTime = target } catch {}
    }
    audio.play().catch(() => {})
  }
  useValley.getState().set({ started: true, playing: true })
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
    } else {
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
