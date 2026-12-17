export function sampleFrame(sample, delta, hidden = false) {
  if (hidden || delta <= 0) return {elapsed:0,frames:0,fps:null}
  const elapsed=sample.elapsed+delta, frames=sample.frames+1
  return elapsed >= 2 ? {elapsed:0,frames:0,fps:Math.round(frames/elapsed)} : {elapsed,frames,fps:null}
}
