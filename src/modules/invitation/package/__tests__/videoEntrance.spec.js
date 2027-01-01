import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FLASH_MS, FLASH_OUT_MS, VIDEO_LIMIT, markSeen, startEntrance, visitKey } from '../entrance'
import { FLASH_LEAD, START_TIMEOUT, createFlash, createVideoScene, watchPlayback } from '../videoEntrance'
import { readEntrance, readPackage } from '../usePackageTheme'

const KEY = visitKey('xv', 'VID')
const ENTRANCE = { type: 'video', video: { mp4: '/a/opening.mp4', webm: '/a/opening.webm', poster: '/a/poster.webp', glow: '#FFF6E6' } }
let anims
let cleanups
let play

function fakeAnimate() {
  return vi.fn(function (keyframes, timing) {
    let finish
    let fail
    const animation = { keyframes, timing, target: this, cancel: vi.fn(() => fail(new Error('cancelled'))), finish: vi.fn(() => finish()), updatePlaybackRate: vi.fn() }
    animation.finished = new Promise((resolve, reject) => ((finish = resolve), (fail = reject)))
    animation.finished.catch(() => {}) // the platform marks a cancelled `finished` as handled
    animation.done = () => finish()
    anims.push(animation)
    return animation
  })
}

function page({ curtains = false } = {}) {
  document.body.innerHTML = `
    <div class="inv-root" data-inv-pkg="ready">
      <header class="inv-pkg" id="cover">
        <div data-entrance="video">
          <p data-entrance-role="eyebrow">Te invito</p>
          <h1 id="t" data-entrance-role="title" style="color: red">Valentina <span id="s">XV</span></h1>
          <p data-entrance-role="phrase">Un jardín</p>
          ${curtains ? '<img data-entrance-role="curtain-left"><img data-entrance-role="curtain-right">' : ''}
        </div>
      </header>
    </div>`
  return { root: document.querySelector('.inv-root'), cover: document.getElementById('cover'), host: document.querySelector('[data-entrance]') }
}

const start = (p, options = {}) => {
  const stop = startEntrance(p.cover, { key: KEY, tt: k => k, onMusic: vi.fn(), entrance: ENTRANCE, ...options })
  cleanups.push(stop)
  return stop
}
const env = (o = {}) => {
  vi.stubGlobal('matchMedia', () => ({ matches: !!o.reduced }))
  vi.stubGlobal('navigator', { hardwareConcurrency: o.cores ?? 8, connection: { saveData: !!o.saveData } })
}
const gate = () => vi.waitFor(() => expect(document.querySelector('.inv-e-gate')).not.toBeNull())
const q = selector => document.querySelector(selector)
const tap = () => q('.inv-e-gate__open').click()
const progress = (time, duration = 4.1) => {
  const video = q('video')
  Object.defineProperty(video, 'currentTime', { value: time, configurable: true })
  Object.defineProperty(video, 'duration', { value: duration, configurable: true })
  video.dispatchEvent(new Event('timeupdate'))
}
const grows = () => anims.filter(a => a.target.classList.contains('inv-e-flash'))
const finishFlash = async () => {
  grows()[0].done()
  await vi.waitFor(() => expect(grows()).toHaveLength(2))
  grows()[1].done()
  await vi.waitFor(() => expect(q('.inv-root').hasAttribute('data-inv-entrance')).toBe(false))
}

beforeEach(() => {
  anims = []
  cleanups = []
  localStorage.clear()
  env()
  Element.prototype.animate = fakeAnimate()
  Element.prototype.getClientRects = () => [{}]
  play = vi.fn(() => Promise.resolve())
  HTMLMediaElement.prototype.play = play
  HTMLMediaElement.prototype.pause = vi.fn()
  HTMLMediaElement.prototype.load = vi.fn()
})
afterEach(() => {
  cleanups.forEach(stop => stop())
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
  document.documentElement.style.overflow = ''
  delete Element.prototype.animate
  Object.defineProperty(document, 'hidden', { value: false, configurable: true })
})

