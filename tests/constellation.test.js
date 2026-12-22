import test from 'node:test'
import assert from 'node:assert/strict'
import { LYRICS } from '../src/jardin/lyrics.js'
import { constellationAt, constellationLayout } from '../src/jardin/constellation.js'

const cues=LYRICS.filter(line=>line.text.includes('conectados uno y otro'))
const word=(line,text)=>line.words.find(w=>w.text===text).t

test('constellation follows all three sung phrases and stays absent between them',()=>{
 assert.equal(cues.length,3)
 for(const line of cues)assert.ok(constellationAt(word(line,'conectados')+.3).opacity>.9)
 for(const t of [0,45,68,100,120,145.9])assert.equal(constellationAt(t),null)
})
test('the connecting lines grow slowly from conectados through both replies',()=>{
 for(const line of cues){
  const start=word(line,'conectados'),end=word(line,'otro')+1.35
  assert.equal(constellationAt(start-.01).connection,0)
  assert.ok(constellationAt((start+end)/2).connection>.4)
  assert.ok(constellationAt((start+end)/2).connection<.6)
  assert.ok(constellationAt(word(line,'uno')).connection<.5)
  assert.ok(constellationAt(word(line,'otro')).connection<.85)
  assert.equal(constellationAt(end+.01).connection,1)
 }
})
test('gold and rose stars answer separately on uno and otro',()=>{
 for(const line of cues){
  const one=constellationAt(word(line,'uno')+.22)
  const other=constellationAt(word(line,'otro')+.22)
  assert.ok(one.one>.95&&one.other===0)
  assert.ok(other.other>.95&&other.one<.35)
 }
})
test('lines fade first, leave faint stars, and then disappear completely',()=>{
 for(const line of cues){
  const tail=constellationAt(line.end+1.1)
  assert.equal(tail.lineOpacity,0)
  assert.ok(tail.pointsOpacity>0&&tail.pointsOpacity<.7)
  assert.equal(constellationAt(line.end+2.5),null)
 }
})
test('pause, reverse seeking and replay restore the same constellation',()=>{
 const t=word(cues[1],'conectados')+.45
 const state=constellationAt(t)
 assert.ok(state)
 constellationAt(140)
 constellationAt(0)
 assert.deepEqual(constellationAt(t),state)
 assert.deepEqual(constellationAt(t),state)
})
test('the constellation stays above the lyrics and clear of the header in both phone orientations and desktop',()=>{
 for(const [w,h] of [[320,568],[390,844],[844,390],[740,320],[1280,720],[1920,1080]]){
  const nodes=constellationLayout(w,h)
  assert.equal(nodes.length,8)
  for(const {x,y} of nodes){
   assert.ok(Math.abs(x)<=.72)
   assert.ok(y>=.59)
   assert.ok((1-y)*h/2>=20)
   if((x+1)*w/2>w-170)assert.ok((1-y)*h/2>=64-1e-9)
  }
  assert.ok(nodes[0].x<0&&nodes.at(-1).x>0)
 }
})

test('the middle of the desktop canopy clears the ascenders of two-row lyrics',()=>{
 const nodes=constellationLayout(1280,720)
 for(const i of [2,3,4,5])assert.ok(nodes[i].y>=.76)
})
