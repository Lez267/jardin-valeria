import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'

// Bundle the real browser controller/store; only browser media/network APIs are simulated.
const bundle = await build({stdin:{contents:'export * from "./src/jardin/music.js"; export {useValley} from "./src/store.js";',resolveDir:process.cwd()}, bundle:true, write:false, platform:'node', format:'esm'})
const url = 'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64')
let sequence = 0
class BrowserAudio extends EventTarget {
  static instances = []
  constructor() { super(); this.currentTime=0; this.duration=145.92; this.readyState=0; this.paused=true; BrowserAudio.instances.push(this) }
  load() {}
  play() { if (this.failPlay) return Promise.reject(new Error('Playback denied')); this.paused=false; return Promise.resolve() }
  pause() { this.paused=true }
}
async function fixture() {
  BrowserAudio.instances=[]
  globalThis.Audio=BrowserAudio
  globalThis.fetch=async () => ({ok:true, headers:new Headers({'content-type':'audio/mpeg'}), blob:async () => new Blob(['audio'], {type:'audio/mpeg'})})
  const mod = await import(url + '#test' + sequence++)
  return mod
}
async function audioLoaded(mod) {
  await mod.initAutoAudio()
  const audio=BrowserAudio.instances[0]
  audio.readyState=4
  audio.dispatchEvent(new Event('canplaythrough'))
  return audio
}

test('start and keyboard seeking cannot bypass initial loading', async () => {
  const mod=await fixture()
  await mod.playSong()
  mod.seekSong(30)
  assert.equal(mod.useValley.getState().started,false)
  assert.equal(mod.songLive.t,0)
})

test('download alone does not enable start before audio can play', async () => {
  const mod=await fixture()
  await mod.initAutoAudio()
  mod.useValley.setState({sceneReady:true,fontsReady:true})
  await mod.playSong()
  assert.equal(mod.useValley.getState().audioStatus,'loading')
  assert.equal(mod.useValley.getState().started,false)
})

test('scene and fonts must both be ready even when audio is ready', async () => {
  const mod=await fixture()
  await audioLoaded(mod)
  mod.useValley.setState({sceneReady:true,fontsReady:false})
  await mod.playSong()
  assert.equal(mod.useValley.getState().started,false)
  mod.useValley.setState({fontsReady:true,sceneReady:false})
  await mod.playSong()
  assert.equal(mod.useValley.getState().started,false)
})

test('ready resources allow playback; pause stops the journey clock', async () => {
  const mod=await fixture()
  await audioLoaded(mod)
  mod.useValley.setState({sceneReady:true,fontsReady:true})
  await mod.playSong()
  assert.equal(mod.useValley.getState().started,true)
  assert.equal(mod.songLive.playing,true)
  mod.pauseSong()
  const previous=mod.songLive.t
  mod.tickSong(0.05)
  assert.equal(mod.songLive.t,previous)
})

test('rejected playback reports the problem and permits another start', async () => {
  const mod=await fixture()
  const audio=await audioLoaded(mod)
  mod.useValley.setState({sceneReady:true,fontsReady:true})
  audio.failPlay=true
  await mod.playSong()
  assert.equal(mod.songLive.playing,false)
  assert.equal(mod.useValley.getState().started,false)
  assert.ok(mod.useValley.getState().playbackError)
  audio.failPlay=false
  await mod.playSong()
  assert.equal(mod.songLive.playing,true)
  assert.equal(mod.useValley.getState().playbackError,'')
})

test('failed audio download is visible and can be retried', async () => {
  const mod=await fixture()
  globalThis.fetch=async () => ({ok:false,status:404})
  await mod.initAutoAudio()
  assert.equal(mod.useValley.getState().audioStatus,'error')
  assert.ok(mod.useValley.getState().audioError)
  globalThis.fetch=async () => ({ok:true,blob:async () => new Blob(['audio'])})
  await audioLoaded(mod)
  assert.equal(mod.useValley.getState().audioStatus,'ready')
  assert.equal(mod.useValley.getState().audioError,'')
})

test('buffering audio does not silently advance the visual clock', async () => {
  const mod=await fixture()
  const audio=await audioLoaded(mod)
  mod.useValley.setState({sceneReady:true,fontsReady:true})
  await mod.playSong()
  audio.readyState=1
  mod.tickSong(0.05)
  assert.equal(mod.songLive.t,0)
})
