import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'

const bundle=await build({stdin:{contents:'export {useValley} from "./src/store.js";',resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'})
const source='data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64')
let sequence=0
const contexts=new WeakSet()
async function fixture(t,{mobile=false,width=1920,height=1080,entries={},search='',blocked=false}={}) {
 if(!contexts.has(t)) {
  const originals=['window','localStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)])
  t.after(()=>{for(const [key,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}})
  contexts.add(t)
 }
 const saved=new Map(Object.entries(entries))
 globalThis.window={location:{search},navigator:{userAgent:mobile?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile':'Mozilla/5.0 (X11; Linux x86_64)',maxTouchPoints:mobile?5:0},screen:{width,height},innerWidth:width,innerHeight:height,matchMedia:()=>({matches:mobile})}
 globalThis.localStorage={getItem:key=>{if(blocked)throw Error('Storage disabled');return saved.get(key)??null},setItem:(key,value)=>saved.set(key,value)}
 const {useValley}=await import(source+'#quality'+sequence++)
 return {store:useValley,saved}
}

test('phones start in high quality in portrait and landscape',async t=>{
 for(const [width,height] of [[390,844],[844,390]]) {
  const {store}=await fixture(t,{mobile:true,width,height})
  assert.equal(store.getState().quality,'high')
 }
})
test('desktop starts in low quality even with a narrow browser window',async t=>{
 const {store}=await fixture(t,{width:390,height:844})
 assert.equal(store.getState().quality,'low')
})
test('the new device defaults replace preferences saved before this change',async t=>{
 const phone=await fixture(t,{mobile:true,entries:{jardin_quality_v2:'low'}})
 assert.equal(phone.store.getState().quality,'high')
 const pc=await fixture(t,{entries:{jardin_quality_v2:'high'}})
 assert.equal(pc.store.getState().quality,'low')
})
test('manual quality changes remain available and are remembered with the new preference version',async t=>{
 const {store,saved}=await fixture(t,{mobile:true})
 store.getState().setQuality('medium')
 assert.equal(store.getState().quality,'medium')
 assert.equal(saved.get('jardin_quality_v3'),'medium')
 const reload=await fixture(t,{mobile:true,entries:Object.fromEntries(saved)})
 assert.equal(reload.store.getState().quality,'medium')
})
test('an explicit quality URL still wins over the saved manual setting',async t=>{
 const {store}=await fixture(t,{search:'?q=high',entries:{jardin_quality_v3:'medium'}})
 assert.equal(store.getState().quality,'high')
})
test('phones still start in high quality when storage is unavailable',async t=>{
 const {store}=await fixture(t,{mobile:true,blocked:true})
 assert.equal(store.getState().quality,'high')
})
