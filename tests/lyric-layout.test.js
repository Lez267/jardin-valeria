import test from 'node:test'
import assert from 'node:assert/strict'
import { lyricScale } from '../src/jardin/lyric-layout.js'

test('desktop retains the original lyric size', () => {
  for (const [width, height] of [[1280,720], [1440,900], [1920,1080], [1024,768]]) {
    assert.equal(lyricScale(width, height, 55), 1)
  }
})

test('full lyric width fits inside a portrait phone with breathing room', () => {
  for (const [width,height] of [[390,844], [320,568], [430,932]]) {
    const visibleWidth = 2 * 5.5 * Math.tan(55 * Math.PI / 360) * width / height
    assert.ok(4.85 * lyricScale(width,height,55) <= visibleWidth * 0.86 + 1e-10)
  }
})

test('landscape phone fits without enlarging the original lyrics', () => {
  assert.equal(lyricScale(844,390,55), 1)
  assert.ok(lyricScale(390,844,55) < lyricScale(844,390,55))
})
