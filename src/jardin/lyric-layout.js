// Fit the widest lyric (4.85 world units) at its existing 5.5-unit depth.
// Desktop keeps its exact original composition; resizing never moves the camera.
export const isPhoneViewport = (width, height) => width <= 640 || (width <= 1024 && height <= 500)

export function lyricScale(width, height, fov) {
  if (!isPhoneViewport(width, height)) return 1
  const visibleWidth = 2 * 5.5 * Math.tan(fov * Math.PI / 360) * width / height
  return Math.min(1, visibleWidth * 0.86 / 4.85)
}
