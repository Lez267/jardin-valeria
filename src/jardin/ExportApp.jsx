import { Component, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import World from '../World'
import { songLive } from './music'
import { SONG_DUR } from './lyrics'
import { VIDEO_FPS, VIDEO_FRAMES, videoTime, videoTimestamp } from './video-timing'
import { renderWithContext } from './export-context'
import { exportSettings } from './export-settings'

const PARAMS=new URLSearchParams(location.search)
const PORTRAIT=PARAMS.get('format')==='vertical'
const SAMPLE=PARAMS.get('sample')==='1'
const SAVE_LOCAL=PARAMS.get('save')==='1'
const PNG_FRAMES=PARAMS.get('capture')==='png'&&SAVE_LOCAL
const OUTPUT=exportSettings(PARAMS)
const RENDER_FRAMES=SAMPLE?12*VIDEO_FPS:VIDEO_FRAMES
const WIDTH=OUTPUT.width, HEIGHT=OUTPUT.height, FPS=VIDEO_FPS
const DIAGNOSTIC_NAME=`${PORTRAIT?'vertical':'horizontal'}-${SAMPLE?'prueba-12s':'completo'}${OUTPUT.suffix}.png`
function diagnostic(stage,details={}){
 if(SAVE_LOCAL)fetch(`/__jardin_export/state?name=${DIAGNOSTIC_NAME}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({frame:0,total:RENDER_FRAMES,stage,...details})}).catch(()=>{})
}

class ExportBoundary extends Component {
  state={error:''}
  static getDerivedStateFromError(error){return {error:String(error.message || error)}}
  componentDidCatch(error){this.props.onError(String(error.message||error))}
  render(){return this.state.error?<p role="alert" className="error">{this.state.error}</p>:this.props.children}
}

function FrameDriver({ exportTime, onReady, onError }) {
  const {advance,gl}=useThree()
  useEffect(()=>{
    let cancelled=false
    Promise.all([document.fonts.load('100px "Great Vibes"'),document.fonts.load('italic 500 80px "Cormorant Garamond"'),document.fonts.load('600 24px Manrope'),document.fonts.ready]).then(()=>{
      if(cancelled)return
      const driver={
        canvas:gl.domElement,
        renderer:(()=>{const ctx=gl.getContext(),ext=ctx.getExtension('WEBGL_debug_renderer_info');return ctx.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:ctx.RENDERER)})(),
        warmup(){renderWithContext(gl.getContext(),()=>{for(let i=0;i<3;i++){exportTime.current=0;songLive.t=0;advance(i/FPS)}})},
        render(frame){renderWithContext(gl.getContext(),()=>{exportTime.current=videoTime(frame);songLive.t=exportTime.current;advance((frame+3)/FPS)})},
      }
      onReady(driver)
    }).catch(error=>{if(!cancelled)onError(String(error.message||'No pudimos preparar las fuentes. Vuelve a cargar el renderizador.'))})
    return()=>{cancelled=true}
  },[advance,gl,onReady,onError,exportTime])
  return null
}

async function encoderConfig(){
  for(const acceleration of ['prefer-hardware','no-preference'])for(const codec of [`avc1.6400${OUTPUT.codecLevel}`,`avc1.4200${OUTPUT.codecLevel}`,OUTPUT.suffix?'vp09.00.51.08':'vp09.00.41.08']){
    const config={codec,width:WIDTH,height:HEIGHT,framerate:FPS,bitrate:OUTPUT.bitrate,hardwareAcceleration:acceleration,latencyMode:'quality',...(codec.startsWith('avc')?{avc:{format:'annexb'}}:{})}
    try{const result=await VideoEncoder.isConfigSupported(config);if(result.supported)return result.config}catch{}
  }
  throw new Error('Este navegador no tiene un codificador compatible con la resolución elegida.')
}

function ivfHeader(frames){
  const bytes=new Uint8Array(32),v=new DataView(bytes.buffer)
  bytes.set([68,75,73,70],0);v.setUint16(6,32,true);bytes.set([86,80,57,48],8)
  v.setUint16(12,WIDTH,true);v.setUint16(14,HEIGHT,true);v.setUint32(16,FPS,true);v.setUint32(20,1,true);v.setUint32(24,frames,true)
  return bytes
}

function compose(ctx,canvas,t){
  ctx.clearRect(0,0,WIDTH,HEIGHT)
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
  ctx.drawImage(canvas,0,0,WIDTH,HEIGHT)
  const scale=WIDTH/OUTPUT.viewportWidth
  ctx.save();ctx.scale(scale,scale);ctx.shadowColor='rgba(0,0,0,.8)';ctx.shadowBlur=8*scale;ctx.shadowOffsetY=2*scale
  ctx.fillStyle='#fff6e7';ctx.font='italic 500 25px "Cormorant Garamond"';ctx.fillText('Felices 8 meses, Valeria',34,46,OUTPUT.viewportWidth-68)
  const alpha=Math.max(0,Math.min(1,t/.3))*Math.max(0,Math.min(1,(2.25-t)/.6))
  if(alpha>0){
    ctx.globalAlpha=alpha;ctx.textAlign='center';ctx.fillStyle='#ffe0a2';ctx.font='500 62px "Great Vibes"';ctx.fillText('Felices 8 meses, Valeria',OUTPUT.viewportWidth/2,OUTPUT.viewportHeight*.27,OUTPUT.viewportWidth*.88)
  }
  ctx.restore()
}

export default function ExportApp(){
  const exportTime=useRef(0),driver=useRef(null),preview=useRef(null),cancel=useRef(false)
  const [ready,setReady]=useState(false),[running,setRunning]=useState(false),[progress,setProgress]=useState(0),[status,setStatus]=useState('Preparando flores, luces y letras…'),[download,setDownload]=useState(null),[error,setError]=useState(''),[captured,setCaptured]=useState(false)
  const onError=useCallback(message=>{setError(message);diagnostic('error',{error:message})},[])
  useEffect(()=>{diagnostic('loading')},[])
  const onReady=useCallback((value)=>{
    driver.current=value
    diagnostic('warming',{gpu:value.renderer})
    value.warmup()
    const ctx=preview.current.getContext('2d')
    compose(ctx,value.canvas,0)
    setReady(true);setStatus(`Listo: ${WIDTH} × ${HEIGHT} · 60 FPS · calidad alta · caligrafía · GPU: ${value.renderer}`)
  },[])

  async function renderVideo(){
    if(!driver.current||running)return
    if(PARAMS.get('gpu')==='rtx'&&!/NVIDIA|GeForce/i.test(driver.current.renderer)){onError('Esta ventana no usa la NVIDIA. Abre el render con la gráfica dedicada.');return}
    if(!PNG_FRAMES&&!('VideoEncoder' in window)){setError('Este navegador no admite exportación con WebCodecs.');return}
    setRunning(true);setError('');setProgress(0);cancel.current=false
    const parts=[]
    let localName=''
    const report=async(frame,stage)=>{if(!SAVE_LOCAL||!localName)return;await fetch(`/__jardin_export/state?name=${localName}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({frame,total:RENDER_FRAMES,stage,gpu:driver.current.renderer})})}
    let encoder,failure=null,encoded=0
    const start=performance.now()
    try{
      if(PNG_FRAMES){
        const base=`${PORTRAIT?'vertical':'horizontal'}-${SAMPLE?'prueba-12s':'completo'}${OUTPUT.suffix}`
        localName=base+'.png'
        await report(0,'capturing')
        const ctx=preview.current.getContext('2d')
        for(let frame=0;frame<RENDER_FRAMES;frame++){
          if(cancel.current)throw Error('Captura cancelada')
          driver.current.render(frame)
          compose(ctx,driver.current.canvas,videoTime(frame))
          const blob=await new Promise((resolve,reject)=>preview.current.toBlob(value=>value?resolve(value):reject(Error('No se pudo capturar el fotograma PNG')),'image/png'))
          const name=`${base}-f${String(frame).padStart(4,'0')}.png`
          const response=await fetch(`/__jardin_export/save?name=${name}`,{method:'POST',headers:{'Content-Type':'image/png'},body:blob})
          if(!response.ok)throw Error('No se pudo guardar el fotograma PNG; revisa el espacio disponible')
          setProgress(frame+1)
          setStatus(`${frame+1} / ${RENDER_FRAMES} fotogramas PNG sin pérdida · ${WIDTH} × ${HEIGHT} · 60 FPS`)
          if((frame+1)%60===0)await report(frame+1,'capturing')
        }
        await report(RENDER_FRAMES,'captured');setCaptured(true)
        setStatus('Captura completa. Los fotogramas originales se han enviado para codificar con FFmpeg.')
        return
      }
      const config=await encoderConfig(),h264=config.codec.startsWith('avc')
      localName=`${PORTRAIT?'vertical':'horizontal'}-${SAMPLE?'prueba-12s':'completo'}${OUTPUT.suffix}.${h264?'h264':'ivf'}`
      await report(0,'rendering')
      setStatus(`Renderizando ${RENDER_FRAMES} fotogramas · ${h264?'H.264':'VP9'}`)
      encoder=new VideoEncoder({
        output(chunk){
          const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data)
          if(!h264){const header=new Uint8Array(12),v=new DataView(header.buffer);v.setUint32(0,data.length,true);v.setBigUint64(4,BigInt(Math.round(chunk.timestamp*FPS/1000000)),true);parts.push(header)}
          parts.push(data);encoded++
        },
        error(err){failure=err},
      })
      encoder.configure(config)
      const ctx=preview.current.getContext('2d')
      for(let frame=0;frame<RENDER_FRAMES;frame++){
        if(cancel.current)throw new Error('Render cancelado; el jardín interactivo sigue disponible.')
        if(failure)throw failure
        driver.current.render(frame)
        compose(ctx,driver.current.canvas,videoTime(frame))
        const image=new VideoFrame(preview.current,{timestamp:videoTimestamp(frame),duration:Math.round(1000000/FPS)})
        encoder.encode(image,{keyFrame:frame%(FPS*2)===0});image.close()
        if(frame%8===7||frame===RENDER_FRAMES-1){
          await encoder.flush()
          const done=frame+1,elapsed=(performance.now()-start)/1000,rate=done/elapsed,remaining=(RENDER_FRAMES-done)/Math.max(rate,.01)
          setProgress(done);setStatus(`${done} / ${RENDER_FRAMES} fotogramas · ${rate.toFixed(1)} fotogramas/s · restante aprox. ${Math.ceil(remaining/60)} min`)
          if(done%120===0||done===RENDER_FRAMES)await report(done,'rendering')
          await new Promise(resolve=>setTimeout(resolve,0))
        }
      }
      await encoder.flush()
      if(failure)throw failure
      if(encoded!==RENDER_FRAMES)throw new Error(`Se codificaron ${encoded} de ${RENDER_FRAMES} fotogramas.`)
      if(!h264)parts.unshift(ivfHeader(encoded))
      const blob=new Blob(parts,{type:h264?'video/h264':'video/x-ivf'})
      if(SAVE_LOCAL){
        setStatus('Guardando el maestro sin recodificar…')
        const response=await fetch(`/__jardin_export/save?name=${localName}`,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:blob})
        if(!response.ok)throw Error('No se pudo guardar el render local')
        await report(encoded,'saved')
      }
      const url=URL.createObjectURL(blob)
      setDownload({url,name:`jardin-valeria-${PORTRAIT?'vertical':'horizontal'}-${SAMPLE?'prueba-12s':'completo'}${OUTPUT.suffix}-60fps.${h264?'h264':'ivf'}`})
      setStatus(`Render completo: ${encoded} fotogramas, ${SAMPLE?'12.00':SONG_DUR.toFixed(2)} segundos. Listo para añadir la música.`)
    }catch(err){setError(String(err.message||err));await report(progress,'error').catch(()=>{})}
    finally{if(encoder&&encoder.state!=='closed')encoder.close();setRunning(false)}
  }

  useEffect(()=>{if(ready&&PARAMS.get('auto')==='1'&&!cancel.current){cancel.current=true;renderVideo()}},[ready])

  return <>
    <div className="render-surface" style={{width:OUTPUT.viewportWidth,height:OUTPUT.viewportHeight}}><ExportBoundary onError={onError}><Canvas frameloop="never" dpr={OUTPUT.dpr} shadows gl={{preserveDrawingBuffer:true,antialias:false,powerPreference:'high-performance',toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.05}} camera={{fov:55,near:.05,far:2000,position:[26,46,118]}}>
      <Suspense fallback={null}><World quality="high" performanceTrial={false} exportTime={exportTime}/><FrameDriver exportTime={exportTime} onReady={onReady} onError={onError}/></Suspense>
    </Canvas></ExportBoundary></div>
    <main>
      <h1>Jardín para Valeria</h1>
      <p>Exportación {WIDTH} × {HEIGHT} {PORTRAIT?'vertical':'horizontal'} a 60 FPS, caligrafía y calidad alta original. {PNG_FRAMES?'Captura de prueba en PNG sin pérdida para codificar con FFmpeg.':`Maestro a ${OUTPUT.bitrate/1_000_000} Mbps, sin recodificación posterior.`}</p>
      <div className="actions">
        <button disabled={!ready||running||!!download||captured} onClick={renderVideo}>{SAMPLE?'Renderizar prueba de 12 segundos':'Renderizar video completo'}</button>
        {running&&<button onClick={()=>{cancel.current=true}}>Cancelar render</button>}
        {download&&<a href={download.url} download={download.name}>Descargar secuencia renderizada</a>}
      </div>
      <progress max={RENDER_FRAMES} value={progress}/>
      <p className="status" role="status">{status}</p>
      {error&&<p role="alert" className="error">{error} <button onClick={()=>location.reload()}>Volver a cargar</button></p>}
      <canvas ref={preview} id="video-preview" width={WIDTH} height={HEIGHT}/>
      <p><small>La vista previa pertenece al video. El menú y estos controles no se incluyen. La música se añadirá al archivo final.</small></p>
    </main>
  </>
}
