import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CALM_MS, ENTRANCES, READY_MAX, VISIT_TTL, WATCHDOG, entranceMode, markSeen, movable, startEntrance, visitKey, wasSeen } from '../entrance'

const KEY = visitKey('xv', 'VAL001')
let anims
let cleanups

/** A WAAPI stand-in: the test decides when each animation finishes. */
function fakeAnimate() {
  return vi.fn(function (keyframes, timing) {
    let finish
    const animation = { keyframes, timing, target: this, finished: new Promise(resolve => (finish = resolve)), updatePlaybackRate: vi.fn(), cancel: vi.fn(), finish: vi.fn(() => finish()) }
    animation.done = finish
    anims.push(animation)
    return animation
  })
}

function page({ hero = 'arch', photo = true, curtains = true, roles = true, pkg = 'ready', name = 'jardin', extra = '' } = {}) {
  document.body.innerHTML = `
    <div class="inv-root" data-inv-pkg="${pkg}" data-inv-opt-hero="${hero}">
      <header class="inv-pkg" id="cover">
        <div class="pkg-cover" ${name ? `data-entrance="${name}"` : ''}>
          ${roles ? '<div data-entrance-role="ambient"></div><div data-entrance-role="bits"><img src="petal-1.webp" class="pkg-bit--drift"><img src="butterfly-1.webp" class="pkg-bit--sway"><img src="petal-2.webp"></div>' : ''}
          <div class="pkg-hero">
            <div data-entrance-role="stage"><div class="pkg-photo"><div class="inv-q inv-q--cover-photo" data-q="cover-photo">${photo ? '<img class="inv-cover__image">' : '<span class="inv-q-photo__tint"></span><span class="inv-q-photo__emblem">XV</span>'}</div></div>
              <img data-entrance-role="accent" class="pkg-arch"><img data-entrance-role="accent" class="pkg-garland"></div>
            ${curtains ? '<img data-entrance-role="curtain-left" src="l.webp"><img data-entrance-role="curtain-right" src="r.webp">' : ''}
            <div data-entrance-role="accent" class="pkg-veil"></div><img data-entrance-role="accent" class="pkg-bloom">
            <p data-entrance-role="eyebrow">Te invito</p><h1 data-entrance-role="title">Valentina</h1><p data-entrance-role="phrase">Frase</p>
          </div>
          ${extra}
          <div class="inv-q" data-q="cta"><button>RSVP</button></div>
        </div>
      </header>
    </div>`
  return { root: document.querySelector('.inv-root'), cover: document.getElementById('cover'), host: document.querySelector('[data-entrance]') }
}

const settle = () => vi.waitFor(() => expect(document.querySelector('.inv-e-gate')).not.toBeNull())
const mode = (o = {}) => {
  vi.stubGlobal('matchMedia', () => ({ matches: !!o.reduced }))
  vi.stubGlobal('navigator', { hardwareConcurrency: o.cores ?? 8, connection: { saveData: !!o.saveData } })
}
const start = (p, options = {}) => {
  const stop = startEntrance(p.cover, { key: KEY, tt: key => key, onMusic: vi.fn(), ...options })
  cleanups.push(stop)
  return stop
}
const finishAll = async () => {
  anims.forEach(a => a.done())
  await vi.waitFor(() => expect(document.querySelector('.inv-root').hasAttribute('data-inv-entrance')).toBe(false))
}

beforeEach(() => {
  anims = []
  cleanups = []
  localStorage.clear()
  Element.prototype.animate = fakeAnimate()
  Element.prototype.getClientRects = () => [{}]
  mode()
})
afterEach(() => {
  cleanups.forEach(stop => stop())
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.documentElement.style.overflow = ''
  document.body.innerHTML = ''
  delete Element.prototype.animate
  delete document.fonts
  Object.defineProperty(document, 'hidden', { value: false, configurable: true })
})

