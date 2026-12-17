import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource/great-vibes/400.css'
import '@fontsource/manrope/400.css'
import '@fontsource/manrope/600.css'
import ExportApp from './jardin/ExportApp'
import { useValley } from './store'
import './jardin/export.css'

useValley.setState({ started:true, playing:false, lyricStyle:'calligraphy', quality:'high', performanceTrial:false, sceneReady:true, fontsReady:true, audioStatus:'ready' })
createRoot(document.getElementById('root')).render(<ExportApp />)
