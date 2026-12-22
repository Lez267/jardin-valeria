import test from 'node:test'
import assert from 'node:assert/strict'
import { LYRICS } from '../src/jardin/lyrics.js'
import { universeAt, universeLayout } from '../src/jardin/universe.js'

const startIndex = LYRICS.findIndex(line => line.cue === 'universe')
const [entry, visitors, arrival, beauty, hold, exit] = LYRICS.slice(startIndex, startIndex + 6)
const bella = beauty.words.find(word => word.text === 'bella').t

test('universe enters only on En mi universo and returns fully during the following phrase', () => {
  for (const t of [0, entry.start - .001, exit.end, 100, NaN, Infinity]) assert.equal(universeAt(t), null)
  assert.equal(universeAt(entry.start).opacity, 0)
  assert.equal(universeAt(entry.start).lift, 0)
  const middle = universeAt((entry.start + visitors.start) / 2)
  assert.ok(middle.opacity > .4 && middle.opacity < .6)
  assert.ok(middle.lift > .4 && middle.lift < .6)
  assert.equal(universeAt(visitors.start).opacity, 1)
  assert.equal(universeAt(hold.start + 1).opacity, 1)
  assert.equal(universeAt(exit.start).departure, 0)
  const returning = universeAt((exit.start + 1.35 + exit.end) / 2)
  assert.ok(returning.opacity > .4 && returning.opacity < .6)
  assert.ok(universeAt((exit.start+exit.end)/2).lift > .4 && universeAt((exit.start+exit.end)/2).lift < .6)
  assert.ok(universeAt(exit.end - .001).opacity < 1e-5)
})

test('only a few distant visitors appear before the individual pink light approaches', () => {
  assert.equal(universeAt(visitors.start).visitors, 0)
  assert.equal(universeAt(visitors.start).pinkOpacity, 0)
  assert.equal(universeAt(arrival.start).visitors, 1)
  assert.equal(universeAt(arrival.start).pinkArrival, 0)
  assert.equal(universeAt(arrival.start).pinkOpacity, 0)
  const halfway = universeAt((arrival.start + beauty.start) / 2)
  assert.ok(halfway.pinkOpacity > .9)
  assert.ok(halfway.pinkArrival > .4 && halfway.pinkArrival < .6)
  assert.equal(universeAt(beauty.start).pinkArrival, 1)
})

test('the little planet blooms on bella and holds its flower through Tú y nadie más', () => {
  assert.equal(universeAt(beauty.start).bloom, 0)
  assert.equal(universeAt(bella).bloom, 0)
  assert.ok(universeAt((bella + beauty.end) / 2).bloom > .4)
  assert.equal(universeAt(hold.start).bloom, 1)
  assert.equal(universeAt(exit.start).bloom, 1)
})

test('seeking backward, pausing and offline sampling reproduce all universe state', () => {
  const before = universeAt(70.2)
  universeAt(80.8)
  universeAt(0)
  assert.deepEqual(universeAt(70.2), before)
  assert.deepEqual(universeAt(70.2), before)
  for (let t = entry.start; t < exit.end; t += .071) {
    for (const value of Object.values(universeAt(t))) assert.ok(Number.isFinite(value) && value >= 0 && value <= 1)
  }
})

test('planets and rings leave the lyric rectangle clear in portrait, landscape and desktop', () => {
  for (const [width, height] of [[320,568], [390,844], [844,390], [740,320], [1280,720], [1920,1080]]) {
    const layout = universeLayout(width, height)
    assert.equal(layout.planets.length, 4)
    assert.equal(layout.visitors.length, 3)
    for (const planet of layout.planets) {
      const rx = planet.radius * planet.ringExtent * height / width
      const ry = planet.radius * planet.ringExtent
      assert.ok(planet.y + ry < .15 || planet.x - rx > .6 || planet.x + rx < -.6 || planet.y - ry > .65)
      assert.ok(planet.depth >= 6 && planet.depth <= 12)
      assert.ok(planet.radius > .08)
    }
    for (const point of [...layout.visitors, layout.pinkFrom, layout.pinkTo]) {
      assert.ok(point.y < .1 || point.y > .7 || Math.abs(point.x) > .7)
    }
    const hero = layout.planets[0]
    assert.ok(hero.y < -.35)
    assert.ok(hero.y + hero.radius > -.75)
    assert.ok(hero.y - hero.radius >= -1.01)
  }
})


test('planets enter after the garden is covered and leave before it returns', () => {
  assert.equal(universeAt(visitors.start).objectsOpacity,0)
  assert.ok(universeAt(visitors.start+1).objectsOpacity>.5)
  assert.equal(universeAt(exit.start+1.35).objectsOpacity,0)
  assert.equal(universeAt(exit.start+1.35).opacity,1)
  for(let t=entry.start;t<exit.end;t+=.019){
    const state=universeAt(t)
    if(state.objectsOpacity>0)assert.equal(state.opacity,1,`garden must be covered at ${t}`)
  }
})

test('the space camera travels toward the rose and then settles on the rose, deterministically', async () => {
 const {universeView}=await import('../src/jardin/universe.js')
 const atStart=universeView(visitors.start,1280,720)
 assert.deepEqual(atStart,{x:0,y:0,z:0,yaw:0,pitch:0})
 const nearRose=universeView(beauty.start,1280,720)
 assert.ok(nearRose.z < -1)
 assert.ok(nearRose.x > .7)
 assert.deepEqual(universeView(hold.start+.1,1280,720),universeView(exit.start-.1,1280,720))
 const state=universeView(70,390,844)
 universeView(80,390,844)
 assert.deepEqual(universeView(70,390,844),state)
})

test('the moving camera keeps planets, rings and the glass bell clear of the sung words', async () => {
 const THREE=await import('three')
 const {universeView}=await import('../src/jardin/universe.js')
 const tan=Math.tan(55*Math.PI/360)
 for(const [w,h] of [[320,568],[390,844],[844,390],[740,320],[1280,720],[1920,1080]]){
  const camera=new THREE.PerspectiveCamera(55,w/h,.1,100),layout=universeLayout(w,h)
  for(let t=visitors.start;t<exit.start;t+=.19){
   const view=universeView(t,w,h),state=universeAt(t)
   camera.position.set(view.x,view.y,view.z);camera.rotation.set(view.pitch,view.yaw,0);camera.updateMatrixWorld()
   const scale=.94+.06*state.progress
   for(const p of layout.planets){
    const world=new THREE.Vector3(p.x*p.depth*tan*w/h,p.y*p.depth*tan,-p.depth)
    const center=world.clone().project(camera),depth=-world.clone().applyMatrix4(camera.matrixWorldInverse).z
    const radius=p.radius*p.depth*tan*scale
    const ry=radius*p.ringExtent/((depth-radius)*tan),rx=ry*h/w
    assert.ok(center.y+ry<.15||center.y-ry>.65||center.x-rx>.6||center.x+rx<-.6,`planet in lyrics at ${w}×${h}, ${t}`)
   }
   const hero=layout.planets[0],r=hero.radius*hero.depth*tan*scale
   const top=new THREE.Vector3(hero.x*hero.depth*tan*w/h,hero.y*hero.depth*tan+r*1.79,-hero.depth).project(camera)
   assert.ok(top.y<.15||Math.abs(top.x)>.6,`bell in lyrics at ${w}×${h}, ${t}`)
  }
 }
})
