import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { isPhoneViewport } from '../jardin/lyric-layout'
import { songLive } from '../jardin/music'
import { universeAt, universeLayout, universeView } from '../jardin/universe'
import { NIGHT_TINT, tod } from './tod'
import ROSES from './daynight-atlas.json'
import { universeSkyFragment } from './universe-sky'
import { planetVertex, planetFragment, atmosphereFragment, ringFragment, flowerFragment, rosePhotoFragment } from './universe-materials'

const BACK_DEPTH=13
const vertex=`
 varying vec2 vUv;
 varying vec3 vNormal;
 void main(){vUv=uv;vNormal=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`
const lightFragment=`
 varying vec2 vUv;
 uniform vec3 uColor,uTint;
 uniform float uOpacity,uNight;
 void main(){
  float d=length((vUv-.5)*2.);
  float alpha=(exp(-d*d*100.)+exp(-d*d*7.)*.16)*uOpacity;
  if(alpha<.002)discard;
  gl_FragColor=vec4(mix(uColor,min(uColor/uTint,vec3(1.5)),uNight),alpha);
 }
`
const glassFragment=`
 varying vec3 vNormal,vView;
 uniform float uOpacity;
 void main(){
  vec3 n=normalize(vNormal),v=normalize(vView);
  float rim=pow(1.-clamp(abs(dot(n,v)),0.,1.),4.);
  float reflection=pow(max(dot(reflect(-normalize(vec3(-.5,.8,1.)),n),v),0.),42.);
  float alpha=(.007+rim*.15+reflection*.10)*uOpacity;
  gl_FragColor=vec4(vec3(.42,.58,.72),alpha);
 }
`
const COLOR=value=>new THREE.Color(...value)
const SURFACES=[3,0,1,2] // tiny asteroid, Earth, Saturn, Mars
function material(fragmentShader,uniforms={},vertexShader=vertex){
 return new THREE.ShaderMaterial({
  vertexShader,fragmentShader,transparent:true,depthWrite:false,depthTest:false,
  fog:false,toneMapped:false,side:THREE.FrontSide,
  uniforms:{uOpacity:{value:0},uNight:tod.uNight,uTint:{value:NIGHT_TINT},...uniforms},
 })
}
function mesh(geometry,mat,order){
 const object=new THREE.Mesh(geometry,mat)
 object.renderOrder=order;object.frustumCulled=false
 return object
}

