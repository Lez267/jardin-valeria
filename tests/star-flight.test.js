import test from 'node:test'
import assert from 'node:assert/strict'
import { starFlightAt, rocketPoint } from '../src/jardin/star-flight.js'

test('flight is absent in the daytime chorus and between night choruses', () => {
  for (const t of [0,41.2,45,49,80,110,120,140]) assert.equal(starFlightAt(t),null)
})
test('star appears before the rocket launches on the sung night cues', () => {
  assert.equal(starFlightAt(99).progress,0)
  assert.ok(starFlightAt(99).opacity > 0.9)
  assert.ok(starFlightAt(103).progress > 0 && starFlightAt(103).progress < 1)
  assert.equal(starFlightAt(105.1).progress,1)
  assert.equal(starFlightAt(126).progress,0)
  assert.ok(starFlightAt(130).progress > 0 && starFlightAt(130).progress < 1)
  assert.equal(starFlightAt(132.29).progress,1)
})
test('flight is deterministic when pausing or seeking backwards', () => {
  const before=starFlightAt(103)
  starFlightAt(132)
  assert.deepEqual(starFlightAt(103),before)
  assert.deepEqual(starFlightAt(103),before)
})
test('rocket reaches the star along an arc below the central lyric area', () => {
  assert.deepEqual(rocketPoint(0),{x:-0.68,y:0.03})
  assert.deepEqual(rocketPoint(1),{x:0.64,y:0.64})
  const middle=rocketPoint(0.5)
  assert.ok(middle.y > 0 && middle.y < 0.2)
  for (const u of [0,0.25,0.5,0.75,1]) {
    const p=rocketPoint(u)
    assert.ok(p.y >= 0)
    assert.ok(Math.abs(p.x) <= 0.75 && Math.abs(p.y) <= 0.75)
  }
})
