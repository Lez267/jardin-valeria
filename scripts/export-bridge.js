import { createWriteStream } from 'node:fs'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pipeline } from 'node:stream/promises'
import { Transform } from 'node:stream'

export function exportName(name){
 if(/^(horizontal|vertical)-(prueba-12s|completo)(-4k)?\.(h264|ivf|png)$/.test(name||''))return name
 const frame=/^(horizontal|vertical)-(prueba-12s|completo)(-4k)?-f(\d{4})\.png$/.exec(name||'')
 return frame&&Number(frame[4])<(frame[2]==='completo'?8756:720)?name:null
}
export function exportMiddleware(root=join(tmpdir(),'jardin-exports')){
 return async(req,res,next)=>{
  const url=new URL(req.url,'http://localhost')
  if(!url.pathname.startsWith('/__jardin_export/'))return next()
  const reply=(code,data)=>{res.statusCode=code;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))}
  const name=exportName(url.searchParams.get('name'))
  if(req.method!=='POST'||!name)return reply(400,{error:'Exportación inválida'})
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return reply(403,{error:'Origen inválido'})
  try{
   await mkdir(root,{recursive:true})
   if(url.pathname==='/__jardin_export/state'){
    let body=''
    for await(const chunk of req){body+=chunk;if(body.length>8192)throw Error('Estado demasiado grande')}
    const state=JSON.parse(body)
    if(!Number.isInteger(state.frame)||state.frame<0||state.frame>8756)throw Error('Fotograma inválido')
    await writeFile(join(root,name+'.json'),JSON.stringify({...state,updated:new Date().toISOString()}))
    return reply(200,{ok:true})
   }
   if(url.pathname!=='/__jardin_export/save')return reply(404,{error:'Ruta inválida'})
   const file=join(root,name),part=file+'.part';let bytes=0
   try{
    await pipeline(req,new Transform({transform(chunk,encoding,callback){bytes+=chunk.length;callback(bytes>1500000000?Error('Archivo demasiado grande'):null,chunk)}}),createWriteStream(part))
    await rename(part,file)
   }catch(error){await rm(part,{force:true});throw error}
   reply(200,{file,bytes})
  }catch(error){reply(400,{error:String(error.message||error)})}
 }
}
export default function exportBridge(){return{name:'jardin-local-export',configureServer(server){server.middlewares.use(exportMiddleware())},configurePreviewServer(server){server.middlewares.use(exportMiddleware())}}}
