import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { build } from 'esbuild'

test('audio failure after starting stays visible with a retry that preserves position', async () => {
  await mkdir('work',{recursive:true})
  const dir=await mkdtemp(join(process.cwd(),'work/recovery-'))
  try {
    const output=await build({stdin:{contents:`export * from './src/jardin/music.js'; export {useValley} from './src/store.js'; import React from 'react'; import {renderToStaticMarkup} from 'react-dom/server'; import PlaybackStatus from './src/ui/PlaybackStatus.jsx'; export const renderStatus=(state)=>renderToStaticMarkup(React.createElement(PlaybackStatus,state));`,resolveDir:process.cwd()},bundle:true,packages:'external',platform:'node',format:'esm',jsx:'automatic',write:false})
    const file=join(dir,'controller.mjs')
    await writeFile(file,output.outputFiles[0].text)
    let audio
    globalThis.Audio=class extends EventTarget {
      constructor(){super();audio=this;this.paused=true;this.readyState=4;this.duration=145.92;this.currentTime=0}
      load(){}
      play(){this.paused=false;return Promise.resolve()}
      pause(){this.paused=true}
    }
    globalThis.fetch=async()=>({ok:true,blob:async()=>new Blob(['audio'])})
    const mod=await import(pathToFileURL(file))
    await mod.initAutoAudio()
    audio.dispatchEvent(new Event('canplay'))
    mod.useValley.setState({sceneReady:true,fontsReady:true})
    await mod.playSong()
    mod.seekSong(103)
    audio.dispatchEvent(new Event('error'))
    assert.equal(mod.useValley.getState().started,true)
    const html=mod.renderStatus(mod.useValley.getState())
    assert.match(html,/role="alert"/)
    assert.ok(html.includes(mod.useValley.getState().audioError))
    assert.match(html,/Volver a cargar/)
    await mod.initAutoAudio()
    audio.dispatchEvent(new Event('canplay'))
    await mod.playSong()
    assert.equal(mod.songLive.t,103)
    assert.equal(audio.currentTime,103)
    assert.equal(mod.songLive.playing,true)
  } finally {
    await rm(dir,{recursive:true,force:true})
  }
})
