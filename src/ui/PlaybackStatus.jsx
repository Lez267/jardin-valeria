export default function PlaybackStatus({ started, playbackError, audioError, sceneError, audioStatus, onRetry }) {
  if (!started || !(playbackError || audioError || sceneError || audioStatus === 'loading')) return null
  return (
    <div className="playback-error" role={audioError || sceneError || playbackError ? 'alert' : 'status'}>
      <span>{sceneError || audioError || playbackError || 'Cargando la música…'}</span>
      {(audioError || sceneError) && <button className="pill retry" onClick={onRetry}>Volver a cargar</button>}
    </div>
  )
}
