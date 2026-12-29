/**
 * Behaviour catalogue run by the engine on declarative attributes (the package ships no script):
 *  - data-reveal="fade|rise|zoom|slide-left|slide-right"  appear once when scrolled into view (data-reveal-delay in ms)
 *  - data-parallax="subtle|soft|medium"                   gentle vertical drift while scrolling. On a wrapper that holds a
 *                                                          `<q-section-image mode="bg">` it moves the PHOTO (never the wrapper,
 *                                                          the veil or the content), slower than the page; off on Save-Data
 *                                                          and on devices with 4 cores or fewer (`photoParallaxAllowed`)
 *  - data-carousel="snap"                                 handled in the renderer (PackageCarousel)
 * All of it is off under prefers-reduced-motion: nodes are never armed, so they simply show.
 */
import { PARALLAX } from './policy'

export function prefersReducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Photo parallax is a luxury: not with Save-Data, nor on a slow device (4 cores or fewer). The text never depends on it. */
export function photoParallaxAllowed(nav = typeof navigator === 'undefined' ? undefined : navigator) {
  if (!nav) return false
  if (nav.connection?.saveData) return false
  return !(Number.isFinite(nav.hardwareConcurrency) && nav.hardwareConcurrency <= 4)
}

/** Share of the photo layer's spare room (16 % each side) a strength uses. */
const PHOTO_STRENGTH = { subtle: 0.35, soft: 0.65, medium: 1 }
export const PHOTO_REACH = 0.16

/** The layer's offset in px for a frame box: -1..1 of how far the frame has travelled across the viewport, times the room it has. */
export function photoShift(box, vh, strength) {
  const progress = (box.top + box.height / 2 - vh / 2) / ((vh + box.height) / 2)
  const room = Math.max(box.height * PHOTO_REACH - 1, 0)
  return -Math.max(-1, Math.min(1, progress)) * room * (PHOTO_STRENGTH[strength] ?? 0)
}

export function startBehaviors(root) {
  if (!root || prefersReducedMotion()) return () => {}
  const cleanups = []

  const reveals = [...root.querySelectorAll('[data-reveal]')]
  if (reveals.length && 'IntersectionObserver' in window) {
    reveals.forEach(el => el.classList.add('pk-armed'))
    const io = new IntersectionObserver(
      entries => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          e.target.classList.add('pk-in')
          io.unobserve(e.target)
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    )
    reveals.forEach(el => io.observe(el))
    // Safety net: never leave content hidden if the observer does not fire.
    const t = setTimeout(() => reveals.forEach(el => el.classList.add('pk-in')), 4000)
    cleanups.push(() => {
      io.disconnect()
      clearTimeout(t)
    })
  }

  const drifters = []
  const photos = []
  for (const el of root.querySelectorAll('[data-parallax]')) {
    const layer = el.querySelector('.inv-sec-img[data-mode="bg"] .inv-sec-img__layer')
    if (!layer) drifters.push(el)
    else if (PARALLAX[el.dataset.parallax] !== undefined && photoParallaxAllowed()) photos.push({ el, layer, frame: layer.parentElement })
  }
  if (drifters.length || photos.length) {
    let raf = 0
    const update = () => {
      raf = 0
      const vh = window.innerHeight
      for (const { el, layer, frame } of photos) {
        const box = frame.getBoundingClientRect()
        if (box.bottom < -100 || box.top > vh + 100) continue
        layer.style.setProperty('--pk-py', `${photoShift(box, vh, el.dataset.parallax).toFixed(1)}px`)
      }
      for (const el of drifters) {
        const box = (el.parentElement ?? el).getBoundingClientRect()
        if (box.bottom < -100 || box.top > vh + 100) continue
        const k = PARALLAX[el.dataset.parallax] ?? 0
        el.style.setProperty('--pk-py', `${((box.top + box.height / 2 - vh / 2) * -k).toFixed(1)}px`)
      }
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    photos.forEach(({ layer }) => layer.setAttribute('data-photo-parallax', ''))
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    update()
    cleanups.push(() => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(raf)
      photos.forEach(({ layer }) => layer.removeAttribute('data-photo-parallax'))
    })
  }
  return () => cleanups.forEach(fn => fn())
}
