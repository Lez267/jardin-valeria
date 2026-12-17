import { LYRICS } from './lyrics.js'

// Derive both nocturnal flights from the same word-synced lyric cues.
const FLIGHTS = LYRICS.flatMap((line, i) =>
  line.cue === 'star' && line.start > 68 && LYRICS[i + 1]?.cue === 'fly'
    ? [{ star: line.start, launch: LYRICS[i + 1].start, arrival: LYRICS[i + 1].end }]
    : []
)
const smooth = (a, b, t) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

export function starFlightAt(t) {
  const cue = FLIGHTS.find(({star, arrival}) => t >= star - 0.8 && t < arrival + 2.4)
  if (!cue) return null
  return {
    progress: smooth(cue.launch, cue.arrival - 0.2, t),
    opacity: smooth(cue.star - 0.8, cue.star + 0.4, t) * (1 - smooth(cue.arrival + 0.8, cue.arrival + 2.4, t)),
    rocketOpacity: smooth(cue.launch - 0.5, cue.launch + 0.1, t) * (1 - smooth(cue.arrival - 0.1, cue.arrival + 0.4, t)),
    arrival: smooth(cue.arrival - 0.3, cue.arrival + 0.1, t),
  }
}

// Normalized camera-plane coordinates: curve under the lyrics, then rise at the right.
export function rocketPoint(progress) {
  const u = Math.max(0, Math.min(1, progress)), v = 1 - u
  return {
    x: v ** 3 * -0.68 + 3 * v * v * u * -0.3 + 3 * v * u * u * 0.74 + u ** 3 * 0.64,
    y: v ** 3 * 0.03 + 3 * v * v * u * -0.03 + 3 * v * u * u * 0.1 + u ** 3 * 0.64,
  }
}
