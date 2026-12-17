export function renderProfile(quality, devicePixelRatio, optimized = false) {
  const cap = quality === 'low' ? 1.15 : quality === 'medium' ? 1.45 : 1.75
  const baseline = Math.min(Math.max(1, devicePixelRatio || 1), cap)
  const scale = optimized ? 0.85 : 1
  return {dpr: baseline * scale, multisampling: optimized ? 2 : 4, particleScale: scale}
}

export function applyParticleScale(scene, scale, originals) {
  scene.traverse((object) => {
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    for (const material of materials) {
      const px = material?.uniforms?.uPx
      if (!px) continue
      if (!originals.has(px)) originals.set(px, px.value)
      px.value = originals.get(px) * scale
    }
  })
}
