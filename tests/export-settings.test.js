import test from 'node:test'
import assert from 'node:assert/strict'
import { exportSettings } from '../src/jardin/export-settings.js'

test('4K capture renders real 3840×2160 pixels without changing the desktop viewport',()=>{
 const s=exportSettings(new URLSearchParams('resolution=4k'))
 assert.deepEqual([s.width,s.height,s.viewportWidth,s.viewportHeight,s.dpr],[3840,2160,1920,1080,2])
 assert.equal(s.bitrate,100_000_000)
 assert.equal(s.codecLevel,'34')
})

test('Full HD and portrait retain their existing layout and render detail',()=>{
 const hd=exportSettings(new URLSearchParams())
 const phone=exportSettings(new URLSearchParams('format=vertical'))
 assert.deepEqual([hd.width,hd.height,hd.viewportWidth,hd.viewportHeight,hd.dpr],[1920,1080,1920,1080,1.75])
 assert.deepEqual([phone.width,phone.height,phone.viewportWidth,phone.viewportHeight,phone.dpr],[1080,1920,540,960,3.5])
})
