import test from 'node:test'
import assert from 'node:assert/strict'
import { mobileVisuals } from '../src/jardin/mobile-visuals.js'

test('desktop keeps its original brightness, bloom and particle size at every quality', () => {
 for(const [w,h] of [[1024,768],[1280,720],[1440,900],[1920,1080]]) {
  for(const dpr of [1,1.15,1.45,1.75]) {
   assert.deepEqual(mobileVisuals(w,h,3,dpr),{mobile:false,particleScale:1,lyricGlow:1,lyricSparkGlow:1,lyricHeightScale:1,calligraphySparks:1,bloomIntensity:.36,bloomRadius:.55,fireworkScale:1,fireworkLift:0})
  }
 }
})

test('phone particles track the actual render resolution instead of the native high DPI', () => {
 for(const [w,h] of [[390,844],[844,390],[320,568]]) {
  for(const dpr of [1.15,1.45,1.75,1.15*.85]) {
   const profile=mobileVisuals(w,h,3,dpr)
   assert.equal(profile.mobile,true)
   assert.ok(Math.abs(2*profile.particleScale/dpr-1)<1e-10)
   assert.ok(profile.lyricGlow<1)
   assert.ok(profile.lyricSparkGlow<1)
   assert.ok(profile.lyricHeightScale<=1)
   assert.equal(profile.calligraphySparks,0)
   assert.ok(profile.bloomIntensity<.36)
  }
 }
 assert.ok(mobileVisuals(844,390,3,1.15).lyricHeightScale<.5)
})

test('portrait fireworks fit the same horizontal sky composition without stretching their depth', () => {
 const p=mobileVisuals(390,844,1,1)
 assert.ok(Math.abs(p.fireworkScale/(390/844)-1/(16/9))<1e-10)
 assert.equal(5.2*p.fireworkScale+p.fireworkLift,5.2)
 assert.equal(mobileVisuals(844,390,1,1).fireworkScale,1)
 assert.deepEqual(mobileVisuals(390,844,1,1),p)
})

test('classic lyric particles option restores original letter sparks on phones without affecting desktop', () => {
 const phoneClassic=mobileVisuals(844,390,3,1.15,{classicParticles:true})
 assert.equal(phoneClassic.mobile,true)
 assert.equal(phoneClassic.lyricSparkGlow,1)
 assert.equal(phoneClassic.lyricHeightScale,1)
 assert.equal(phoneClassic.calligraphySparks,1)
 assert.ok(phoneClassic.bloomIntensity<.36)
 assert.deepEqual(
  mobileVisuals(1280,720,2,1.45,{classicParticles:true}),
  mobileVisuals(1280,720,2,1.45,{classicParticles:false})
 )
})