describe('once per visit storage', () => {
  it('remembers a visit for 12 hours, per event and guest', () => {
    expect(visitKey('a', 'b')).not.toBe(visitKey('a', 'c'))
    expect(visitKey()).toBe('inv:entrance:event:guest')
    expect(wasSeen(KEY)).toBe(false)
    markSeen(KEY, 1000)
    expect(wasSeen(KEY, 1000 + VISIT_TTL - 1)).toBe(true)
    expect(wasSeen(KEY, 1000 + VISIT_TTL)).toBe(false)
    expect(wasSeen(KEY, 500)).toBe(false)
  })

  it('treats a missing or broken storage as "never seen"', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } })
    expect(wasSeen(KEY)).toBe(false)
    expect(() => markSeen(KEY)).not.toThrow()
  })
})

describe('entranceMode', () => {
  it('is full on a normal device', () => expect(entranceMode()).toBe('full'))
  it('is reduced with reduced motion or without WAAPI', () => {
    mode({ reduced: true })
    expect(entranceMode()).toBe('reduced')
    mode()
    delete Element.prototype.animate
    expect(entranceMode()).toBe('reduced')
  })
  it('is lite on Save-Data, few cores or without individual transform properties', () => {
    mode({ saveData: true })
    expect(entranceMode()).toBe('lite')
    mode({ cores: 4 })
    expect(entranceMode()).toBe('lite')
    mode()
    vi.stubGlobal('CSS', { supports: () => false })
    expect(entranceMode()).toBe('lite')
    vi.stubGlobal('CSS', {})
    expect(entranceMode()).toBe('full')
  })
})

describe('movable', () => {
  it('never moves a system block nor a container of one, but the stage with the cover photo is fine', () => {
    const p = page()
    expect(movable(p.host.querySelector('[data-q="cta"]'))).toBe(false)
    expect(movable(p.host)).toBe(false)
    expect(movable(p.host.querySelector('[data-entrance-role="stage"]'))).toBe(true)
    expect(movable(p.host.querySelector('[data-entrance-role="title"]'))).toBe(true)
  })
})

describe('startEntrance: when there is nothing to stage', () => {
  it('does nothing without data-entrance, with an unknown entrance, without .inv-root, on a hidden tab or a scrolled page', () => {
    for (const setup of [() => page({ name: '' }), () => page({ name: 'nope' })]) {
      const p = setup()
      start(p)
      expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
    }
    const p = page()
    expect(startEntrance(p.cover.cloneNode(true))).toBeTypeOf('function')
    expect(startEntrance(null)).toBeTypeOf('function')
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    start(p)
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
    vi.stubGlobal('scrollY', 300)
    start(p)
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
    vi.stubGlobal('scrollY', undefined)
    expect(ENTRANCES.jardin).toBeTypeOf('function')
  })
})

describe('the gate', () => {
  it('stages the cover at once, then shows the gate after the package is ready', async () => {
    const p = page()
    start(p)
    expect(p.root.getAttribute('data-inv-entrance')).toBe('gate')
    expect(p.root.hasAttribute('data-e-pending')).toBe(true)
    await settle()
    expect(p.root.hasAttribute('data-e-pending')).toBe(false)
    const gate = document.querySelector('.inv-e-gate')
    expect(gate.hasAttribute('data-inv-system-ui')).toBe(true)
    expect(gate.hasAttribute('data-solid')).toBe(false)
    const open = gate.querySelector('.inv-e-gate__open')
    expect(open.tagName).toBe('BUTTON')
    expect(open.textContent).toBe('entrance.open')
    expect(open.getAttribute('aria-label')).toBe('entrance.openLabel')
    expect(gate.querySelector('.inv-e-gate__skip').textContent).toBe('entrance.skip')
    expect(p.host.hasAttribute('inert')).toBe(true)
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(p.host.querySelector('[data-entrance-role="curtain-left"]').style.height).toBe('0px')
  })

  it('works without a translator and re-places the doors when the window resizes', async () => {
    const p = page()
    startEntrance(p.cover, { key: KEY })
    cleanups.push(() => {})
    await settle()
    expect(document.querySelector('.inv-e-gate__open').textContent).toBe('entrance.open')
    const left = p.host.querySelector('[data-entrance-role="curtain-left"]')
    left.style.top = '9px'
    window.dispatchEvent(new Event('resize'))
    expect(left.style.top).toBe('0px')
  })

  it('falls back to a solid gate when the template has no doors', async () => {
    const p = page({ curtains: false })
    start(p)
    await settle()
    expect(document.querySelector('.inv-e-gate').hasAttribute('data-solid')).toBe(true)
  })

  it('waits for the fonts but never longer than READY_MAX', async () => {
    vi.useFakeTimers()
    document.fonts = { ready: new Promise(() => {}) }
    const p = page()
    start(p)
    await vi.advanceTimersByTimeAsync(READY_MAX - 100)
    expect(document.querySelector('.inv-e-gate')).toBeNull()
    expect(p.root.hasAttribute('data-e-pending')).toBe(true)
    await vi.advanceTimersByTimeAsync(200)
    expect(document.querySelector('.inv-e-gate')).not.toBeNull()
  })
})

