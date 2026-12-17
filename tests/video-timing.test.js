import test from 'node:test'
import assert from 'node:assert/strict'
import { videoTime, videoTimestamp, VIDEO_FRAMES, VIDEO_FPS } from '../src/jardin/video-timing.js'
test('full song has 8756 unique frames at 60 FPS',()=>{
 assert.equal(VIDEO_FPS,60);assert.equal(VIDEO_FRAMES,8756)
 assert.equal(videoTime(60),1)
 assert.ok(videoTime(8755)<145.92 && videoTime(8756)>=145.92)
})
test('microsecond timestamps align with song without accumulated rounding',()=>{
 assert.equal(videoTimestamp(0),0);assert.equal(videoTimestamp(1),16667)
 assert.equal(videoTimestamp(6000),100000000)
 assert.equal(videoTimestamp(8755),145916667)
})
