/**
 * Cover entrances ("el wow de los primeros 3 segundos"). A template declares WHICH entrance it wants (`data-entrance`)
 * and WHAT its pieces are (`data-entrance-role`, policy.js); the engine owns the gate ("Toca para abrir"), the
 * choreography (WAAPI, only opacity/translate/scale/rotate and perspective transforms), the music start, the
 * once-per-visit rule and the clean-up. The package ships no script.
 *
 * `.inv-root[data-inv-entrance="gate"|"running"]` is published while the page is staged (the integrity guard waits for it
 * to go); `.inv-root[data-e-pending]` hides the pieces while fonts and the photo are decoded (never more than READY_MAX).
 * System blocks (`data-q`, `data-inv-native`) are never animated; the only things moved are role elements, the children of
 * the cover photo block and the engine's own layers.
 */
import { BLOCK_SELECTOR } from './integrity'
import { ENTRANCE_ATTR, PENDING_ATTR } from './entranceState'
import { photoParallaxAllowed, prefersReducedMotion } from './behaviors'
import { createFlash, createVideoScene, watchPlayback } from './videoEntrance'

export const VISIT_TTL = 12 * 60 * 60 * 1000
/** Longest wait for fonts and the decoded photo before the gate shows anyway. */
export const READY_MAX = 1200
/** Once the package is ready, the cover is never kept hidden longer than this. */
export const WATCHDOG = 2500
export const CALM_MS = 350
export const FLASH_MS = 600
export const FLASH_OUT_MS = 500
/** No video opening lasts longer than this, whatever the file does. */
export const VIDEO_LIMIT = 15000
const PACKAGE_MAX = 8000
const SPEED_UP = 10
const NOOP = () => {}
const EASE = { out: 'cubic-bezier(0.23,1,0.32,1)', expo: 'cubic-bezier(0.16,1,0.3,1)', soft: 'cubic-bezier(0.45,0,0.2,1)' }
const HEROES = ['arch', 'half', 'full']
const DECORATIVE = new Set(['cover-photo', 'section-image'])

/* ---------------------------------------------------------------- once per visit ---------- */
export const visitKey = (slug, code) => `inv:entrance:${slug ?? 'event'}:${code ?? 'guest'}`

/** Seen on this device in the last 12 h. No storage (private mode, blocked): never "seen", so the entrance plays. */
export function wasSeen(key, now = Date.now()) {
  try {
    const at = Number(globalThis.localStorage.getItem(key))
    return at > 0 && now - at >= 0 && now - at < VISIT_TTL
  } catch {
    return false
  }
}
export function markSeen(key, now = Date.now()) {
  try {
    globalThis.localStorage.setItem(key, String(now))
  } catch {
    /* no storage: the entrance simply plays next time as well */
  }
}

/**
 * reduced: no choreography (reduced motion, or no WAAPI): the gate is a plain button that opens at once.
 * lite: Save-Data, 4 cores or fewer, or no individual transform properties: fewer pieces, shorter.
 */
export function entranceMode() {
  if (typeof Element === 'undefined' || typeof Element.prototype.animate !== 'function' || prefersReducedMotion()) return 'reduced'
  const individual = typeof CSS === 'undefined' || typeof CSS.supports !== 'function' || CSS.supports('translate', '0 0')
  return photoParallaxAllowed() && individual ? 'full' : 'lite'
}

/* ---------------------------------------------------------------- geometry ---------- */
const box = (el, base) => {
  const a = el.getBoundingClientRect()
  const b = base.getBoundingClientRect()
  return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }
}
const visible = el => el.getClientRects().length > 0
/** A piece the engine may move: never a system block, nor a container that holds one (the cover photo is decorative). */
export function movable(el) {
  if (el.matches(BLOCK_SELECTOR)) return false
  return ![...el.querySelectorAll(BLOCK_SELECTOR)].some(block => !DECORATIVE.has(block.dataset.q))
}
const isFlyer = el => /sway|fly|butterfl/i.test(`${el.className} ${el.getAttribute('src') ?? ''}`)

