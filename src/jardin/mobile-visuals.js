import { isPhoneViewport } from './lyric-layout.js'

// Preserve the desktop profile, including high-DPI desktop displays.
// Phone point sprites use the canvas DPR, not the screen's larger native DPR.
export function mobileVisuals(width,height,devicePixelRatio=1,renderPixelRatio=1) {
 const mobile=isPhoneViewport(width,height)
 const fireworkScale=mobile?Math.min(1,(width/height)/(16/9)):1
 const lyricHeightScale=mobile?Math.min(1,height/860):1
 return {
  mobile,
  particleScale:mobile?renderPixelRatio/Math.min(devicePixelRatio,2):1,
  lyricGlow:mobile?.65:1,
  lyricSparkGlow:mobile?.38:1,
  lyricHeightScale,
  calligraphySparks:mobile?0:1,
  bloomIntensity:mobile?.18:.36,
  bloomRadius:mobile?.35:.55,
  fireworkScale,
  fireworkLift:5.2*(1-fireworkScale),
 }
}
