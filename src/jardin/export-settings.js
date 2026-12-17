export function exportSettings(params) {
 const portrait=params.get('format')==='vertical',uhd=params.get('resolution')==='4k'
 return {
  width:(portrait?1080:1920)*(uhd?2:1),height:(portrait?1920:1080)*(uhd?2:1),
  viewportWidth:portrait?540:1920,viewportHeight:portrait?960:1080,
  dpr:uhd?(portrait?4:2):(portrait?3.5:1.75),
  bitrate:uhd?100_000_000:32_000_000,codecLevel:uhd?'34':'2a',suffix:uhd?'-4k':'',
 }
}
