import test from 'node:test'
import assert from 'node:assert/strict'
import { videoForViewport, resumeVideoAt } from '../src/jardin/video-selection.js'
test('portrait phone uses vertical; landscape phone and desktop use horizontal',()=>{
 assert.match(videoForViewport(390,844),/vertical/)
 assert.match(videoForViewport(844,390),/horizontal/)
 assert.match(videoForViewport(1920,1080),/horizontal/)
})
test('orientation change restores the exact time and playing state once metadata loads',async()=>{
 const video={duration:145.92,currentTime:0,play:async()=>{video.played=true},pause:()=>{video.paused=true}}
 await resumeVideoAt(video,{time:103.5,playing:true})
 assert.equal(video.currentTime,103.5);assert.equal(video.played,true)
 await resumeVideoAt(video,{time:999,playing:false})
 assert.equal(video.currentTime,145.92);assert.equal(video.paused,true)
})