/* ---------------------------------------------------------------- the "jardin" choreography ---------- */
/** One door swinging open in depth; the vanishing point sits at the seam, the hinge at the outer edge. */
const door = (sign, hingeToSeam) => {
  const frame = (angle, shift) => `translateX(${hingeToSeam}px) perspective(1100px) translateX(${-hingeToSeam}px) rotateY(${sign * angle}deg) translateX(${sign * shift}%)`
  return [
    { transform: frame(0, 0), opacity: 1, easing: EASE.out },
    { transform: frame(4, 1.5), opacity: 1, offset: 0.12, easing: EASE.soft },
    { transform: frame(-58, -6), opacity: 1, offset: 0.78, easing: EASE.out },
    { transform: frame(-70, -10), opacity: 0 }
  ]
}

/** Returns the time (ms) at which the last piece lands. */
function jardin(c) {
  const { lite, variant } = c
  const t0 = lite ? 350 : 1000
  c.photoParts().forEach(el => c.A(el, [{ scale: 1.14 }, { scale: 1 }], { duration: lite ? 1800 : 2600, easing: EASE.expo }))

  const g = c.geometry
  if (g && lite) {
    for (const [el, sign] of [[g.left, -1], [g.right, 1]]) c.A(el, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${sign * -8}% 0` }], { duration: 600, easing: EASE.out })
  } else if (g) {
    const seam = c.extra('i', 'inv-e-seam')
    seam.style.left = `${g.cx}px`
    seam.style.top = `${g.s.y + g.s.h * 0.06}px`
    seam.style.height = `${g.s.h * 0.88}px`
    c.A(seam, [{ opacity: 0, scale: '1 0.4' }, { opacity: 1, scale: '1 1', offset: 0.5 }, { opacity: 0, scale: '3 1' }], { duration: 900 })
    c.A(g.left, door(-1, g.half), { delay: 450, duration: 1500 })
    c.A(g.right, door(1, -g.half), { delay: 450, duration: 1500 })
  }

  for (const el of c.roles('accent')) {
    if (variant === 'arch') {
      c.set(el, 'transform-origin', '50% 60%')
      c.A(el, [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], { delay: t0, duration: 1100, easing: EASE.expo })
    } else if (variant === 'half') {
      c.A(el, [{ opacity: 0, translate: '0 -22px', scale: 1.08 }, { opacity: 1, translate: '0 0', scale: 1 }], { delay: t0 + 100, duration: 1100, easing: EASE.expo })
    } else if (el.tagName === 'IMG') {
      // full-bleed: the corner flowers unfurl from the edge they hang from
      const at = el.getBoundingClientRect()
      const side = at.left + at.width / 2 < window.innerWidth / 2 ? -1 : 1
      c.set(el, 'transform-origin', '50% 0')
      c.A(el, [{ opacity: 0, rotate: `${-14 * side}deg`, scale: 0.7 }, { opacity: 1, rotate: '0deg', scale: 1 }], { delay: t0, duration: 1300, easing: EASE.expo })
    } else {
      c.A(el, [{ opacity: 0 }, { opacity: 1 }], { delay: t0, duration: 800, easing: EASE.out })
    }
  }

  // petals fall from above and settle where they live; butterflies flutter in from the sides
  c.bits().forEach((el, i) => {
    const sign = i % 2 ? 1 : -1
    const delay = t0 + 300 + i * 170
    if (lite) c.A(el, [{ opacity: 0 }, { opacity: 1 }], { delay, duration: 700, easing: EASE.out })
    else if (isFlyer(el)) c.A(el, [{ opacity: 0, translate: `${sign * 160}px 40px`, scale: 0.6 }, { opacity: 1, translate: `${sign * 50}px -34px`, scale: 0.9, offset: 0.55 }, { opacity: 1, translate: '0 0', scale: 1 }], { delay, duration: 1700, easing: EASE.out })
    else c.A(el, [{ opacity: 0, translate: `${sign * -30}px -240px`, rotate: `${sign * 70}deg` }, { opacity: 1, offset: 0.2 }, { opacity: 1, translate: '0 0', rotate: '0deg' }], { delay, duration: 2000, easing: EASE.out })
  })

  c.roles('eyebrow').forEach(el => c.A(el, [{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { delay: t0 + 500, duration: 700 }))
  c.roles('title').forEach(el => c.A(el, [{ opacity: 0, translate: '0 20px' }, { opacity: 1, translate: '0 0' }], { delay: t0 + 700, duration: 1000, easing: EASE.expo }))
  c.roles('phrase').forEach(el => c.A(el, [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], { delay: t0 + 1200, duration: 700 }))
  c.roles('ambient').forEach(el => c.A(el, [{ opacity: 0 }, { opacity: 1 }], { delay: t0 + 800, duration: 1000, easing: EASE.out }))
  return t0 + 2500
}

export const ENTRANCES = { jardin }

/* ---------------------------------------------------------------- the engine ---------- */
function packageReady(root) {
  const state = () => root.getAttribute('data-inv-pkg')
  if (state() === 'ready') return Promise.resolve(true)
  if (state() !== 'loading') return Promise.resolve(false)
  return new Promise(resolve => {
    let timer
    const observer = new MutationObserver(() => state() !== 'loading' && done(state() === 'ready'))
    const done = value => {
      observer.disconnect()
      clearTimeout(timer)
      resolve(value)
    }
    timer = setTimeout(() => done(false), PACKAGE_MAX)
    observer.observe(root, { attributes: true, attributeFilter: ['data-inv-pkg'] })
  })
}

/**
 * Starts the entrance of a package cover, if its template asked for one.
 * @param {HTMLElement} cover the cover section wrapper
 * `data-entrance="video"` also needs `options.entrance` (the package's `{ type: 'video', video }` payload).
 * @param {{ key?: string, tt?: Function, onMusic?: Function, replay?: boolean, entrance?: object }} options
 * @returns {() => void} clean-up (idempotent)
 */
export function startEntrance(cover, options = {}) {
  const host = cover?.querySelector?.('[data-entrance]')
  const root = cover?.closest?.('.inv-root')
  const name = host?.dataset.entrance
  const isVideo = name === 'video'
  if (!host || !root || (isVideo ? options.entrance?.type !== 'video' : !Object.hasOwn(ENTRANCES, name))) return NOOP
  // Hidden tab, or the page was restored scrolled / opened on an anchor: the cover is not on screen, nothing to stage.
  if (document.hidden || (window.scrollY || 0) > 8) return NOOP

  const mode = entranceMode()
  // Reduced motion or Save-Data: the video entrance is a plain button, and nothing of the video is downloaded.
  const plain = mode === 'reduced' || (isVideo && !!navigator.connection?.saveData)
  const seen = !options.replay && wasSeen(options.key)
  let scene = null
  let flashed = false
  const timers = []
  const offs = []
  const anims = []
  const extras = []
  const touched = []
  let gate = null
  let geometry = null
  let disposed = false
  let opened = false
  let overflow = null

  const set = (el, prop, value, priority = '') => {
    el.style.setProperty(prop, value, priority)
    touched.push([el, prop])
  }
  const roles = role => [...host.querySelectorAll(`[data-entrance-role="${role}"]`)].filter(el => visible(el) && movable(el))
  const hero = root.dataset.invOptHero
  const c = {
    cover,
    host,
    variant: HEROES.includes(hero) ? hero : 'arch',
    lite: mode === 'lite',
    get geometry() {
      return geometry
    },
    roles,
    set,
    one: role => roles(role)[0],
    photoParts: () => [...(host.querySelector('[data-q="cover-photo"]')?.children ?? [])],
    bits: () => roles('bits').flatMap(el => [...el.children]),
    extra(tag, className) {
      const el = document.createElement(tag)
      el.className = className
      geometry.parent.appendChild(el)
      extras.push(el)
      return el
    },
    A(el, keyframes, timing = {}) {
      // Several stops: the effect easing would warp the whole timeline, so it moves onto each stop.
      let frames = keyframes
      let easing = timing.easing ?? EASE.out
      if (keyframes.length > 2) {
        frames = keyframes.map(frame => ({ easing, ...frame }))
        easing = 'linear'
      }
      set(el, 'will-change', 'transform, opacity')
      const animation = el.animate(frames, { fill: 'both', ...timing, easing })
      anims.push(animation)
      return animation
    }
  }

  function unlock() {
    if (overflow === null) return
    document.documentElement.style.overflow = overflow
    overflow = null
  }

  /** Puts the two doors over the stage (plus a margin, never wider than their parent), measured now: no fixed rem. */
  function placeCurtains() {
    const left = c.one('curtain-left')
    const right = c.one('curtain-right')
    if (!left || !right) return (geometry = null)
    const parent = left.offsetParent ?? left.parentElement // null only where there is no layout
    const stage = c.one('stage') ?? host.querySelector('[data-q="cover-photo"]') ?? host
    const s = box(stage, parent)
    const total = Math.min(parent.clientWidth || s.w + 64, s.w + 64)
    const cx = s.x + s.w / 2
    for (const [el, x, origin] of [[left, cx - total / 2, '0 50%'], [right, cx, '100% 50%']]) {
      set(el, 'left', `${x}px`)
      set(el, 'top', `${s.y}px`)
      set(el, 'width', `${total / 2}px`)
      set(el, 'height', `${s.h}px`)
      set(el, 'transform-origin', origin)
    }
    return (geometry = { left, right, parent, s, cx, half: total / 2 })
  }

  function end() {
    if (disposed) return
    disposed = true
    timers.forEach(clearTimeout)
    offs.forEach(off => off())
    anims.forEach(animation => {
      try {
        animation.cancel()
      } catch {
        /* already gone */
      }
    })
    scene?.destroy()
    extras.forEach(el => el.remove())
    gate?.remove()
    host.removeAttribute('inert')
    unlock()
    touched.forEach(([el, prop]) => el.style.removeProperty(prop))
    root.removeAttribute('data-e-video')
    root.removeAttribute(ENTRANCE_ATTR)
    root.removeAttribute(PENDING_ATTR)
  }
  const listen = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts)
    offs.push(() => target.removeEventListener(type, fn, opts))
  }
  const whenDone = () => Promise.all(anims.map(animation => animation.finished.catch(NOOP))).then(end)

  /** Second visit: no gate, no staging; the pieces just fade in. */
  function calm() {
    root.setAttribute(ENTRANCE_ATTR, 'running')
    hideCurtains()
    root.removeAttribute(PENDING_ATTR)
    if (mode === 'reduced') return end()
    const targets = ['eyebrow', 'title', 'phrase', 'accent', 'ambient'].flatMap(roles).concat(c.bits())
    targets.forEach(el => c.A(el, [{ opacity: 0 }, { opacity: 1 }], { duration: CALM_MS, easing: EASE.out }))
    whenDone()
  }

  function run() {
    root.setAttribute(ENTRANCE_ATTR, 'running')
    placeCurtains()
    const total = ENTRANCES[name](c)
    const faster = event => {
      if (event.repeat) return
      anims.forEach(animation => {
        try {
          animation.updatePlaybackRate(SPEED_UP)
        } catch {
          /* finished */
        }
      })
    }
    for (const type of ['pointerdown', 'wheel', 'touchstart', 'keydown']) listen(window, type, faster, { once: true, passive: true })
    listen(document, 'visibilitychange', () => document.hidden && anims.forEach(animation => animation.finish()))
    timers.push(setTimeout(end, total + 1500))
    whenDone()
  }

  /** A cream flash grows from the centre; under it the video goes away, and the flash fades onto the live invitation. */
  function flash() {
    if (flashed || disposed) return
    flashed = true
    const el = createFlash(options.entrance.video.glow)
    cover.appendChild(el)
    extras.push(el)
    const grow = c.A(el, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1.4, offset: 0.55 }, { opacity: 1, scale: 2.8 }], { duration: FLASH_MS, easing: EASE.soft })
    grow.finished
      .then(() => {
        if (disposed) return
        scene.destroy()
        gate?.remove()
        host.removeAttribute('inert')
        unlock()
        return c.A(el, [{ opacity: 1, scale: 2.8 }, { opacity: 0, scale: 2.8 }], { duration: FLASH_OUT_MS, easing: 'ease-out' }).finished.then(end)
      })
      .catch(NOOP) // cancelled by end()
  }

  /** The tap: play() is called straight from it (browsers only start media from a gesture). */
  function playVideo() {
    root.setAttribute(ENTRANCE_ATTR, 'running')
    const { video, words } = scene
    watchPlayback(video, timers, flash)
    try {
      video.play()?.catch(flash)
    } catch {
      flash()
    }
    gate.style.pointerEvents = 'none'
    for (const el of [words, gate]) c.A(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out' })
    const skip = event => !event.repeat && flash()
    for (const type of ['pointerdown', 'wheel', 'touchstart', 'keydown']) listen(window, type, skip, { passive: true })
    listen(document, 'visibilitychange', () => document.hidden && end())
    timers.push(setTimeout(end, VIDEO_LIMIT))
  }

  function open(animated) {
    if (opened || disposed) return
    opened = true
    if (!options.replay) markSeen(options.key)
    // The very same gesture: the browser only allows sound from a tap.
    try {
      options.onMusic?.()
    } catch {
      /* the music has its own button */
    }
    if (animated && scene) return playVideo()
    gate?.remove()
    host.removeAttribute('inert')
    unlock()
    if (animated && !plain && !isVideo) run()
    else end()
  }

  const hideCurtains = () => ['curtain-left', 'curtain-right'].flatMap(roles).forEach(el => set(el, 'display', 'none', 'important'))

  function showGate() {
    if (isVideo || mode === 'reduced') hideCurtains()
    if (isVideo && !plain) {
      scene = createVideoScene(options.entrance, ['eyebrow', 'title', 'phrase'].flatMap(roles))
      // The video layer covers the page, so the template's pieces keep their own look underneath.
      root.setAttribute('data-e-video', '')
      cover.appendChild(scene.layer)
    }
    const simple = !scene && (plain || !placeCurtains())
    const tt = options.tt ?? (key => key)
    gate = document.createElement('div')
    gate.className = 'inv-e-gate'
    gate.setAttribute('data-inv-system-ui', '')
    if (scene) gate.setAttribute('data-video', '')
    if (simple) gate.setAttribute('data-solid', '')
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'inv-e-gate__open'
    button.textContent = tt('entrance.open')
    button.setAttribute('aria-label', tt('entrance.openLabel'))
    button.addEventListener('click', () => open(true))
    const skip = document.createElement('button')
    skip.type = 'button'
    skip.className = 'inv-e-gate__skip'
    skip.textContent = tt('entrance.skip')
    skip.addEventListener('click', () => open(false))
    gate.append(button, skip)
    cover.appendChild(gate)
    host.setAttribute('inert', '')
    overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    root.removeAttribute(PENDING_ATTR)
    if (!simple && !scene) listen(window, 'resize', placeCurtains)
  }

  async function settle() {
    const photos = [...host.querySelectorAll('img')].filter(visible).map(img => img.decode?.().catch(NOOP))
    if (isVideo && !plain && !seen) {
      const poster = new Image()
      poster.src = options.entrance.video.poster
      photos.push(poster.decode?.().catch(NOOP))
    }
    const ready = Promise.all([document.fonts?.ready, ...photos])
    await Promise.race([ready, new Promise(resolve => timers.push(setTimeout(resolve, READY_MAX)))])
  }

  // Staged from the first frame: no flash of the finished cover.
  root.setAttribute(ENTRANCE_ATTR, 'gate')
  root.setAttribute(PENDING_ATTR, '')
  ;(async () => {
    try {
      if (!(await packageReady(root)) || disposed) return end()
      timers.push(setTimeout(() => !gate && !opened && end(), WATCHDOG))
      await settle()
      if (disposed) return
      if (seen) calm()
      else showGate()
    } catch {
      end()
    }
  })()
  return end
}