describe('readEntrance (package payload)', () => {
  const origin = window.location.origin
  const raw = { type: 'video', video: { mp4: '/p/a.mp4', webm: '/p/a.webm', poster: '/p/a.webp', glow: '#FFF6E6' } }
  it('resolves the files on the allowed origin', () => {
    const out = readEntrance(raw, origin)
    expect(out.video.mp4).toBe(`${origin}/p/a.mp4`)
    expect(out.video.webm).toBe(`${origin}/p/a.webm`)
    expect(out.video.glow).toBe('#FFF6E6')
    expect(readEntrance({ ...raw, video: { ...raw.video, webm: null, glow: 'url(x)' } }, origin).video).toMatchObject({ webm: null, glow: null })
  })
  it('is no entrance without mp4 and poster, with another type, off origin or when absent', () => {
    for (const bad of [null, undefined, {}, { type: 'jardin' }, { type: 'video' }, { type: 'video', video: { mp4: '/a.mp4' } }, { type: 'video', video: { poster: '/a.webp' } }, { type: 'video', video: { mp4: 'https://evil.test/a.mp4', poster: '/a.webp' } }]) {
      expect(readEntrance(bad, origin)).toBeNull()
    }
  })
  it('travels with the package', () => {
    const pkg = { slug: 'botanical', engineMin: 2, cssUrl: `${origin}/p/theme.css`, entrance: raw }
    expect(readPackage(pkg).entrance.type).toBe('video')
    expect(readPackage({ ...pkg, entrance: null }).entrance).toBeNull()
  })
})

describe('the scene pieces', () => {
  it('builds a muted inline video with webm first and copies of the words without ids, roles or inline styles', () => {
    const { host } = page()
    const scene = createVideoScene(ENTRANCE, [...host.children])
    const { video } = scene
    expect(video.muted).toBe(true)
    for (const name of ['muted', 'playsinline', 'preload', 'poster']) expect(video.hasAttribute(name)).toBe(true)
    expect(video.getAttribute('preload')).toBe('auto')
    expect([...video.children].map(s => s.getAttribute('type'))).toEqual(['video/webm', 'video/mp4'])
    expect(scene.words.querySelector('[id], [data-entrance-role], [style]')).toBeNull()
    expect(scene.words.textContent).toContain('Valentina')
    document.body.appendChild(scene.layer)
    scene.destroy()
    expect(video.children).toHaveLength(0)
    expect(video.hasAttribute('src')).toBe(false)
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalled()
    expect(document.contains(scene.layer)).toBe(false)
  })

  it('without a webm there is only the mp4, and a browser that cannot free the video is tolerated', () => {
    const scene = createVideoScene({ video: { ...ENTRANCE.video, webm: null } }, [])
    expect(scene.video.children).toHaveLength(1)
    HTMLMediaElement.prototype.pause = () => {
      throw new Error('no')
    }
    expect(() => scene.destroy()).not.toThrow()
  })

  it('the wash behind the words takes the glow colour, so it does not turn dark on a night palette', () => {
    expect(createVideoScene(ENTRANCE, []).layer.style.getPropertyValue('--e-glow')).toBe('#FFF6E6')
    const plain = { ...ENTRANCE, video: { ...ENTRANCE.video, glow: null } }
    expect(createVideoScene(plain, []).layer.style.getPropertyValue('--e-glow')).toBe('')
  })

  it('the flash takes the glow colour, or the page surface', () => {
    expect(createFlash('#abc').style.getPropertyValue('--e-glow')).toBe('#abc')
    expect(createFlash(null).style.getPropertyValue('--e-glow')).toBe('')
  })

  it('watches playback: stuck, failed, near the end and ended', () => {
    vi.useFakeTimers()
    const video = document.createElement('video')
    video.appendChild(document.createElement('source'))
    const done = vi.fn()
    watchPlayback(video, [], done)
    vi.advanceTimersByTime(START_TIMEOUT)
    expect(done).toHaveBeenCalledTimes(1)
    video.dispatchEvent(new Event('error'))
    video.lastElementChild.dispatchEvent(new Event('error'))
    video.dispatchEvent(new Event('ended'))
    expect(done).toHaveBeenCalledTimes(4)
  })
})

