import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { songLive } from '../jardin/music'
import { constellationAt, constellationLayout } from '../jardin/constellation'
import { isPhoneViewport } from '../jardin/lyric-layout'

const DEPTH=14
const GOLD=new THREE.Color('#ffe6b1')
const ROSE=new THREE.Color('#ffc2dc')
const starVertex=`
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
`
const starFragment=`
 varying vec2 vUv;
 uniform vec3 uColor;
 uniform float uOpacity,uEnergy,uWave;
 void main(){
  vec2 p=(vUv-.5)*2.0;
  float d=length(p);
  float core=exp(-d*d*150.0);
  float rayX=exp(-abs(p.y)*48.0)*pow(max(0.0,1.0-abs(p.x)),2.5);
  float rayY=exp(-abs(p.x)*48.0)*pow(max(0.0,1.0-abs(p.y)),2.5);
  float halo=exp(-d*d*9.0);
  float ringDistance=d-(.18+uWave*.58);
  float ring=exp(-ringDistance*ringDistance*1600.0)*sin(uWave*3.141593)*.16;
  float alpha=clamp(core+(rayX+rayY)*.26+halo*.065+ring,0.0,1.0)*uOpacity;
  if(alpha<.003)discard;
  vec3 color=mix(uColor,vec3(1.0),core*.5);
  gl_FragColor=vec4(color*uEnergy,alpha);
 }
`
const dustVertex=`
 attribute float aAlpha,aSize;
 attribute vec3 aColor;
 uniform float uDpr;
 varying float vAlpha;
 varying vec3 vColor;
 void main(){
  vAlpha=aAlpha;vColor=aColor;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  gl_PointSize=aSize*uDpr;
 }
`
const dustFragment=`
 varying float vAlpha;
 varying vec3 vColor;
 void main(){
  float d=length(gl_PointCoord-.5)*2.0;
  float a=exp(-d*d*6.0)*vAlpha;
  if(a<.003)discard;
  gl_FragColor=vec4(vColor*3.0,a);
 }
`
const smooth=(a,b,t)=>THREE.MathUtils.smoothstep(t,a,b)

function makeStar(geometry,color){
 const material=new THREE.ShaderMaterial({
  transparent:true,depthWrite:true,depthTest:false,toneMapped:false,
  blending:THREE.AdditiveBlending,
  uniforms:{uColor:{value:color},uOpacity:{value:0},uEnergy:{value:3.2},uWave:{value:0}},
  vertexShader:starVertex,fragmentShader:starFragment,
 })
 const star=new THREE.Mesh(geometry,material)
 star.renderOrder=12
 star.frustumCulled=false
 return star
}

