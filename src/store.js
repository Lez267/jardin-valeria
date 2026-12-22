import { create } from 'zustand'
import { SONG_DUR } from './jardin/lyrics'

const VALID_Q = ['high', 'medium', 'low']
const VALID_STYLE = ['stars', 'calligraphy']
const VALID_PARTICLES = ['clean', 'classic']
const QUALITY_STORAGE = 'jardin_quality_v3'

function deviceQuality() {
  if (typeof window === 'undefined') return 'low'
  const nav = window.navigator
  const phone = nav?.userAgentData?.mobile || /Mobi|Android|iPhone|iPod/i.test(nav?.userAgent || '') || (
    nav?.maxTouchPoints > 0 && window.matchMedia?.('(pointer: coarse)')?.matches &&
    Math.min(window.screen?.width || Infinity, window.screen?.height || Infinity) <= 640
  )
  return phone ? 'high' : 'low'
}

function initialQuality() {
  try {
    const qUrl = new URLSearchParams(window.location.search).get('q')
    if (VALID_Q.includes(qUrl)) return qUrl
    const saved = localStorage.getItem(QUALITY_STORAGE)
    if (VALID_Q.includes(saved)) return saved
  } catch {}
  return deviceQuality()
}

function initialLyricStyle() {
  try {
    const saved = localStorage.getItem('jardin_lyric_style_v2')
    if (VALID_STYLE.includes(saved)) return saved
  } catch {}
  return 'calligraphy'
}

function initialLyricParticles() {
  try {
    const saved = localStorage.getItem('jardin_lyric_particles_v1')
    if (VALID_PARTICLES.includes(saved)) return saved
  } catch {}
  return 'clean'
}

// tiny shared state for UI <-> 3D. Per-frame values live in refs/uniforms, never here.
export const useValley = create((set) => ({
  viewMode: 'garden',
  started: false,                  // experience has started (welcome veil dismissed)
  sceneReady: false,
  fontsReady: false,
  audioStatus: 'loading',
  audioError: '',
  sceneError: '',
  playbackError: '',
  starting: false,
  playing: false,                  // musical journey is playing
  songTime: 0,                     // coarse seconds (updated ~6x/sec for UI scrubber)
  duration: SONG_DUR,
  scrolled: 0,                     // 0..1 journey progress (coarse, for the UI)
  hasAudio: false,                 // true when an MP3/audio track is loaded
  audioName: '',                   // filename of loaded audio
  syncOffset: 0,                   // manual lyric sync offset in seconds
  lyricStyle: initialLyricStyle(), // 'stars' (Destellos) | 'calligraphy' (Caligrafía)
  lyricParticles: initialLyricParticles(), // 'clean' (Nítidas en celular) | 'classic' (Clásicas)
  quality: initialQuality(),       // 'high' | 'medium' | 'low'
  performanceTrial: new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search).get('perf') === '1',
  performanceFps: null,
  focus: null,                     // { name, latin, position } while exploring a flower
  sound: false,                    // nature ambience toggle
  set: (p) => set(p),
  setLyricStyle: (lyricStyle) => {
    if (!VALID_STYLE.includes(lyricStyle)) return
    try { localStorage.setItem('jardin_lyric_style_v2', lyricStyle) } catch {}
    set({ lyricStyle })
  },
  setLyricParticles: (lyricParticles) => {
    if (!VALID_PARTICLES.includes(lyricParticles)) return
    try { localStorage.setItem('jardin_lyric_particles_v1', lyricParticles) } catch {}
    set({ lyricParticles })
  },
  setQuality: (quality) => {
    if (!VALID_Q.includes(quality)) return
    try { localStorage.setItem(QUALITY_STORAGE, quality) } catch {}
    set({ quality })
  },
}))

export const isGardenReady = (s) => s.sceneReady && s.fontsReady && s.audioStatus === 'ready' && !s.sceneError

// per-frame shared values (no React re-renders)
export const live = {
  time: 0,
  pointer: { x: 0, y: -100, z: 0, active: 0 },
  flowerHeads: [],     // [{ x, y, z, type, scale }] — butterflies land on these, clicks pick them
  headSets: {},        // flowerHeads is the union of these (3D flowers + photo flowers)
}
export function setHeads(key, list) {
  live.headSets[key] = list
  live.flowerHeads = Object.values(live.headSets).flat()
}