describe('video entrance: the gate', () => {
  it('shows the poster video over the page with the words and the two buttons, and preloads at once', async () => {
    const p = page({ curtains: true })
    start(p)
    await gate()
    const video = q('video')
    expect(video.getAttribute('preload')).toBe('auto')
    expect(video.getAttribute('poster')).toBe('/a/poster.webp')
    expect(q('.inv-e-video').hasAttribute('data-inv-system-ui')).toBe(true)
    expect(q('.inv-e-video__words').textContent).toContain('Un jardín')
    expect(q('.inv-e-gate').hasAttribute('data-video')).toBe(true)
    expect(q('.inv-e-gate').hasAttribute('data-solid')).toBe(false)
    expect(p.root.hasAttribute('data-e-video')).toBe(true)
    expect(p.host.querySelector('[data-entrance-role="curtain-left"]').style.display).toBe('none')
    expect(play).not.toHaveBeenCalled()
  })

  it('is nothing without the video payload', () => {
    const p = page()
    start(p, { entrance: null })
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
  })
})

describe('video entrance: the tap', () => {
  it('asks for the music and plays the video in the same call, fades the words, then flashes 0.6 s before the end and cleans up', async () => {
    const p = page()
    const order = []
    const onMusic = vi.fn(() => order.push('music'))
    play.mockImplementation(() => (order.push('play'), Promise.resolve()))
    start(p, { onMusic })
    await gate()
    tap()
    expect(order).toEqual(['music', 'play'])
    expect(p.root.getAttribute('data-inv-entrance')).toBe('running')
    expect(anims.map(a => a.target.className)).toEqual(['inv-e-video__words', 'inv-e-gate'])
    progress(1)
    expect(grows()).toHaveLength(0)
    progress(4.1 - FLASH_LEAD)
    expect(grows()).toHaveLength(1)
    expect(grows()[0].timing.duration).toBe(FLASH_MS)
    grows()[0].done()
    await vi.waitFor(() => expect(grows()).toHaveLength(2))
    expect(q('video')).toBeNull()
    expect(q('.inv-e-gate')).toBeNull()
    expect(p.host.hasAttribute('inert')).toBe(false)
    expect(document.documentElement.style.overflow).toBe('')
    expect(grows()[1].timing.duration).toBe(FLASH_OUT_MS)
    // only opacity and scale
    expect([...new Set(grows().flatMap(a => a.keyframes.flatMap(Object.keys)))].filter(k => !['opacity', 'scale', 'offset', 'easing'].includes(k))).toEqual([])
    grows()[1].done()
    await vi.waitFor(() => expect(p.root.hasAttribute('data-inv-entrance')).toBe(false))
    expect(q('.inv-e-flash')).toBeNull()
    expect(p.root.hasAttribute('data-e-video')).toBe(false)
    expect(localStorage.getItem(KEY)).not.toBeNull()
  })

  it('aims the flash with a timer between two timeupdate events', async () => {
    vi.useFakeTimers()
    const p = page()
    start(p)
    await vi.advanceTimersByTimeAsync(10)
    tap()
    progress(1)
    progress(1.2)
    await vi.advanceTimersByTimeAsync((4.1 - 1 - FLASH_LEAD) * 1000 + 5)
    expect(grows()).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(VIDEO_LIMIT)
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
  })

  it('jumps to the flash when nothing has advanced in 2 s', async () => {
    vi.useFakeTimers()
    const p = page()
    start(p)
    await vi.advanceTimersByTimeAsync(10)
    tap()
    await vi.advanceTimersByTimeAsync(START_TIMEOUT - 10)
    expect(grows()).toHaveLength(0)
    progress(0)
    await vi.advanceTimersByTimeAsync(20)
    expect(grows()).toHaveLength(1)
  })

  it.each([
    ['rejects', () => Promise.reject(new Error('blocked'))],
    ['throws', () => { throw new Error('no') }]
  ])('jumps to the flash when play() %s', async (_, impl) => {
    play.mockImplementation(impl)
    const p = page()
    start(p)
    await gate()
    tap()
    await vi.waitFor(() => expect(grows()).toHaveLength(1))
    await finishFlash()
  })

  it('a tap during the video skips to the flash, once; held keys do not', async () => {
    const p = page()
    start(p)
    await gate()
    tap()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true }))
    expect(grows()).toHaveLength(0)
    window.dispatchEvent(new Event('pointerdown'))
    window.dispatchEvent(new Event('pointerdown'))
    window.dispatchEvent(new Event('wheel'))
    expect(grows()).toHaveLength(1)
    await finishFlash()
  })

  it('a tab that goes to the background ends it at once', async () => {
    const p = page()
    start(p)
    await gate()
    tap()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(p.root.getAttribute('data-inv-entrance')).toBe('running')
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
    expect(q('video')).toBeNull()
  })

  it('disposing in the middle of the flash removes everything', async () => {
    const p = page()
    const stop = start(p)
    await gate()
    tap()
    window.dispatchEvent(new Event('pointerdown'))
    stop()
    await Promise.resolve()
    expect(q('video')).toBeNull()
    expect(q('.inv-e-flash')).toBeNull()
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
    window.dispatchEvent(new Event('pointerdown'))
    expect(grows()).toHaveLength(1)
  })

  it('"open without animation" starts the music and never plays the video', async () => {
    const p = page()
    const onMusic = vi.fn()
    start(p, { onMusic })
    await gate()
    q('.inv-e-gate__skip').click()
    expect(onMusic).toHaveBeenCalled()
    expect(play).not.toHaveBeenCalled()
    expect(q('video')).toBeNull()
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
  })
})