describe('waiting for the package', () => {
  it('starts once the CSS lands', async () => {
    const p = page({ pkg: 'loading' })
    start(p)
    await Promise.resolve()
    expect(document.querySelector('.inv-e-gate')).toBeNull()
    p.root.setAttribute('data-inv-pkg', 'ready')
    await settle()
  })

  it('gives up when the package is rejected, absent or too slow', async () => {
    const failed = page({ pkg: 'loading' })
    start(failed)
    failed.root.setAttribute('data-inv-pkg', 'failed')
    await vi.waitFor(() => expect(failed.root.hasAttribute('data-inv-entrance')).toBe(false))
    const absent = page({ pkg: '' })
    absent.root.removeAttribute('data-inv-pkg')
    start(absent)
    await vi.waitFor(() => expect(absent.root.hasAttribute('data-inv-entrance')).toBe(false))
    vi.useFakeTimers()
    const slow = page({ pkg: 'loading' })
    start(slow)
    await vi.advanceTimersByTimeAsync(8100)
    expect(slow.root.hasAttribute('data-inv-entrance')).toBe(false)
  })
})

describe('the tap', () => {
  it('starts the music in the same call as the tap, remembers the visit and runs the choreography', async () => {
    const p = page()
    const onMusic = vi.fn()
    start(p, { onMusic })
    await settle()
    const order = []
    onMusic.mockImplementation(() => order.push(['music', document.querySelector('.inv-e-gate') !== null, anims.length]))
    document.querySelector('.inv-e-gate__open').click()
    expect(order).toEqual([['music', true, 0]]) // sync with the gesture, before anything is animated
    expect(localStorage.getItem(KEY)).not.toBeNull()
    expect(p.root.getAttribute('data-inv-entrance')).toBe('running')
    expect(document.querySelector('.inv-e-gate')).toBeNull()
    expect(p.host.hasAttribute('inert')).toBe(false)
    expect(document.documentElement.style.overflow).toBe('')
    // Only pieces and the photo's parts move; the system blocks never do.
    expect(anims.length).toBeGreaterThan(10)
    expect(anims.every(a => !a.target.matches('[data-q], [data-inv-native]'))).toBe(true)
    // both doors swing in depth, around their outer edge, with the vanishing point at the seam
    const doors = anims.filter(a => a.target.matches('[data-entrance-role^="curtain"]'))
    expect(doors).toHaveLength(2)
    expect(doors[0].keyframes[1].transform).toContain('rotateY(-4deg)')
    expect(doors[1].keyframes[2].transform).toContain('rotateY(-58deg)')
    // the individual properties and opacity only
    const used = new Set(anims.flatMap(a => a.keyframes.flatMap(k => Object.keys(k))))
    expect([...used].every(k => ['opacity', 'translate', 'scale', 'rotate', 'transform', 'offset', 'easing'].includes(k))).toBe(true)
    await finishAll()
    expect(document.querySelector('.inv-e-seam')).toBeNull()
    expect(p.host.querySelector('[data-entrance-role="curtain-left"]').style.length).toBe(0)
    expect(anims.every(a => a.cancel.mock.calls.length === 1)).toBe(true)
    expect(p.host.querySelector('.pkg-veil').style.length).toBe(0)
  })

  it('a second tap does nothing', async () => {
    const p = page()
    const onMusic = vi.fn()
    start(p, { onMusic })
    await settle()
    const open = document.querySelector('.inv-e-gate__open')
    open.click()
    open.click()
    expect(onMusic).toHaveBeenCalledTimes(1)
  })

  it('"Abrir sin animación" opens at once, with the music, and animates nothing', async () => {
    const p = page()
    const onMusic = vi.fn()
    start(p, { onMusic })
    await settle()
    document.querySelector('.inv-e-gate__skip').click()
    expect(onMusic).toHaveBeenCalledTimes(1)
    expect(anims).toHaveLength(0)
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
    expect(document.querySelector('.inv-e-gate')).toBeNull()
  })

  it('a music player that throws does not stop the opening', async () => {
    const p = page()
    start(p, { onMusic: () => { throw new Error('no player') } })
    await settle()
    document.querySelector('.inv-e-gate__open').click()
    expect(p.root.getAttribute('data-inv-entrance')).toBe('running')
  })

  it('a preview or ?entrance=replay plays every time and never marks the visit', async () => {
    markSeen(KEY)
    const p = page()
    start(p, { replay: true })
    await settle()
    localStorage.clear()
    document.querySelector('.inv-e-gate__open').click()
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('the safety timer ends an entrance whose animations never finish', async () => {
    vi.useFakeTimers()
    const p = page()
    start(p)
    await vi.advanceTimersByTimeAsync(10)
    document.querySelector('.inv-e-gate__open').click()
    await vi.advanceTimersByTimeAsync(ENTRANCES.jardin.length + 6000)
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
  })
})

describe('interruption', () => {
  it('any tap, wheel or key during the opening speeds everything up x10, once; a held key does not', async () => {
    const p = page()
    start(p)
    await settle()
    document.querySelector('.inv-e-gate__open').click()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true }))
    expect(anims.every(a => a.updatePlaybackRate.mock.calls.length === 0)).toBe(true)
    window.dispatchEvent(new Event('pointerdown'))
    expect(anims.every(a => a.updatePlaybackRate.mock.calls[0]?.[0] === 10)).toBe(true)
    await finishAll()
  })

  it('survives an animation that already finished', async () => {
    const p = page()
    start(p)
    await settle()
    document.querySelector('.inv-e-gate__open').click()
    anims[0].updatePlaybackRate.mockImplementation(() => { throw new Error('finished') })
    window.dispatchEvent(new Event('wheel'))
    await finishAll()
  })

  it('a tab that goes to the background jumps to the end', async () => {
    const p = page()
    start(p)
    await settle()
    document.querySelector('.inv-e-gate__open').click()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(anims.every(a => a.finish.mock.calls.length === 0)).toBe(true)
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(anims.every(a => a.finish.mock.calls.length === 1)).toBe(true)
    await vi.waitFor(() => expect(p.root.hasAttribute('data-inv-entrance')).toBe(false))
  })
})

