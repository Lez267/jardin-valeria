import * as THREE from 'three'
import source from '../../src/night/FireflyLyrics.jsx?raw'
const block=source.slice(source.indexOf('const planeMat ='),source.indexOf('const planeMesh ='))
const shaders=[...block.matchAll(/(?:vertexShader|fragmentShader):\s*\/\* glsl \*\/\s*`([^]*?)`/g)].map(m=>m[1])
const renderer=new THREE.WebGLRenderer();renderer.setSize(8,8)
const target=new THREE.WebGLRenderTarget(8,8);target.depthTexture=new THREE.DepthTexture(8,8)
const output=new THREE.WebGLRenderTarget(8,8,{type:THREE.FloatType})
const camera=new THREE.PerspectiveCamera(55,1,.05,2000)
const tex=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);tex.needsUpdate=true
const timing=new THREE.DataTexture(new Float32Array([0,10,0,0]),1,1,THREE.RGBAFormat,THREE.FloatType);timing.needsUpdate=true
const mat=new THREE.ShaderMaterial({depthWrite:/depthWrite:\s*true/.test(block),depthTest:/depthTest:\s*true/.test(block),depthFunc:/depthFunc:\s*THREE.AlwaysDepth/.test(block)?THREE.AlwaysDepth:THREE.LessEqualDepth,vertexShader:shaders[0],fragmentShader:shaders[1],uniforms:{uTextMap:{value:tex},uShadowMap:{value:tex},uTimingMap:{value:timing},uVisible:{value:1},uT:{value:5},uMode:{value:1},uNight:{value:1},uDusk:{value:0},uTwoRow:{value:0},uAccent:{value:0},uGlow:{value:1}}})
const scene=new THREE.Scene(),plane=new THREE.Mesh(new THREE.PlaneGeometry(20,20),mat);plane.position.z=-5.5;scene.add(plane)
renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera)
const probe=new THREE.Scene();probe.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{depth:{value:target.depthTexture}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 vUv;uniform sampler2D depth;void main(){gl_FragColor=vec4(vec3(texture2D(depth,vUv).r),1.);}'})))
renderer.setRenderTarget(output);renderer.render(probe,new THREE.Camera())
const pixel=new Float32Array(4);renderer.readRenderTargetPixels(output,4,4,1,1,pixel)
const expected=(1/.05-1/5.5)/(1/.05-1/2000)
document.querySelector('#result').textContent=JSON.stringify({status:Math.abs(pixel[0]-expected)<.00001?'PASS':'FAIL',actualDepth:pixel[0],expectedDepth:expected,message:'Las letras deben escribir su profundidad focal incluso delante del cielo.'},null,2)