describe('video entrance: edges', () => {
  it('waits for the metadata before aiming the flash', async () => {
    start(page())
    await gate()
    tap()
    progress(1, NaN)
    expect(grows()).toHaveLength(0)
    progress(4, 4.1)
    expect(grows()).toHaveLength(1)
  })

  it('disposed right as the flash reaches full, it touches nothing afterwards', async () => {
    const p = page()
    const stop = start(p)
    await gate()
    tap()
    window.dispatchEvent(new Event('pointerdown'))
    grows()[0].done()
    stop()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(grows()).toHaveLength(1)
    expect(q('.inv-e-flash')).toBeNull()
  })
})

describe('video entrance: nothing is downloaded', () => {
  it.each([[{ reduced: true }], [{ saveData: true }]])('with %j: a plain button that opens at once', async setting => {
    env(setting)
    const images = []
    vi.stubGlobal('Image', class { set src(v) { images.push(v) } })
    const p = page()
    const onMusic = vi.fn()
    start(p, { onMusic })
    await gate()
    expect(q('video')).toBeNull()
    expect(images).toEqual([])
    expect(q('.inv-e-gate').hasAttribute('data-solid')).toBe(true)
    expect(document.body.innerHTML).not.toContain('opening')
    tap()
    expect(onMusic).toHaveBeenCalled()
    expect(play).not.toHaveBeenCalled()
    expect(anims).toHaveLength(0)
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
  })

  it('a second visit has no gate and no video either', async () => {
    markSeen(KEY)
    const images = []
    vi.stubGlobal('Image', class { set src(v) { images.push(v) } })
    const p = page()
    start(p)
    await vi.waitFor(() => expect(anims.length).toBeGreaterThan(0))
    expect(q('video')).toBeNull()
    expect(q('.inv-e-gate')).toBeNull()
    expect(images).toEqual([])
    anims.forEach(a => a.done())
    await vi.waitFor(() => expect(p.root.hasAttribute('data-inv-entrance')).toBe(false))
  })

  it('few cores still play the video', async () => {
    env({ cores: 2 })
    start(page())
    await gate()
    expect(q('video')).not.toBeNull()
  })
})
