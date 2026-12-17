import test from 'node:test'
import assert from 'node:assert/strict'
import { videoForViewport, resumeVideoAt } from '../src/jardin/video-selection.js'
test('a horizontal-only release plays on desktop and on a phone in either orientation',()=>{
 const sources={horizontal:'https://example.com/horizontal.mp4'}
 for(const [w,h] of [[390,844],[844,390],[1920,1080]])assert.equal(videoForViewport(w,h,sources),sources.horizontal)
})
test('portrait switches to vertical only after a vertical video is available',()=>{
 const sources={horizontal:'https://example.com/horizontal.mp4',vertical:'https://example.com/vertical.mp4'}
 assert.equal(videoForViewport(390,844,sources),sources.vertical)
 assert.equal(videoForViewport(844,390,sources),sources.horizontal)
 assert.equal(videoForViewport(1920,1080,sources),sources.horizontal)
})
test('orientation change restores the exact time and playing state once metadata loads',async()=>{
 const video={duration:145.92,currentTime:0,play:async()=>{video.played=true},pause:()=>{video.paused=true}}
 await resumeVideoAt(video,{time:103.5,playing:true})
 assert.equal(video.currentTime,103.5);assert.equal(video.played,true)
 await resumeVideoAt(video,{time:999,playing:false})
 assert.equal(video.currentTime,145.92);assert.equal(video.paused,true)
})
