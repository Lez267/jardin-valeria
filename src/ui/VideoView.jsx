import { useEffect, useRef, useState } from 'react'
import { useValley } from '../store'
import { videoForViewport, resumeVideoAt } from '../jardin/video-selection'

export default function VideoView(){
 const video=useRef(null),resume=useRef({time:0,playing:false}),sourceRef=useRef(videoForViewport(innerWidth,innerHeight))
 const [source,setSource]=useState(sourceRef.current),[loading,setLoading]=useState(true),[error,setError]=useState('')
 useEffect(()=>{
  const resize=()=>{
   const next=videoForViewport(innerWidth,innerHeight)
   if(next===sourceRef.current)return
   const el=video.current
   // While a new orientation is loading, keep the last valid playback snapshot.
   if(el?.readyState>=1)resume.current={time:el.currentTime,playing:!el.paused&&!el.ended}
   sourceRef.current=next;setLoading(true);setError('');setSource(next)
  }
  addEventListener('resize',resize)
  return()=>removeEventListener('resize',resize)
 },[])
 const back=()=>useValley.getState().set({viewMode:'garden',sceneReady:false})
 return <main className="video-view">
  <div className="video-heading"><span>Para Valeria <small>Felices 8 meses</small></span><button className="pill" onClick={back}>Volver al jardín</button></div>
  <video ref={video} src={source} controls playsInline preload="metadata" aria-label="Animación del jardín para Valeria"
   onLoadedMetadata={async()=>{try{await resumeVideoAt(video.current,resume.current)}catch{setError('Pulsa reproducir para continuar.')}}}
   onCanPlay={()=>setLoading(false)} onWaiting={()=>setLoading(true)} onPlaying={()=>{setLoading(false);setError('')}}
   onError={()=>{setLoading(false);setError('No se pudo cargar el video. Puedes volver a intentarlo o comenzar el recorrido.')}}/>
  <div className="video-message" aria-live="polite">{error|| (loading?'Cargando la animación…':'Caligrafía · Alta calidad · 60 FPS')}
   {error&&<button className="pill" onClick={()=>{setError('');setLoading(true);video.current.load()}}>Reintentar</button>}
  </div>
 </main>
}
