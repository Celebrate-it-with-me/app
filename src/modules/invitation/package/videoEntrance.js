/**
 * The `video` entrance: pieces of the scene and the watch on playback. The flow itself (gate, music, once per visit,
 * clean-up) lives in entrance.js. Nothing here runs under reduced motion or Save-Data: no video, no download.
 */
/** The video has this long to advance before the opening jumps to the flash. */
export const START_TIMEOUT = 2000
/** Seconds before the end at which the flash starts. */
export const FLASH_LEAD = 0.6

const FLAGS = ['muted', 'playsinline', 'webkit-playsinline', 'disablepictureinpicture']

/** A copy of a template text for the scene: same classes, so the template dresses it; no ids and no entrance role. */
function copyOf(el) {
  const copy = el.cloneNode(true)
  for (const node of [copy, ...copy.querySelectorAll('*')]) {
    node.removeAttribute('id')
    node.removeAttribute('data-entrance-role')
    node.removeAttribute('style')
  }
  return copy
}

/** Full-screen poster (the video's own), the template's words over it. Returns the layer and how to free it. */
export function createVideoScene({ video: config }, texts) {
  const layer = document.createElement('div')
  layer.className = 'inv-e-video'
  layer.setAttribute('data-inv-system-ui', '')
  // The wash behind the words follows the art's light colour, not the palette: the video is the same on every palette.
  if (config.glow) layer.style.setProperty('--e-glow', config.glow)

  const video = document.createElement('video')
  video.className = 'inv-e-video__media'
  video.muted = true
  video.defaultMuted = true
  FLAGS.forEach(name => video.setAttribute(name, ''))
  video.setAttribute('preload', 'auto')
  video.setAttribute('aria-hidden', 'true')
  video.setAttribute('poster', config.poster)
  for (const [src, type] of [[config.webm, 'video/webm'], [config.mp4, 'video/mp4']]) {
    if (!src) continue
    const source = document.createElement('source')
    source.setAttribute('src', src)
    source.setAttribute('type', type)
    video.appendChild(source)
  }

  const words = document.createElement('div')
  words.className = 'inv-e-video__words'
  texts.forEach(el => words.appendChild(copyOf(el)))
  layer.append(video, words)

  function destroy() {
    try {
      video.pause()
      video.replaceChildren()
      video.removeAttribute('src')
      video.load() // releases the download and the decoder
    } catch {
      /* not supported here */
    }
    layer.remove()
  }
  return { layer, video, words, destroy }
}

/** Calls `done` (possibly more than once) near the end, on any failure, or when nothing has advanced in START_TIMEOUT. */
export function watchPlayback(video, timers, done) {
  let started = false
  let scheduled = false
  const progress = () => {
    if (!(video.currentTime > 0)) return
    started = true
    const left = video.duration - video.currentTime - FLASH_LEAD
    if (!Number.isFinite(left)) return
    if (left <= 0.05) done()
    else if (!scheduled) {
      scheduled = true
      // `timeupdate` only fires about four times a second: aim the flash at the exact moment.
      timers.push(setTimeout(done, left * 1000))
    }
  }
  video.addEventListener('timeupdate', progress)
  video.addEventListener('ended', done)
  video.addEventListener('error', done)
  video.lastElementChild?.addEventListener('error', done)
  timers.push(setTimeout(() => !started && done(), START_TIMEOUT))
}

export function createFlash(glow) {
  const el = document.createElement('div')
  el.className = 'inv-e-flash'
  el.setAttribute('data-inv-system-ui', '')
  if (glow) el.style.setProperty('--e-glow', glow)
  return el
}
