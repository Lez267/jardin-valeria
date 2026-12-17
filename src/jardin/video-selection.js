const base=import.meta.env?.BASE_URL || '/'
const sources={
 horizontal:import.meta.env?.VITE_VIDEO_HORIZONTAL_URL || `${base}videos/jardin-valeria-horizontal.mp4?v=maestro-original`,
 vertical:import.meta.env?.VITE_VIDEO_VERTICAL_URL || '',
}
export const videoForViewport=(width,height,available=sources)=>height>width&&available.vertical?available.vertical:available.horizontal
export async function resumeVideoAt(video,{time,playing}) {
 video.currentTime=Math.min(Math.max(0,time),Number.isFinite(video.duration)?video.duration:time)
 if(playing)await video.play()
 else video.pause()
}
