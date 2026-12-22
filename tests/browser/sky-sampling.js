import * as THREE from 'three'
import {universeSkyFragment} from '../../src/night/universe-sky.js'
const size=256,renderer=new THREE.WebGLRenderer();renderer.setSize(size,size)
const target=new THREE.WebGLRenderTarget(size,size,{type:THREE.FloatType}),scene=new THREE.Scene(),camera=new THREE.Camera()
const mat=new THREE.ShaderMaterial({uniforms:{uOpacity:{value:1},uTime:{value:74.4},uAspect:{value:390/844},uNight:{value:0},uReturn:{value:0},uTilt:{value:0},uMobile:{value:1},uTint:{value:new THREE.Vector3(.16,.2,.32)}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:universeSkyFragment})
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat))
function draw(time){mat.uniforms.uTime.value=time;renderer.setRenderTarget(target);renderer.render(scene,camera);const pixels=new Float32Array(size*size*4);renderer.readRenderTargetPixels(target,0,0,size,size,pixels);return pixels}
const a=draw(74.4),b=draw(74.4)
let repeatable=true,steps=0,smoothPairs=0;for(let i=0;i<a.length;i+=4){repeatable&&=a[i]===b[i];if(i%(size*4)<(size-1)*4&&a[i]<.01&&a[i+4]<.01){const delta=Math.abs(a[i]-a[i+4]);if(delta>0.00001&&delta<.0009)steps++;smoothPairs++}}
// Ordered bands need a sub-quantisation dither on mobile, stable while paused.
// Detect it with the high-frequency second derivative away from bright stars.
let fine=0,valid=0;for(let y=4;y<size-4;y++)for(let x=4;x<size-4;x++){const i=(y*size+x)*4;if(a[i]<.01&&a[i-4]<.01&&a[i+4]<.01){valid++;if(Math.abs(a[i-4]-2*a[i]+a[i+4])>.00005)fine++}}
const fraction=fine/valid
document.querySelector('#result').textContent=JSON.stringify({status:repeatable&&fraction>.4?'PASS':'FAIL',repeatable,fineDitherFraction:fraction,message:'El cielo móvil debe mantener una gradación fina estable, sin ruido animado.'},null,2)