/** A slow light thread, answering stars and a small drifting trail; no separate clock. */
export default function ConnectedConstellation(){
 const {camera,size,gl}=useThree()
 const anchor=useRef()
 const nodes=useMemo(()=>constellationLayout(size.width,size.height),[size.width,size.height])
 const resources=useMemo(()=>{
  const group=new THREE.Group()
  const geometry=new THREE.PlaneGeometry(1,1)
  const stars=Array.from({length:8},(_,i)=>makeStar(geometry,GOLD.clone().lerp(ROSE,i/7)))
  const lines=Array.from({length:7},(_,i)=>{
   const lineGeometry=new THREE.BufferGeometry()
   lineGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3))
   const material=new THREE.LineBasicMaterial({
    color:GOLD.clone().lerp(ROSE,(i+.5)/7).multiplyScalar(3.5),
    transparent:true,opacity:0,depthWrite:true,depthTest:false,toneMapped:false,
    blending:THREE.AdditiveBlending,
   })
   const line=new THREE.Line(lineGeometry,material)
   line.renderOrder=11
   line.frustumCulled=false
   return line
  })
  const guide=makeStar(geometry,new THREE.Color('#fff0d4'))
  const dustGeometry=new THREE.BufferGeometry()
  dustGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(40*3),3))
  dustGeometry.setAttribute('aAlpha',new THREE.BufferAttribute(new Float32Array(40),1))
  dustGeometry.setAttribute('aSize',new THREE.BufferAttribute(new Float32Array(40),1))
  const colors=new Float32Array(40*3)
  for(let i=0;i<40;i++)GOLD.clone().lerp(ROSE,i/39).toArray(colors,i*3)
  dustGeometry.setAttribute('aColor',new THREE.BufferAttribute(colors,3))
  const dustMaterial=new THREE.ShaderMaterial({
   transparent:true,depthWrite:false,depthTest:false,toneMapped:false,
   blending:THREE.AdditiveBlending,uniforms:{uDpr:{value:1}},
   vertexShader:dustVertex,fragmentShader:dustFragment,
  })
  const dust=new THREE.Points(dustGeometry,dustMaterial)
  dust.renderOrder=12;dust.frustumCulled=false
  group.add(...lines,...stars,guide,dust)
  return {group,geometry,stars,lines,guide,dust}
 },[])
 useEffect(()=>()=>{
  resources.geometry.dispose()
  for(const star of [...resources.stars,resources.guide])star.material.dispose()
  for(const line of resources.lines){line.geometry.dispose();line.material.dispose()}
  resources.dust.geometry.dispose();resources.dust.material.dispose()
 },[resources])

 useFrame(()=>{
  const t=songLive.t,state=constellationAt(t)
  anchor.current.visible=!!state
  if(!state)return
  anchor.current.position.copy(camera.position)
  anchor.current.quaternion.copy(camera.quaternion)
  const halfH=DEPTH*Math.tan(camera.fov*Math.PI/360)
  const halfW=halfH*size.width/size.height
  const pixel=2*halfH/size.height
  const phone=isPhoneViewport(size.width,size.height)
  for(let i=0;i<8;i++){
   const star=resources.stars[i],major=i===0||i===7
   const pulse=i===0?state.one:i===7?state.other:0
   const twinkle=.92+.08*Math.sin(t*1.35+i*1.7)
   const drift=1-state.entrance
   star.position.set((nodes[i].x+Math.sign(nodes[i].x)*drift*.10)*halfW,(nodes[i].y-drift*.07)*halfH,-DEPTH)
   star.scale.setScalar(pixel*(major?(phone?46:56):(phone?13:16))*(1+pulse*.35))
   const reveal=major?1:smooth(.1+i*.13,1+i*.13,state.elapsed)
   star.material.uniforms.uOpacity.value=(major?Math.max(state.opacity,state.pointsOpacity*.28):state.pointsOpacity)*twinkle*reveal
   star.material.uniforms.uEnergy.value=(major?(phone?3.2:3.6):2.8)*(1+pulse*.18)
   star.material.uniforms.uWave.value=i===0?state.oneWave:i===7?state.otherWave:0
  }
  for(let i=0;i<7;i++){
   const line=resources.lines[i],amount=Math.max(0,Math.min(1,state.connection*7-i))
   line.visible=amount>0&&state.lineOpacity>.001
   const from=resources.stars[i].position,to=resources.stars[i+1].position
   const positions=line.geometry.attributes.position
   positions.setXYZ(0,from.x,from.y,-DEPTH)
   positions.setXYZ(1,from.x+(to.x-from.x)*amount,from.y+(to.y-from.y)*amount,-DEPTH)
   positions.needsUpdate=true
   line.material.opacity=state.lineOpacity*(phone?.43:.48)
  }
  const step=Math.min(6,Math.floor(state.connection*7)),u=state.connection*7-step
  const from=resources.stars[step].position,to=resources.stars[step+1].position
  resources.guide.position.set(from.x+(to.x-from.x)*u,from.y+(to.y-from.y)*u,-DEPTH+.01)
  resources.guide.scale.setScalar(pixel*(phone?15:18))
  resources.guide.material.uniforms.uOpacity.value=Math.sin(state.connection*Math.PI)*state.lineOpacity*.8
  const attrs=resources.dust.geometry.attributes
  for(let i=0;i<40;i++){
   if(i<16){
    const progress=Math.max(0,state.connection-i*.0045)
    const edge=Math.min(6,Math.floor(progress*7)),v=progress*7-edge
    const a=resources.stars[edge].position,b=resources.stars[edge+1].position
    attrs.position.setXYZ(i,a.x+(b.x-a.x)*v,a.y+(b.y-a.y)*v-Math.sin(i*.8+t)*pixel*i*.08,-DEPTH+.02)
    attrs.aAlpha.setX(i,Math.sin(state.connection*Math.PI)*state.lineOpacity*(1-i/16)*.6)
    attrs.aSize.setX(i,3.5*(1-i/24))
   }else{
    const n=i-16,owner=n<12?0:7,angle=n*2.39996+t*.12
    const r=pixel*(13+(n%12)*2.5),star=resources.stars[owner].position
    attrs.position.setXYZ(i,star.x+Math.cos(angle)*r,star.y+Math.sin(angle)*r*.6,-DEPTH+.02)
    attrs.aAlpha.setX(i,state.pointsOpacity*(.12+.18*(.5+.5*Math.sin(n*1.7+t*.7))))
    attrs.aSize.setX(i,1.3+(n%3)*.45)
   }
  }
  attrs.position.needsUpdate=true;attrs.aAlpha.needsUpdate=true;attrs.aSize.needsUpdate=true
  resources.dust.material.uniforms.uDpr.value=gl.getPixelRatio()
 })
 return <group ref={anchor} visible={false}><primitive object={resources.group} dispose={null}/></group>
}
