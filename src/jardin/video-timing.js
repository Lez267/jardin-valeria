import { SONG_DUR } from './lyrics.js'
export const VIDEO_FPS=60
export const VIDEO_FRAMES=Math.ceil(SONG_DUR*VIDEO_FPS)
export const videoTime=(frame)=>frame/VIDEO_FPS
export const videoTimestamp=(frame)=>Math.round(frame*1000000/VIDEO_FPS)
