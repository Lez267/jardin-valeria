import test from 'node:test'
import assert from 'node:assert/strict'
import { renderWithContext } from '../src/jardin/export-context.js'

test('a lost GPU context stops export before another blank frame can be encoded',()=>{
 let rendered=false
 assert.throws(()=>renderWithContext({isContextLost:()=>true},()=>{rendered=true}),/contexto gráfico/)
 assert.equal(rendered,false)
})

test('a context lost during drawing fails before the rendered frame is returned',()=>{
 let lost=false
 assert.throws(()=>renderWithContext({isContextLost:()=>lost,finish(){lost=true}},()=>{}),/contexto gráfico/)
})

test('a healthy GPU frame finishes before returning to the encoder',()=>{
 const calls=[]
 renderWithContext({isContextLost:()=>false,finish(){calls.push('finish')}},()=>calls.push('draw'))
 assert.deepEqual(calls,['draw','finish'])
})
