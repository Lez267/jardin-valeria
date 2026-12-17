import test from 'node:test'
import assert from 'node:assert/strict'
import { renderProfile } from '../src/jardin/render-profile.js'

test('original preserves the exact previous quality caps and multisampling', () => {
  assert.deepEqual(renderProfile('high',2,false),{dpr:1.75,multisampling:4,particleScale:1})
  assert.deepEqual(renderProfile('medium',2,false),{dpr:1.45,multisampling:4,particleScale:1})
  assert.deepEqual(renderProfile('low',2,false),{dpr:1.15,multisampling:4,particleScale:1})
  assert.equal(renderProfile('high',1,false).dpr,1)
})

test('trial reduces render pixel work while keeping particle size compensated', () => {
  const profile=renderProfile('high',1,true)
  assert.equal(profile.dpr,0.85)
  assert.equal(profile.multisampling,2)
  assert.equal(profile.particleScale,0.85)
  assert.ok(profile.dpr ** 2 < 0.73)
})

test('switching back restores the original profile without accumulated scaling', () => {
  const baseline=renderProfile('high',2,false)
  renderProfile('high',2,true)
  renderProfile('low',1,true)
  assert.deepEqual(renderProfile('high',2,false),baseline)
})

test('repeated toggles restore shared particle uniforms without accumulating scale', async () => {
  const THREE = await import('three')
  const { applyParticleScale } = await import('../src/jardin/render-profile.js')
  const scene = new THREE.Scene()
  const shared = {value:2}
  const first = new THREE.ShaderMaterial({uniforms:{uPx:shared}})
  const second = new THREE.ShaderMaterial({uniforms:{uPx:shared}})
  scene.add(new THREE.Mesh(new THREE.BufferGeometry(),first),new THREE.Mesh(new THREE.BufferGeometry(),second))
  const originals = new WeakMap()
  applyParticleScale(scene,0.85,originals)
  assert.equal(shared.value,1.7)
  applyParticleScale(scene,0.85,originals)
  assert.equal(shared.value,1.7)
  applyParticleScale(scene,1,originals)
  assert.equal(shared.value,2)
  applyParticleScale(scene,0.85,originals)
  applyParticleScale(scene,1,originals)
  assert.equal(shared.value,2)
  first.dispose(); second.dispose()
  scene.children.forEach(mesh=>mesh.geometry.dispose())
})