/** Camera-local planets and the little protected rose; all motion follows the song. */
export default function UniversePassage(){
 const {camera,size,gl}=useThree()
 const anchor=useRef()
 const layout=useMemo(()=>universeLayout(size.width,size.height),[size.width,size.height])
 const maps=useLoader(THREE.TextureLoader,[
  '/universe/2k_moon.jpg','/universe/2k_earth_daymap.jpg',
  '/universe/2k_saturn.jpg','/universe/2k_mars.jpg','/universe/2k_earth_clouds.jpg',
 ])
 const roseAtlas=useLoader(THREE.TextureLoader,'/night/daynight-atlas.png')
 const resources=useMemo(()=>{
  for(const texture of maps){texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4}
  const group=new THREE.Group(),objects=new THREE.Group()
  const viewMatrix=new THREE.Matrix4(),viewPosition=new THREE.Vector3(),viewRotation=new THREE.Quaternion(),viewEuler=new THREE.Euler(),unit=new THREE.Vector3(1,1,1)
  const plane=new THREE.PlaneGeometry(1,1),sphere=new THREE.SphereGeometry(1,48,32)
  const ringFront=new THREE.RingGeometry(1.12,1.55,96,1,0,Math.PI)
  const ringBack=new THREE.RingGeometry(1.12,1.55,96,1,Math.PI,Math.PI)
  const background=mesh(plane,material(universeSkyFragment,{uMobile:{value:0},uTime:{value:0},uAspect:{value:1},uReturn:{value:0},uTilt:{value:0}}),4)
  group.add(background,objects)
  const starsGeometry=new THREE.BufferGeometry(),starPositions=new Float32Array(240*3)
  for(let i=0;i<240;i++){
   // Golden-angle distribution: no random state changes on seek or export.
   const angle=i*2.399963,r=1.5+((i*37)%101)/101*21
   starPositions.set([Math.cos(angle)*r,Math.sin(angle)*r*.7,-6-((i*53)%197)/197*38],i*3)
  }
  starsGeometry.setAttribute('position',new THREE.BufferAttribute(starPositions,3))
  const starsMaterial=new THREE.ShaderMaterial({
   transparent:true,depthWrite:false,depthTest:true,toneMapped:false,blending:THREE.AdditiveBlending,
   uniforms:{uOpacity:{value:0},uDpr:{value:1}},
   vertexShader:`uniform float uDpr;varying float vFade;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vFade=clamp((-p.z-3.)/8.,0.,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(24./max(-p.z,1.),.65,3.)*uDpr;}`,
   fragmentShader:`uniform float uOpacity;varying float vFade;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*7.)*uOpacity*vFade;if(a<.002)discard;gl_FragColor=vec4(vec3(1.25,1.4,1.65),a);}`,
  })
  const stars=new THREE.Points(starsGeometry,starsMaterial);stars.frustumCulled=false;stars.renderOrder=8
  objects.add(stars)
  const planets=SURFACES.map((surface,i)=>{
   const body=mesh(sphere,material(planetFragment,{
    uMap:{value:maps[i]},uCloudMap:{value:maps[4]},uSurface:{value:surface},uTime:{value:0},
   },planetVertex),6)
   body.material.depthWrite=true
   body.material.depthTest=true
   const atmosphere=mesh(sphere,material(atmosphereFragment,{uColor:{value:COLOR([.08,.18,.32])}},planetVertex),6.5)
   atmosphere.visible=i===1
   atmosphere.material.depthTest=true
   const ringMaterial=material(ringFragment,{uColor:{value:COLOR([.24,.21,.15])}})
   ringMaterial.side=THREE.DoubleSide
   ringMaterial.depthTest=true
   const rings=new THREE.Group()
   rings.add(mesh(ringBack,ringMaterial,5),mesh(ringFront,ringMaterial,7))
   rings.rotation.set(1.10,0,-.23,'ZXY')
   rings.visible=i===2
   objects.add(body,atmosphere,rings)
   return {body,atmosphere,rings,ringMaterial}
  })
  const visitors=Array.from({length:3},()=>{
   const light=mesh(plane,material(lightFragment,{uColor:{value:COLOR([.20,.23,.30])}}),8)
   objects.add(light);return light
  })
  const pink=mesh(plane,material(lightFragment,{uColor:{value:COLOR([.30,.10,.17])}}),8)
  objects.add(pink)

  // Reuse the garden's natural red rose, on a slightly bowed card: the same
  // texture and petal detail the viewer has already seen among the flowers.
  const roseGeometry=new THREE.PlaneGeometry(ROSES.rose.aspect*.70,.70,12,16)
  const positions=roseGeometry.attributes.position
  for(let i=0;i<positions.count;i++)positions.setZ(i,.035*(1-Math.pow(positions.getX(i)/(.35*ROSES.rose.aspect),2)))
  roseGeometry.translate(0,.35,0)
  const rect=ROSES.rose.day
  const rose=mesh(roseGeometry,material(rosePhotoFragment,{
   uMap:{value:roseAtlas},uRect:{value:new THREE.Vector4(rect.u0,1-rect.v1,rect.u1-rect.u0,rect.v1-rect.v0)},
  }),10)
  rose.material.depthWrite=true
  rose.material.depthTest=true
  const flower=new THREE.Group();flower.add(rose)
  objects.add(flower)

  // A restrained glass bell and its base make the Little Prince reference read
  // clearly without adding a character or a second flower.
  const profile=[new THREE.Vector2(.355,0),new THREE.Vector2(.355,.43)]
  for(let i=1;i<=16;i++){
   const angle=i/16*Math.PI/2
   profile.push(new THREE.Vector2(.355*Math.cos(angle),.43+.355*Math.sin(angle)))
  }
  const domeGeometry=new THREE.LatheGeometry(profile,48)
  const dome=mesh(domeGeometry,material(glassFragment,{},planetVertex),11)
  dome.material.depthTest=true
  const baseGeometry=new THREE.CylinderGeometry(.37,.34,.10,48)
  const stoneMaterial=material(flowerFragment,{
   uColor:{value:COLOR([.065,.055,.04])},uSecond:{value:COLOR([.15,.13,.09])},
  },planetVertex)
  stoneMaterial.depthTest=true;stoneMaterial.depthWrite=true
  const base=mesh(baseGeometry,stoneMaterial,9)
  base.position.y=-.05
  const bell=new THREE.Group();bell.add(dome,base);objects.add(bell)
  const coneGeometry=new THREE.ConeGeometry(.13,.17,24,1,true)
  const craterGeometry=new THREE.TorusGeometry(.045,.012,8,24)
  const volcanoes=[-1,1].map(sign=>{
   const mountain=new THREE.Group()
   const cone=mesh(coneGeometry,stoneMaterial,8)
   const crater=mesh(craterGeometry,stoneMaterial,8)
   crater.rotation.x=Math.PI/2;crater.position.y=.075
   mountain.add(cone,crater);objects.add(mountain)
   return {mountain,sign}
  })
  const moon=mesh(sphere,material(planetFragment,{
   uMap:{value:maps[0]},uCloudMap:{value:maps[4]},uSurface:{value:3},uTime:{value:0},
  },planetVertex),7.5)
  moon.material.depthWrite=true;moon.material.depthTest=true;objects.add(moon)
  return {group,objects,background,planets,visitors,pink,flower,rose,bell,dome,stoneMaterial,volcanoes,moon,stars,
   viewMatrix,viewPosition,viewRotation,viewEuler,unit,
   geometries:[plane,sphere,ringFront,ringBack,roseGeometry,domeGeometry,baseGeometry,coneGeometry,craterGeometry,starsGeometry]}
 },[maps,roseAtlas])
 useEffect(()=>()=>{
  for(const geometry of resources.geometries)geometry.dispose()
  const materials=new Set()
  resources.group.traverse(object=>{if(object.material)materials.add(object.material)})
  for(const mat of materials)mat.dispose()
  // Textures belong to useLoader's shared cache (the rose atlas is used by the garden).
 },[resources])
 useFrame(()=>{
  const t=songLive.t,state=universeAt(t)
  anchor.current.visible=!!state&&state.opacity>.0001
  if(!state||state.opacity<=.0001)return
  anchor.current.position.copy(camera.position);anchor.current.quaternion.copy(camera.quaternion)
  const tan=Math.tan(camera.fov*Math.PI/360),aspect=size.width/size.height
  const backH=BACK_DEPTH*tan,alpha=state.objectsOpacity
  resources.background.position.set(0,0,-BACK_DEPTH)
  resources.background.scale.set(backH*aspect*2.02,backH*2.02,1)
  resources.background.material.uniforms.uOpacity.value=state.entryOpacity
  resources.background.material.uniforms.uReturn.value=state.returnVeil
  resources.background.material.uniforms.uTilt.value=state.departure
  resources.background.material.uniforms.uTime.value=t
  resources.background.material.uniforms.uAspect.value=aspect
  resources.background.material.uniforms.uMobile.value=isPhoneViewport(size.width,size.height)?1:0
  resources.objects.visible=alpha>.0001
  if(alpha<=.0001)return
  const view=universeView(t,size.width,size.height,camera.fov)
  resources.viewPosition.set(view.x,view.y,view.z)
  resources.viewRotation.setFromEuler(resources.viewEuler.set(view.pitch,view.yaw,0))
  resources.viewMatrix.compose(resources.viewPosition,resources.viewRotation,resources.unit).invert()
  resources.viewMatrix.decompose(resources.objects.position,resources.objects.quaternion,resources.objects.scale)
  resources.stars.material.uniforms.uOpacity.value=alpha*.38
  resources.stars.material.uniforms.uDpr.value=gl.getPixelRatio()
  const approach=.94+.06*state.progress
  for(let i=0;i<4;i++){
   const {body,atmosphere,rings,ringMaterial}=resources.planets[i],planet=layout.planets[i]
   const halfH=planet.depth*tan,radius=halfH*planet.radius*approach
   body.position.set(planet.x*halfH*aspect,planet.y*halfH,-planet.depth)
   body.scale.setScalar(radius)
   body.rotation.set(i===1?.08:0,t*.012+(i===1?3.7:i*.8),i===1?.18:0)
   body.material.uniforms.uOpacity.value=alpha;body.material.uniforms.uTime.value=t
   atmosphere.position.copy(body.position);atmosphere.scale.setScalar(radius*1.025)
   atmosphere.material.uniforms.uOpacity.value=alpha
   rings.position.copy(body.position);rings.scale.setScalar(radius)
   ringMaterial.uniforms.uOpacity.value=alpha*.78
  }
  const depth=8.5,halfH=depth*tan,pixel=halfH*2/size.height
  for(let i=0;i<3;i++){
   const light=resources.visitors[i],point=layout.visitors[i]
   light.position.set(point.x*halfH*aspect,point.y*halfH,-depth)
   light.scale.setScalar(pixel*32)
   light.material.uniforms.uOpacity.value=alpha*Math.max(0,Math.min(1,state.visitors*1.7-i*.32))*(.72-state.pinkArrival*.4)
  }
  const p=state.pinkArrival
  resources.pink.position.set((layout.pinkFrom.x+(layout.pinkTo.x-layout.pinkFrom.x)*p)*halfH*aspect,
   (layout.pinkFrom.y+(layout.pinkTo.y-layout.pinkFrom.y)*p-Math.sin(p*Math.PI)*.08)*halfH,-depth+.1)
  resources.pink.scale.setScalar(pixel*(48+p*12))
  resources.pink.material.uniforms.uOpacity.value=alpha*state.pinkOpacity*(1-state.bloom)
  const hero=resources.planets[0].body,radius=hero.scale.x
  resources.flower.position.set(hero.position.x,hero.position.y+radius*1.005,hero.position.z)
  resources.flower.scale.set(radius*(.52+.48*state.bloom),radius*(.85+.15*state.bloom),radius)
  resources.rose.material.uniforms.uOpacity.value=alpha*state.bloom
  resources.flower.visible=state.bloom>.001
  resources.bell.position.copy(resources.flower.position)
  resources.bell.scale.setScalar(radius)
  resources.dome.material.uniforms.uOpacity.value=alpha*state.pinkArrival
  resources.stoneMaterial.uniforms.uOpacity.value=alpha
  resources.bell.visible=state.pinkArrival>.01
  for(const {mountain,sign} of resources.volcanoes){
   mountain.position.set(hero.position.x+sign*radius*.52,hero.position.y+radius*.76,hero.position.z+radius*.36)
   mountain.rotation.z=-sign*.4;mountain.scale.setScalar(radius*(sign<0?1:.75))
  }
  const earth=resources.planets[1].body,r=earth.scale.x,orbit=t*.08+.7,z=Math.sin(orbit)*r*.5
  resources.moon.position.set(earth.position.x+Math.cos(orbit)*r*1.42,earth.position.y+Math.sin(orbit)*r*.30,earth.position.z+z)
  resources.moon.scale.setScalar(r*.115);resources.moon.rotation.y=t*.02
  resources.moon.renderOrder=z>0?7.5:5.5
  resources.moon.material.uniforms.uOpacity.value=alpha;resources.moon.material.uniforms.uTime.value=t
 })
 return <group ref={anchor} visible={false}><primitive object={resources.group} dispose={null}/></group>
}