describe('second visit', () => {
  it('has no gate: the pieces fade in for 350 ms, the music is left to its button', async () => {
    markSeen(KEY)
    const p = page()
    const onMusic = vi.fn()
    start(p, { onMusic })
    await vi.waitFor(() => expect(anims.length).toBeGreaterThan(0))
    expect(document.querySelector('.inv-e-gate')).toBeNull()
    expect(p.root.getAttribute('data-inv-entrance')).toBe('running')
    expect(p.root.hasAttribute('data-e-pending')).toBe(false)
    expect(anims.every(a => a.timing.duration === CALM_MS)).toBe(true)
    expect(p.host.querySelector('[data-entrance-role="curtain-left"]').style.display).toBe('none')
    await finishAll()
    expect(onMusic).not.toHaveBeenCalled()
    expect(p.host.querySelector('[data-entrance-role="curtain-left"]').style.display).toBe('')
  })

  it('under reduced motion it just shows everything', async () => {
    mode({ reduced: true })
    markSeen(KEY)
    const p = page()
    start(p)
    await vi.waitFor(() => expect(p.root.hasAttribute('data-inv-entrance')).toBe(false))
    expect(anims).toHaveLength(0)
  })
})

describe('reduced motion', () => {
  it('shows a plain button; the tap opens at once and starts the music', async () => {
    mode({ reduced: true })
    const p = page()
    const onMusic = vi.fn()
    start(p, { onMusic })
    await settle()
    expect(document.querySelector('.inv-e-gate').hasAttribute('data-solid')).toBe(true)
    expect(p.host.querySelector('[data-entrance-role="curtain-left"]').style.display).toBe('none')
    document.querySelector('.inv-e-gate__open').click()
    expect(onMusic).toHaveBeenCalledTimes(1)
    expect(anims).toHaveLength(0)
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
  })
})

