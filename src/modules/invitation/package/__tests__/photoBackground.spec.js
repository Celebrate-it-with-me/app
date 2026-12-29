import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { readFileSync } from 'node:fs'
import SectionImage from '../SectionImage.vue'
import { SECTION_IMAGE_FAILED } from '../sectionImageKey'
import { cleanSectionImage } from '../sectionImage'
import { photoParallaxAllowed, photoShift, PHOTO_REACH, startBehaviors } from '../behaviors'
import { BLOCKS } from '../blocks'

const IMAGE = { srcset: [{ url: 'https://cdn.test/a-480.webp', w: 480 }, { url: 'https://cdn.test/a-960.webp', w: 960 }], tone: 'dark', veil: 'soft', width: 960, height: 640 }
const mountImage = (props = {}) => mount(SectionImage, { props: { image: cleanSectionImage(IMAGE), ...props }, global: { provide: { [SECTION_IMAGE_FAILED]: ref(false) } } })

afterEach(() => vi.unstubAllGlobals())

describe('section photo behind the content (mode="bg")', () => {
  it('flow is the default: no veil, the old sizes', () => {
    const w = mountImage()
    expect(w.attributes('data-mode')).toBe('flow')
    expect(w.find('.inv-sec-img__veil').exists()).toBe(false)
    expect(w.find('.inv-sec-img__photo').attributes('sizes')).toContain('330px')
    expect(w.find('.inv-sec-img__layer').exists()).toBe(true)
  })

  it('bg draws the engine veil above the layer, aria-hidden, and asks for viewport-wide files', () => {
    const w = mountImage({ mode: 'bg' })
    expect(w.attributes('data-mode')).toBe('bg')
    const children = [...w.find('.inv-sec-img__frame').element.children].map(c => c.className)
    expect(children).toEqual(['inv-sec-img__layer', 'inv-sec-img__veil'])
    expect(w.find('.inv-sec-img__veil').attributes('aria-hidden')).toBe('true')
    expect(w.find('.inv-sec-img__photo').attributes('sizes')).toBe('(max-width: 640px) 70vw, 100vw')
  })

  it('the block accepts mode flow|bg and drops anything else', () => {
    expect(BLOCKS['section-image'].props.mode('bg')).toBe('bg')
    expect(BLOCKS['section-image'].props.mode('flow')).toBe('flow')
    expect(BLOCKS['section-image'].props.mode('fixed')).toBeUndefined()
    const ctx = { section: { image: IMAGE } }
    const vnode = props => BLOCKS['section-image'].render(props, { ctx })
    expect(vnode({ mode: 'bg' }).props.mode).toBe('bg')
    expect(vnode({ mode: undefined }).props.mode).toBe('flow')
    expect(BLOCKS['section-image'].render({}, { ctx: { section: {} } })).toBeNull()
  })
})

describe('engine.css: photo behind a section', () => {
  const css = readFileSync('src/modules/invitation/package/engine.css', 'utf8').replace(/\r\n/g, '\n')
  const body = selector => {
    const at = css.indexOf(selector)
    expect(at).toBeGreaterThan(-1)
    return css.slice(css.indexOf('{', at), css.indexOf('}', at))
  }

  it('places the photo edge to edge, below the package content (<= 10) and every system block (20)', () => {
    const rule = body('.inv-root .inv-q--section-image[data-mode="bg"] {')
    expect(rule).toContain('position: absolute !important')
    expect(rule).toContain('inset: 0 !important')
    expect(rule).toContain('z-index: -1 !important')
    expect(css).toContain('.inv-root .inv-pkg:has(.inv-sec-img[data-mode="bg"]) { isolation: isolate; }')
  })

  it('keeps a floor per tone that the template cannot lower, and reads the template tokens', () => {
    expect(body('.inv-pkg[data-inv-photo-tone="dark"] {')).toMatch(/--inv-veil-floor: 0\.\d+/)
    expect(body('.inv-pkg[data-inv-photo-tone="light"] {')).toMatch(/--inv-veil-floor: 0\.\d+/)
    const veil = body('.inv-sec-img__veil {')
    expect(veil).toContain('max(var(--inv-veil-floor')
    for (const token of ['--pkg-veil-color', '--pkg-veil-to', '--pkg-veil-angle', '--pkg-veil-alpha', '--pkg-veil-min']) expect(veil).toContain(token)
    expect(veil).toContain('pointer-events: none')
  })
})

