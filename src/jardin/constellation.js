import { LYRICS } from './lyrics.js'

const CUES = LYRICS.filter(line => line.text.includes('conectados uno y otro')).map(line => ({
 start: line.start,
 end: line.end,
 connect: line.words.find(word => word.text === 'conectados').t,
 one: line.words.find(word => word.text === 'uno').t,
 other: line.words.find(word => word.text === 'otro').t,
}))
const smooth = (from,to,t) => {
 const u=Math.max(0,Math.min(1,(t-from)/(to-from)))
 return u*u*(3-2*u)
}
const pulse = (word,t) => smooth(word-.04,word+.22,t)*(1-smooth(word+.22,word+.98,t))

/** Stateless song-time choreography: seeking and offline export need no reset. */
export function constellationAt(t) {
 const cue=CUES.find(cue=>t>=cue.start-.2&&t<cue.end+2.4)
 if(!cue)return null
 const appear=smooth(cue.start-.2,cue.connect+.15,t)
 return {
  elapsed:t-cue.start,
  entrance:smooth(cue.start-.2,cue.connect+.25,t),
  opacity:appear*(1-smooth(cue.end+.1,cue.end+1.1,t)),
  pointsOpacity:appear*.7*(1-smooth(cue.end+.45,cue.end+2.4,t)),
  lineOpacity:appear*(1-smooth(cue.end-.15,cue.end+.8,t)),
  connection:smooth(cue.connect,cue.other+1.35,t),
  one:pulse(cue.one,t),
  other:pulse(cue.other,t),
  oneWave:smooth(cue.one,cue.one+1.55,t),
  otherWave:smooth(cue.other,cue.other+1.55,t),
 }
}

// A little asymmetric arch, with the two lovers at its ends.
const NODES=[[-.68,0],[-.50,.72],[-.31,.93],[-.12,.74],[.13,1],[.34,.86],[.51,.64],[.68,0]]
export function constellationLayout(width,height) {
 const top=width/height>1.15?.87:Math.min(.79,1-128/height)
 return NODES.map(([x,up])=>({x,y:Math.min(.60+(top-.60)*up,(x+1)*width/2>width-170?1-128/height:1-40/height)}))
}
