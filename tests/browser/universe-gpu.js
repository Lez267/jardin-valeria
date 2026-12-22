import * as THREE from 'three'
import {universeSkyFragment} from '../../src/night/universe-sky.js'
import {planetVertex,planetFragment,atmosphereFragment,flowerFragment,rosePhotoFragment} from '../../src/night/universe-materials.js'
import {universeAt} from '../../src/jardin/universe.js'
import passageSource from '../../src/night/UniversePassage.jsx?raw'
import constellationSource from '../../src/night/ConnectedConstellation.jsx?raw'

const W=128,H=72,output=document.querySelector('#results'),button=document.querySelector('#run')
const renderer=new THREE.WebGLRenderer({antialias:false})
renderer.setSize(W,H);renderer.setPixelRatio(1)
renderer.toneMapping=THREE.NoToneMapping
renderer.debug.onShaderError=()=>{throw new Error('Falló la compilación de un shader; revisa la consola.')}
document.querySelector('#surface').append(renderer.domElement)
const gl=renderer.getContext()
const target=new THREE.WebGLRenderTarget(W,H,{type:THREE.FloatType,format:THREE.RGBAFormat,depthBuffer:true})
const pixels=new Float32Array(W*H*4),tint=new THREE.Vector3(.16,.2,.32)
const planeVertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const fullPlane=new THREE.PlaneGeometry(2,2),sphere=new THREE.SphereGeometry(1,48,32)
const camera=new THREE.PerspectiveCamera(55,W/H,.1,100);camera.position.z=3
const quadCamera=new THREE.Camera()
const yieldUi=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const literal=(source,name)=>{
 const match=source.match(new RegExp('const '+name+'\\s*=\\s*(?:/\\*[^]*?\\*/\\s*)?`([^]*?)`'))
 if(!match)throw new Error('No se encontró el shader '+name)
 return match[1]
}
function material(fragmentShader,extra={},vertexShader=planeVertex){
 return new THREE.ShaderMaterial({vertexShader,fragmentShader,side:THREE.DoubleSide,toneMapped:false,
  uniforms:{uOpacity:{value:1},uNight:{value:1},uTint:{value:tint},...extra}})
}
function sample(scene,camera){
 renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera)
 renderer.readRenderTargetPixels(target,0,0,W,H,pixels)
 let invalid=0,min=Infinity,max=-Infinity
 for(let i=0;i<pixels.length;i++){
  const n=pixels[i]
  if(!Number.isFinite(n))invalid++
  else{min=Math.min(min,n);max=Math.max(max,n)}
 }
 return {invalid,min,max}
}
button.addEventListener('click',async()=>{
 button.disabled=true
 const rows=[],failures=[]
 let frames=0,invalidValues=0
 function check(label,scene,cam){
  const result=sample(scene,cam);frames++;invalidValues+=result.invalid
  if(result.invalid)failures.push({label,...result})
 }
 try{
  if(!renderer.extensions.has('EXT_color_buffer_float'))throw new Error('Esta GPU no permite render targets Float32; auditoría no disponible.')
  const sky=material(universeSkyFragment,{uTime:{value:0},uAspect:{value:W/H},uReturn:{value:0},uTilt:{value:0},uMobile:{value:0}})
  const skyScene=new THREE.Scene();skyScene.add(new THREE.Mesh(fullPlane,sky))
  // Complete 60 FPS song interval, including both transition boundaries.
  for(const aspect of [16/9,9/16,844/390]){
   sky.uniforms.uMobile.value=aspect===16/9?0:1
   sky.uniforms.uAspect.value=aspect
   for(let frame=0;frame<=1243;frame++){
    const t=60.57+frame/60,state=universeAt(t)
    sky.uniforms.uTime.value=t
    sky.uniforms.uOpacity.value=state?.entryOpacity??0
    sky.uniforms.uReturn.value=state?.returnVeil??1
    sky.uniforms.uTilt.value=state?.departure??1
    check(`sky ${aspect.toFixed(3)} t=${t.toFixed(4)}`,skyScene,quadCamera)
    if(frames%96===0){output.textContent=`Cielo: ${frames} fotogramas; valores inválidos: ${invalidValues}`;await yieldUi()}
   }
  }
  sky.dispose()
  rows.push(`Cielo completo: ${frames} fotogramas comprobados.`)
  const star=material(literal(constellationSource,'starFragment'),{uColor:{value:new THREE.Color('#ffe6b1')},uEnergy:{value:3.2},uWave:{value:0}})
  const starScene=new THREE.Scene();starScene.add(new THREE.Mesh(fullPlane,star))
  for(let i=0;i<=100;i++){star.uniforms.uWave.value=i/100;check(`constellation wave=${i/100}`,starScene,quadCamera)}
  star.dispose();rows.push('Constelación: 101 fases de la onda.')
  const names=['2k_moon.jpg','2k_earth_daymap.jpg','2k_saturn.jpg','2k_mars.jpg','2k_earth_clouds.jpg']
  const loader=new THREE.TextureLoader()
  const maps=await Promise.all(names.map(n=>loader.loadAsync('/universe/'+n)))
  maps.forEach(m=>m.colorSpace=THREE.SRGBColorSpace)
  const surfaces=[3,0,1,2]
  for(let i=0;i<4;i++){
   const mat=material(planetFragment,{uMap:{value:maps[i]},uCloudMap:{value:maps[4]},uSurface:{value:surfaces[i]},uTime:{value:74}},planetVertex)
   const mesh=new THREE.Mesh(sphere,mat),scene=new THREE.Scene();scene.add(mesh)
   for(let j=0;j<24;j++){
    mesh.rotation.set(j*.071,j*.13,j*.023)
    check(`planet ${i} rotation=${j}`,scene,camera)
   }
   mat.dispose()
  }
  rows.push('Planetas: 96 poses con texturas originales.')
  const cases=[['glass',literal(passageSource,'glassFragment'),{}],['atmosphere',atmosphereFragment,{uColor:{value:new THREE.Color(.08,.18,.32)}}],['stone',flowerFragment,{uColor:{value:new THREE.Color(.065,.055,.04)},uSecond:{value:new THREE.Color(.15,.13,.09)}}]]
  for(const [name,fragment,uniforms] of cases){
   const mat=material(fragment,uniforms,planetVertex),mesh=new THREE.Mesh(sphere,mat),scene=new THREE.Scene();scene.add(mesh)
   for(let j=0;j<96;j++){
    mesh.rotation.set(j*.071,j*.13,j*.023)
    camera.position.set(Math.sin(j*.31)*.15,Math.cos(j*.17)*.10,2.8)
    camera.lookAt(0,0,0);camera.updateMatrixWorld()
    check(`${name} pose=${j}`,scene,camera)
   }
   mat.dispose()
  }
  rows.push('Cristal, atmósfera y piedra: 288 poses.')
  const atlas=await loader.loadAsync('/night/daynight-atlas.png');atlas.colorSpace=THREE.SRGBColorSpace
  const rose=material(rosePhotoFragment,{uMap:{value:atlas},uRect:{value:new THREE.Vector4(.0143229167,1-.3229166667,.1520182292-.0143229167,.3229166667-.0110677083)}})
  const roseScene=new THREE.Scene();roseScene.add(new THREE.Mesh(fullPlane,rose));check('rose atlas',roseScene,quadCamera)
  rose.dispose();atlas.dispose();maps.forEach(m=>m.dispose())
  output.textContent=JSON.stringify({status:failures.length?'FAIL':'PASS',frames,invalidValues,details:rows,firstFailures:failures.slice(0,12)},null,2)
 }catch(error){output.textContent='ERROR: '+error.stack}
 finally{renderer.setRenderTarget(null);button.disabled=false}
})