describe('photo parallax', () => {
  it.each([
    ['Save-Data', { connection: { saveData: true }, hardwareConcurrency: 8 }, false],
    ['4 cores', { hardwareConcurrency: 4 }, false],
    ['2 cores', { hardwareConcurrency: 2 }, false],
    ['8 cores', { hardwareConcurrency: 8 }, true],
    ['unknown cores', {}, true]
  ])('allowed? %s', (_n, nav, expected) => expect(photoParallaxAllowed(nav)).toBe(expected))

  it('is off without a navigator', () => expect(photoParallaxAllowed(null)).toBe(false))

  it('shifts the photo slower than the page and never beyond the spare room', () => {
    const vh = 800
    const frame = top => ({ top, height: 400 })
    const room = 400 * PHOTO_REACH - 1
    expect(photoShift(frame(400 - 200), vh, 'medium')).toBeCloseTo(0, 5) // centred: no shift
    expect(photoShift(frame(vh), vh, 'medium')).toBeCloseTo(-room, 5) // just entering at the bottom
    expect(photoShift(frame(-400), vh, 'medium')).toBeCloseTo(room, 5) // just leaving at the top
    expect(photoShift(frame(5000), vh, 'medium')).toBeCloseTo(-room, 5) // clamped
    expect(Math.abs(photoShift(frame(vh), vh, 'soft'))).toBeLessThan(room)
    expect(Math.abs(photoShift(frame(vh), vh, 'subtle'))).toBeLessThan(Math.abs(photoShift(frame(vh), vh, 'soft')))
    expect(photoShift(frame(vh), vh, 'bogus')).toBeCloseTo(0, 5)
  })

  const stubEnv = ({ reduced = false, nav = { hardwareConcurrency: 8 }, vh = 800 } = {}) => {
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
    vi.stubGlobal('navigator', nav)
    vi.stubGlobal('requestAnimationFrame', cb => (cb(), 1))
    vi.stubGlobal('cancelAnimationFrame', () => {})
    Object.defineProperty(window, 'innerHeight', { value: vh, configurable: true })
  }
  const dom = (attr = 'soft') => {
    const root = document.createElement('div')
    root.innerHTML = `<div class="pkg-bg" data-parallax="${attr}"><div class="inv-sec-img" data-mode="bg"><div class="inv-sec-img__frame"><div class="inv-sec-img__layer"></div></div></div></div><p data-parallax="soft"><img></p>`
    const frame = root.querySelector('.inv-sec-img__frame')
    frame.getBoundingClientRect = () => ({ top: 800, bottom: 1200, height: 400, left: 0, right: 390, width: 390 })
    root.querySelector('p').getBoundingClientRect = () => ({ top: 0, bottom: 10, height: 10 })
    return root
  }

  it('moves the photo layer, not the wrapper, and removes its mark when stopped', () => {
    stubEnv()
    const root = dom()
    const stop = startBehaviors(root)
    const layer = root.querySelector('.inv-sec-img__layer')
    expect(layer.hasAttribute('data-photo-parallax')).toBe(true)
    expect(layer.style.getPropertyValue('--pk-py')).toMatch(/^-\d+(\.\d+)?px$/)
    expect(root.querySelector('.pkg-bg').style.getPropertyValue('--pk-py')).toBe('')
    stop()
    expect(layer.hasAttribute('data-photo-parallax')).toBe(false)
  })

  it('follows the scroll: the next frame recomputes the offset, and a generic drifter keeps its own translate', () => {
    stubEnv()
    const frames = []
    vi.stubGlobal('requestAnimationFrame', cb => (frames.push(cb), frames.length))
    const root = dom()
    const stop = startBehaviors(root)
    frames.splice(0).forEach(cb => cb())
    const layer = root.querySelector('.inv-sec-img__layer')
    const before = layer.style.getPropertyValue('--pk-py')
    root.querySelector('.inv-sec-img__frame').getBoundingClientRect = () => ({ top: 200, bottom: 600, height: 400, left: 0, right: 390, width: 390 })
    root.querySelector('p').getBoundingClientRect = () => ({ top: 100, bottom: 110, height: 10 })
    window.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('scroll')) // coalesced into the same frame
    expect(frames).toHaveLength(1)
    frames.splice(0).forEach(cb => cb())
    expect(layer.style.getPropertyValue('--pk-py')).not.toBe(before)
    expect(root.querySelector('p').style.getPropertyValue('--pk-py')).not.toBe('')
    stop()
  })

  it('does not touch the photo layer when the frame is far off screen', () => {
    stubEnv({ vh: 800 })
    const root = dom()
    root.querySelector('.inv-sec-img__frame').getBoundingClientRect = () => ({ top: 3000, bottom: 3400, height: 400 })
    startBehaviors(root)
    expect(root.querySelector('.inv-sec-img__layer').style.getPropertyValue('--pk-py')).toBe('')
  })

  it.each([
    ['prefers-reduced-motion', { reduced: true }],
    ['Save-Data', { nav: { connection: { saveData: true }, hardwareConcurrency: 8 } }],
    ['4 cores or fewer', { nav: { hardwareConcurrency: 4 } }]
  ])('stays still with %s', (_n, env) => {
    stubEnv(env)
    const root = dom()
    startBehaviors(root)
    const layer = root.querySelector('.inv-sec-img__layer')
    expect(layer.hasAttribute('data-photo-parallax')).toBe(false)
    expect(layer.style.getPropertyValue('--pk-py')).toBe('')
  })

  it('an unknown strength does nothing', () => {
    stubEnv()
    const root = dom('crazy')
    startBehaviors(root)
    expect(root.querySelector('.inv-sec-img__layer').hasAttribute('data-photo-parallax')).toBe(false)
  })

  it('costs nothing when there is no parallax at all', () => {
    stubEnv()
    const add = vi.spyOn(window, 'addEventListener')
    const root = document.createElement('div')
    root.innerHTML = '<p>no photo</p>'
    startBehaviors(root)
    expect(add.mock.calls.some(([type]) => type === 'scroll')).toBe(false)
    add.mockRestore()
  })
})
