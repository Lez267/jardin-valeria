import test from 'node:test'
import assert from 'node:assert/strict'
import { exportName } from '../scripts/export-bridge.js'
test('local export accepts only the expected render filenames',()=>{
 assert.equal(exportName('horizontal-prueba-12s.h264'),'horizontal-prueba-12s.h264')
 assert.equal(exportName('vertical-completo.ivf'),'vertical-completo.ivf')
 assert.equal(exportName('horizontal-prueba-12s-4k.h264'),'horizontal-prueba-12s-4k.h264')
 assert.equal(exportName('horizontal-prueba-12s-4k.png'),'horizontal-prueba-12s-4k.png')
 assert.equal(exportName('horizontal-prueba-12s-4k-f0479.png'),'horizontal-prueba-12s-4k-f0479.png')
 assert.equal(exportName('horizontal-prueba-12s-4k-f0720.png'),null)
 assert.equal(exportName('horizontal-completo-f8755.png'),'horizontal-completo-f8755.png')
 assert.equal(exportName('horizontal-completo-f8756.png'),null)
 for(const bad of ['../../secret','anything.mp4','horizontal-prueba-12s.h264/extra','vertical-completo.h264?x=1'])assert.equal(exportName(bad),null)
})
import { exportMiddleware } from '../scripts/export-bridge.js'
import { Readable } from 'node:stream'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
test('encoded bytes are saved unchanged and foreign origins are rejected',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'jardin-bridge-test-'))
 try{
  const call=async(origin)=>{
   const req=Readable.from([Buffer.from([0,0,0,1,103,42])]);Object.assign(req,{method:'POST',url:'/__jardin_export/save?name=horizontal-prueba-12s.h264',headers:{host:'127.0.0.1:5174',origin}})
   const res={setHeader(){},end(body){this.body=JSON.parse(body)}}
   await exportMiddleware(dir)(req,res,()=>assert.fail('unexpected next'))
   return res
  }
  const bad=await call('https://example.com');assert.equal(bad.statusCode,403)
  const good=await call('http://127.0.0.1:5174');assert.equal(good.statusCode,200)
  assert.deepEqual(await readFile(join(dir,'horizontal-prueba-12s.h264')),Buffer.from([0,0,0,1,103,42]))
 }finally{await rm(dir,{recursive:true,force:true})}
})
