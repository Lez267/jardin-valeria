const base=import.meta.env?.BASE_URL || '/'
export const videoForViewport=(width,height)=>`${base}videos/jardin-valeria-${height>width?'vertical':'horizontal'}.mp4?v=maestro-original`
export async function resumeVideoAt(video,{time,playing}) {
 video.currentTime=Math.min(Math.max(0,time),Number.isFinite(video.duration)?video.duration:time)
 if(playing)await video.play()
 else video.pause()
}
