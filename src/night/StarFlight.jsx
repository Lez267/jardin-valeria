import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { songLive } from '../jardin/music'
import { starFlightAt, rocketPoint } from '../jardin/star-flight'

// Behind the lyrics, inside the existing depth-of-field focus range.
const DEPTH = 14
const MODEL_SCALE = DEPTH / 36
const TRAIL_COUNT = 64

function Rocket() {
  return <>
    <mesh>
      <capsuleGeometry args={[0.17, 0.66, 6, 16]} />
      <meshStandardMaterial color="#fff4e1" roughness={0.32} metalness={0.35} emissive="#f0d6bb" emissiveIntensity={1.2} />
    </mesh>
    <mesh position={[0, 0.61, 0]}>
      <coneGeometry args={[0.17, 0.35, 16]} />
      <meshStandardMaterial color="#dc8b9e" roughness={0.3} metalness={0.25} emissive="#b65c7c" emissiveIntensity={0.8} />
    </mesh>
    <mesh position={[0, 0.15, 0.16]} scale={[1, 1, 0.35]}>
      <sphereGeometry args={[0.105, 16, 12]} />
      <meshBasicMaterial color="#99ddea" toneMapped={false} />
    </mesh>
    {[0, 2.094, 4.189].map((angle) => <group key={angle} rotation={[0, angle, 0]}>
      <mesh position={[0.19, -0.37, 0]} rotation={[0, 0, -0.35]}>
        <coneGeometry args={[0.2, 0.46, 3]} />
        <meshStandardMaterial color="#c77491" metalness={0.25} roughness={0.38} emissive="#7a3955" emissiveIntensity={0.3} />
      </mesh>
    </group>)}
  </>
}

/** A small background flight driven solely by song time, including pause/seek/replay. */
export default function StarFlight() {
  const { camera, size } = useThree()
  const group = useRef(), rocket = useRef(), flame = useRef(), star = useRef(), halo = useRef(), trail = useRef()
  const resources = useMemo(() => {
    const shape = new THREE.Shape()
    for (let i = 0; i < 8; i++) {
      const angle = Math.PI / 2 + i * Math.PI / 4
      const radius = i % 2 === 0 ? 0.58 : 0.12
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius
      if (i === 0) shape.moveTo(x, y)
      else shape.lineTo(x, y)
    }
    shape.closePath()
    const starGeometry = new THREE.ShapeGeometry(shape)
    const positions = new Float32Array(TRAIL_COUNT * 3)
    const trailGeometry = new THREE.BufferGeometry()
    trailGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const haloMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: {value:0} },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'varying vec2 vUv; uniform float uOpacity; void main(){float d=length(vUv-0.5)*2.0;float a=pow(max(0.0,1.0-d),3.5)*uOpacity;gl_FragColor=vec4(vec3(1.0,0.72,0.3)*a*2.0,a);}',
    })
    return {starGeometry,trailGeometry,haloMaterial,positions}
  }, [])
  useEffect(() => () => {
    resources.starGeometry.dispose()
    resources.trailGeometry.dispose()
    resources.haloMaterial.dispose()
  }, [resources])

  useFrame(() => {
    const t = songLive.t
    const flight = starFlightAt(t)
    group.current.visible = !!flight
    if (!flight) return
    // Camera-local framing adapts to both phone orientations without touching the garden camera.
    group.current.position.copy(camera.position)
    group.current.quaternion.copy(camera.quaternion)
    const halfH = DEPTH * Math.tan(camera.fov * Math.PI / 360)
    const halfW = halfH * size.width / size.height
    const point = rocketPoint(flight.progress)
    const next = rocketPoint(Math.min(1, flight.progress + 0.005))
    const previous = rocketPoint(Math.max(0, flight.progress - 0.005))
    rocket.current.position.set(point.x * halfW, point.y * halfH, -DEPTH)
    rocket.current.rotation.set(0.12, 0.2, Math.atan2((next.y - previous.y) * halfH, (next.x - previous.x) * halfW) - Math.PI / 2)
    rocket.current.scale.setScalar(1.7 * MODEL_SCALE * flight.rocketOpacity * flight.opacity)
    flame.current.scale.y = 1 + 0.12 * Math.sin(t * 42)
    star.current.position.set(0.64 * halfW, 0.64 * halfH, -DEPTH)
    const twinkle = 1 + 0.07 * Math.sin(t * 5) + flight.arrival * 0.3
    star.current.scale.setScalar(twinkle * MODEL_SCALE)
    star.current.material.opacity = flight.opacity
    halo.current.position.copy(star.current.position)
    halo.current.scale.setScalar(MODEL_SCALE * (1 + flight.arrival * 0.5))
    resources.haloMaterial.uniforms.uOpacity.value = flight.opacity * (0.65 + flight.arrival * 0.35)
    for (let i = 0; i < TRAIL_COUNT; i++) {
      const u = Math.max(0, flight.progress - i * 0.0045)
      const p = rocketPoint(u)
      const scatter = Math.sin(i * 2.4 + t * 3) * 0.025 * MODEL_SCALE * i / TRAIL_COUNT
      resources.positions.set([p.x * halfW + scatter, p.y * halfH + scatter, -DEPTH + 0.03], i * 3)
    }
    resources.trailGeometry.attributes.position.needsUpdate = true
    trail.current.material.opacity = flight.opacity * flight.rocketOpacity * Math.min(1, flight.progress * 12) * 0.65
  })

  return <group ref={group} visible={false}>
    <mesh ref={star} geometry={resources.starGeometry}>
      <meshBasicMaterial color={new THREE.Color('#ffe2a1').multiplyScalar(2)} transparent depthWrite={false} toneMapped={false} />
    </mesh>
    <mesh ref={halo} material={resources.haloMaterial}>
      <planeGeometry args={[3.6,3.6]} />
    </mesh>
    <points ref={trail} geometry={resources.trailGeometry} frustumCulled={false}>
      <pointsMaterial color={new THREE.Color("#ffd99a").multiplyScalar(2)} size={0.11 * MODEL_SCALE} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
    <group ref={rocket}>
      <Rocket />
      <group ref={flame}>
        <mesh position={[0,-0.81,0]} rotation={[0,0,Math.PI]}>
          <coneGeometry args={[0.13,0.7,12]} />
          <meshBasicMaterial color={new THREE.Color("#ffb96b").multiplyScalar(2)} transparent opacity={0.75} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh position={[0,-0.71,0.01]} rotation={[0,0,Math.PI]}>
          <coneGeometry args={[0.07,0.48,12]} />
          <meshBasicMaterial color={new THREE.Color("#fff0cd").multiplyScalar(2)} toneMapped={false} />
        </mesh>
      </group>
    </group>
  </group>
}