describe('lite', () => {
  it('uses fewer pieces: no seam, no 3D doors, a plain fade for the bits', async () => {
    const run = async () => {
      anims = []
      localStorage.clear()
      const p = page()
      const stop = start(p)
      await settle()
      document.querySelector('.inv-e-gate__open').click()
      const out = { count: anims.length, seam: !!document.querySelector('.inv-e-seam'), transforms: anims.some(a => a.keyframes.some(k => k.transform)) }
      stop()
      return out
    }
    const full = await run()
    mode({ saveData: true })
    const lite = await run()
    expect(full.seam).toBe(true)
    expect(full.transforms).toBe(true)
    expect(lite.seam).toBe(false)
    expect(lite.transforms).toBe(false)
    expect(lite.count).toBeLessThanOrEqual(full.count)
  })

  it('lite without doors still runs', async () => {
    mode({ cores: 2 })
    const p = page({ curtains: false })
    start(p)
    await settle()
    document.querySelector('.inv-e-gate__open').click()
    await finishAll()
  })
})

describe('the three hero variants and the empty photo', () => {
  it.each(['arch', 'half', 'full'])('runs the %s variant and cleans up after itself', async hero => {
    const p = page({ hero })
    start(p)
    await settle()
    document.querySelector('.inv-e-gate__open').click()
    const accents = anims.filter(a => a.target.matches('[data-entrance-role="accent"]'))
    expect(accents.length).toBeGreaterThan(0)
    if (hero === 'half') expect(accents[0].keyframes[0].translate).toBe('0 -22px')
    if (hero === 'arch') expect(accents[0].keyframes[0].scale).toBe(0.94)
    if (hero === 'full') {
      expect(accents.some(a => a.keyframes[0].rotate)).toBe(true)
      expect(accents.some(a => !a.keyframes[0].rotate)).toBe(true)
    }
    await finishAll()
  })

  it('an unknown variant falls back to the arch; with no photo the initials parts are scaled instead', async () => {
    const p = page({ hero: 'weird', photo: false })
    start(p)
    await settle()
    document.querySelector('.inv-e-gate__open').click()
    const parts = anims.filter(a => a.target.matches('.inv-q-photo__tint, .inv-q-photo__emblem'))
    expect(parts).toHaveLength(2)
    expect(anims.some(a => a.keyframes[0].scale === 0.94)).toBe(true)
    await finishAll()
  })

  it('does not touch a role that wraps a system block', async () => {
    const p = page({ extra: '<div data-entrance-role="accent" id="trap"><div class="inv-q" data-q="rsvp"></div></div>' })
    start(p)
    await settle()
    document.querySelector('.inv-e-gate__open').click()
    expect(anims.some(a => a.target.id === 'trap')).toBe(false)
    await finishAll()
  })

  it('without roles there is nothing to move but it still opens and ends', async () => {
    const p = page({ roles: false, curtains: false })
    start(p)
    await settle()
    document.querySelector('.inv-e-gate__open').click()
    await finishAll()
  })
})

