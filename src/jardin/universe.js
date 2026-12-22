import { LYRICS } from './lyrics.js'

const index = LYRICS.findIndex(line => line.cue === 'universe')
const [entry, visitors, arrival, beauty, hold, exit] = LYRICS.slice(index, index + 6)
const bella = beauty.words.find(word => word.text === 'bella').t
const smooth = (from, to, t) => {
  const u = Math.max(0, Math.min(1, (t - from) / (to - from)))
  return u * u * (3 - 2 * u)
}

/** Pure song-time state: all values are 0–1; lift is a camera envelope, not metres. */
export function universeAt(t) {
  if (!Number.isFinite(t) || t < entry.start || t >= exit.end) return null
  const departure = smooth(exit.start, exit.end, t)
  const returnVeil = smooth(exit.start + 1.35, exit.end, t)
  const entryOpacity = smooth(entry.start, visitors.start, t)
  return {
    opacity: entryOpacity * (1 - returnVeil),
    entryOpacity,
    returnVeil,
    objectsOpacity: smooth(visitors.start, visitors.start + 1.6, t) * (1 - smooth(exit.start, exit.start + 1.35, t)),
    lift: entryOpacity * (1 - departure),
    progress: smooth(entry.start, exit.start, t),
    visitors: smooth(visitors.start, visitors.end, t),
    pinkOpacity: smooth(arrival.start, arrival.words.at(-1).t, t),
    pinkArrival: smooth(arrival.start, beauty.start, t),
    bloom: smooth(bella, beauty.end, t),
    departure,
  }
}

/** NDC framing, with radii measured against half the viewport height.
 * ringExtent bounds both the sphere and its tilted rings, keeping all geometry
 * below the lyric rectangle (x ±.6, y .15–.65) in every orientation.
 */
export function universeLayout(width, height) {
  const portrait = height > width
  const hero = portrait
    ? { x: .13, y: -.64, radius: .285, depth: 8.5, ringExtent: 1 }
    : { x: .42, y: -.51, radius: .30, depth: 8.5, ringExtent: 1 }
  return {
    planets: [
      hero,
      { x: portrait ? -.71 : -.62, y: -.30, radius: portrait ? .13 : .19, depth: 11, ringExtent: 1 },
      { x: portrait ? .74 : .86, y: -.20, radius: portrait ? .095 : .12, depth: 12, ringExtent: 1.55 },
      { x: portrait ? -.80 : -.88, y: portrait ? -.04 : .03, radius: .09, depth: 12, ringExtent: 1 },
    ],
    visitors: [{ x: -.83, y: .38 }, { x: .82, y: .52 }, { x: -.57, y: -.04 }],
    pinkFrom: { x: .88, y: -.04 },
    pinkTo: { x: hero.x - .025, y: hero.y + hero.radius * .83 },
  }
}

/** A virtual camera in the space scene, independent of the lyrics and garden. */
export function universeView(t,width,height,fov=55){
  if(!Number.isFinite(t)||t<=visitors.start)return {x:0,y:0,z:0,yaw:0,pitch:0}
  const hero=universeLayout(width,height).planets[0]
  const h=hero.depth*Math.tan(fov*Math.PI/360)
  const advance=smooth(visitors.start,beauty.start,t)
  const focus=smooth(beauty.start,hold.start,t)
  const retreat=1-smooth(exit.start,exit.start+1.35,t)
  return {
    x:hero.x*h*width/height*(.65*advance+.12*focus)*retreat,
    y:hero.y*h*.14*advance*retreat,
    z:-h*(.38*advance+.03*focus)*retreat,
    yaw:0,
    pitch:-.65*smooth(exit.start,exit.end,t),
  }
}
