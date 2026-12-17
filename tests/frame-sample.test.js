import test from 'node:test'
import assert from 'node:assert/strict'
import { sampleFrame } from '../src/jardin/frame-sample.js'

test('a visible long stall counts against the observed FPS', () => {
  assert.deepEqual(sampleFrame({elapsed:1,frames:60},1.2),{elapsed:0,frames:0,fps:28})
})
test('hidden tabs reset sampling instead of reporting background throttling', () => {
  assert.deepEqual(sampleFrame({elapsed:1,frames:60},10,true),{elapsed:0,frames:0,fps:null})
})
test('sampling resumes with a fresh window after reporting', () => {
  assert.deepEqual(sampleFrame({elapsed:1.98,frames:99},0.02),{elapsed:0,frames:0,fps:50})
  assert.deepEqual(sampleFrame({elapsed:0,frames:0},0.02),{elapsed:0.02,frames:1,fps:null})
})