describe('dispose', () => {
  it('can be called before, during and after, and restores the page', async () => {
    const p = page()
    const stop = start(p)
    stop()
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
    await Promise.resolve()
    expect(document.querySelector('.inv-e-gate')).toBeNull()

    const q = page()
    const stop2 = start(q)
    await settle()
    stop2()
    stop2()
    expect(document.querySelector('.inv-e-gate')).toBeNull()
    expect(document.documentElement.style.overflow).toBe('')
    expect(q.host.hasAttribute('inert')).toBe(false)
    q.cover.dispatchEvent(new Event('click'))
  })

  it('an error while staging ends the entrance instead of leaving the cover hidden', async () => {
    const p = page()
    Element.prototype.animate = fakeAnimate()
    const broken = vi.spyOn(HTMLElement.prototype, 'appendChild').mockImplementation(() => { throw new Error('boom') })
    start(p)
    await vi.waitFor(() => expect(p.root.hasAttribute('data-inv-entrance')).toBe(false))
    broken.mockRestore()
  })
})

describe('edges of the staging', () => {
  const open = async p => {
    start(p)
    await settle()
    document.querySelector('.inv-e-gate__open').click()
  }

  it('a bit without a src is treated as a petal, and a corner flower on the right swings the other way', async () => {
    const p = page({ hero: 'full' })
    p.host.querySelector('[data-entrance-role="bits"]').insertAdjacentHTML('beforeend', '<span class="pkg-dot"></span>')
    p.host.querySelector('.pkg-bloom').getBoundingClientRect = () => ({ left: 900, top: 0, width: 100, height: 100 })
    await open(p)
    expect(anims.find(a => a.target.className === 'pkg-dot').keyframes[0].rotate).toBeDefined()
    expect(anims.find(a => a.target.className === 'pkg-bloom').keyframes[0].rotate).toBe('-14deg')
    await finishAll()
  })

  it.each([
    ['the cover photo when there is no stage', true, '[data-q="cover-photo"]'],
    ['the whole entrance when there is neither', false, '[data-entrance]']
  ])('the doors are measured on %s', async (_, keepPhoto, expected) => {
    const p = page()
    p.host.querySelector('[data-entrance-role="stage"]').removeAttribute('data-entrance-role')
    if (!keepPhoto) p.host.querySelector('[data-q="cover-photo"]').remove()
    const target = expected === '[data-entrance]' ? p.host : p.host.querySelector(expected)
    target.getBoundingClientRect = () => ({ left: 0, top: 40, width: 200, height: 300 })
    start(p)
    await settle()
    expect(p.host.querySelector('[data-entrance-role="curtain-left"]').style.height).toBe('300px')
  })

  it('the watchdog leaves a gate that is up alone', async () => {
    vi.useFakeTimers()
    const p = page()
    start(p)
    await vi.advanceTimersByTimeAsync(WATCHDOG + 100)
    expect(document.querySelector('.inv-e-gate')).not.toBeNull()
    expect(p.root.getAttribute('data-inv-entrance')).toBe('gate')
  })

  it('the watchdog ends a second visit whose fade never finishes', async () => {
    vi.useFakeTimers()
    markSeen(KEY)
    const p = page()
    start(p)
    await vi.advanceTimersByTimeAsync(WATCHDOG - 100)
    expect(p.root.getAttribute('data-inv-entrance')).toBe('running')
    await vi.advanceTimersByTimeAsync(200)
    expect(p.root.hasAttribute('data-inv-entrance')).toBe(false)
  })

  it('disposed while waiting for the fonts, no gate appears later', async () => {
    vi.useFakeTimers()
    let fontsArrive
    document.fonts = { ready: new Promise(resolve => (fontsArrive = resolve)) }
    const p = page()
    const stop = start(p)
    await vi.advanceTimersByTimeAsync(10)
    stop()
    fontsArrive()
    await vi.advanceTimersByTimeAsync(READY_MAX + 100)
    expect(document.querySelector('.inv-e-gate')).toBeNull()
  })
})
