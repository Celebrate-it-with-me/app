import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { INVITATION_KEY } from '../../composables/useInvitation'
import PackageSection from '../PackageSection'
import SectionImage from '../SectionImage.vue'
import { SECTION_IMAGE_FAILED } from '../sectionImageKey'
import { cleanSectionImage, imageAttrs, photoTone, thumbDataUrl } from '../sectionImage'
import { BLOCKS } from '../blocks'
import { el, q, renderToDom, tt } from './helpers'

// A real 3x3 ThumbHash (base64) of a flat grey.
const HASH = '3OcRJYB4d3h/iIeHeEh3eIhw+j3A'
const IMAGE = {
  srcset: [
    { url: 'https://cdn.test/a-1440.webp', w: 1440 },
    { url: 'https://cdn.test/a-480.webp', w: 480 },
    { url: 'https://cdn.test/a-960.webp', w: 960 }
  ],
  thumbhash: HASH,
  tone: 'dark',
  focus: '30% 60%',
  veil: 'medium',
  width: 1440,
  height: 960
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('cleanSectionImage', () => {
  it('sorts the candidates, picks the smallest as src and keeps the validated extras', () => {
    const c = cleanSectionImage(IMAGE)
    expect(c.srcset).toBe('https://cdn.test/a-480.webp 480w, https://cdn.test/a-960.webp 960w, https://cdn.test/a-1440.webp 1440w')
    expect(c.src).toBe('https://cdn.test/a-480.webp')
    expect(c).toMatchObject({ thumbhash: HASH, tone: 'dark', focus: '30% 60%', veil: 'medium', width: 1440, height: 960 })
  })

  it.each([null, undefined, 'x', {}, { srcset: 'a' }, { srcset: [] }])('is null for %j', v => {
    expect(cleanSectionImage(v)).toBeNull()
  })

  it('drops unsafe urls, odd widths and every malformed extra', () => {
    vi.stubEnv('DEV', false)
    expect(cleanSectionImage({ srcset: [{ url: 'javascript:alert(1)', w: 480 }, { url: '//evil.test/a.webp', w: 480 }, { url: 'http://x.test/a.webp', w: 480 }, { url: 'https://a.test/x y.webp', w: 480 }, { url: '/ok.webp', w: 12 }, null] })).toBeNull()
    const c = cleanSectionImage({ srcset: [{ url: '/images/a.webp', w: '480' }], thumbhash: '<script>', tone: 'neon', focus: 'url(x)', veil: 'full', width: 99999, height: 'x' })
    expect(c).toMatchObject({ src: '/images/a.webp', thumbhash: undefined, tone: undefined, focus: '50% 50%', veil: undefined, width: undefined, height: undefined })
  })

  it('accepts at most six candidates', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ url: `/p/${i}.webp`, w: 200 + i }))
    expect(cleanSectionImage({ srcset: many }).srcset.split(',')).toHaveLength(6)
  })

  it('reads the tone from a string or from an object', () => {
    expect(photoTone('light')).toBe('light')
    expect(photoTone({ tone: 'dark', value: 0.2 })).toBe('dark')
    expect(photoTone({ label: 'light' })).toBe('light')
    expect(photoTone('x')).toBeUndefined()
    expect(photoTone(null)).toBeUndefined()
  })
})

describe('cleanSectionImage urls by environment', () => {
  const http = { srcset: [{ url: 'http://dev.api.cwm.com/storage/a.webp', w: 480 }] }

  it('accepts http only in development', () => {
    vi.stubEnv('DEV', true)
    expect(cleanSectionImage(http)?.src).toBe('http://dev.api.cwm.com/storage/a.webp')
    vi.stubEnv('DEV', false)
    expect(cleanSectionImage(http)).toBeNull()
    expect(cleanSectionImage({ srcset: [{ url: 'https://a.test/a.webp', w: 480 }] })).not.toBeNull()
  })

  it('warns in the console when development drops a photo', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITEST', '')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    cleanSectionImage({ srcset: [{ url: 'javascript:1', w: 480 }] })
    expect(warn).toHaveBeenCalledTimes(1)
    cleanSectionImage({ srcset: [] })
    cleanSectionImage(IMAGE)
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })
})

describe('thumbhash length (server max 64)', () => {
  it('admits 8 to 64 characters, with or without padding', () => {
    const at = n => cleanSectionImage({ ...IMAGE, thumbhash: 'A'.repeat(n) }).thumbhash
    expect([at(7), at(8), at(64), at(65)]).toEqual([undefined, 'A'.repeat(8), 'A'.repeat(64), undefined])
  })
})

describe('cleanSectionImage AVIF and luminance', () => {
  it('keeps the AVIF srcset sorted when it comes, and the luminance in 0-100', () => {
    const c = cleanSectionImage({ ...IMAGE, srcsetAvif: [{ url: '/a-960.avif', w: 960 }, { url: '/a-480.avif', w: 480 }, { url: 'javascript:1', w: 480 }], luminance: 42 })
    expect(c.srcsetAvif).toBe('/a-480.avif 480w, /a-960.avif 960w')
    expect(c.luminance).toBe(42)
    expect(cleanSectionImage({ ...IMAGE, luminance: 0 }).luminance).toBe(0)
  })

  it('has neither without them (or with garbage)', () => {
    expect(cleanSectionImage(IMAGE)).toMatchObject({ srcsetAvif: undefined, luminance: undefined })
    expect(cleanSectionImage({ ...IMAGE, srcsetAvif: 'x', luminance: 140 })).toMatchObject({ srcsetAvif: undefined, luminance: undefined })
    expect(cleanSectionImage({ ...IMAGE, srcsetAvif: [], luminance: null }).luminance).toBeUndefined()
  })

  it('decodes a ThumbHash without padding, as the API sends it', () => {
    expect(thumbDataUrl(HASH.replace(/=+$/, ''))).toMatch(/^data:image\/png/)
  })

  it('draws a picture with an AVIF source before the WebP img', () => {
    const w = mount(SectionImage, { props: { image: cleanSectionImage({ ...IMAGE, srcsetAvif: [{ url: '/a-480.avif', w: 480 }] }) }, global: { provide: { [SECTION_IMAGE_FAILED]: ref(false) } } })
    expect(w.find('picture source').attributes()).toMatchObject({ type: 'image/avif', srcset: '/a-480.avif 480w' })
    expect(w.find('picture img').attributes('srcset')).toContain('webp')
    expect(mount(SectionImage, { props: { image: cleanSectionImage(IMAGE) }, global: { provide: { [SECTION_IMAGE_FAILED]: ref(false) } } }).find('picture source').exists()).toBe(false)
  })
})

describe('thumbDataUrl', () => {
  it('decodes a ThumbHash to a PNG data url and memoises it', () => {
    const url = thumbDataUrl(HASH)
    expect(url).toMatch(/^data:image\/png;base64,/)
    expect(thumbDataUrl(HASH)).toBe(url)
  })

  it('is null for no hash and for one that cannot be decoded', () => {
    expect(thumbDataUrl(undefined)).toBeNull()
    expect(thumbDataUrl('!!!notbase64')).toBeNull()
  })

  it('does not grow without limit', () => {
    for (let i = 0; i < 40; i++) thumbDataUrl(`${HASH.slice(0, 20)}${String(i).padStart(2, '0')}AA`)
    expect(thumbDataUrl(HASH)).toBeTruthy()
  })
})

describe('imageAttrs', () => {
  it('says true with tone and veil while the photo is drawn', () => {
    expect(imageAttrs({ image: IMAGE })).toEqual({ 'data-inv-has-image': 'true', 'data-inv-photo-tone': 'dark', 'data-inv-photo-veil': 'medium' })
  })

  it('says false without a photo, with a broken one, or after a load failure', () => {
    expect(imageAttrs({})).toMatchObject({ 'data-inv-has-image': 'false', 'data-inv-photo-tone': undefined })
    expect(imageAttrs(undefined)['data-inv-has-image']).toBe('false')
    expect(imageAttrs({ image: { srcset: [] } })['data-inv-has-image']).toBe('false')
    expect(imageAttrs({ image: IMAGE }, true)).toMatchObject({ 'data-inv-has-image': 'false', 'data-inv-photo-tone': undefined, 'data-inv-photo-veil': undefined })
  })
})

describe('SectionImage component', () => {
  const mountImage = (props = {}, failed = ref(false)) => mount(SectionImage, { props: { image: cleanSectionImage(IMAGE), ...props }, global: { provide: { [SECTION_IMAGE_FAILED]: failed } } })

  it('draws the placeholder and the photo with srcset, sizes, focus and a reserved ratio', () => {
    const w = mountImage()
    const photo = w.find('.inv-sec-img__photo')
    expect(photo.attributes()).toMatchObject({ loading: 'lazy', decoding: 'async', fetchpriority: 'auto', alt: '', width: '1440', height: '960' })
    expect(photo.attributes('srcset')).toContain('480w')
    expect(photo.attributes('sizes')).toContain('330px')
    expect(photo.attributes('style')).toContain('object-position: 30% 60%')
    expect(w.find('.inv-sec-img__thumb').attributes('src')).toMatch(/^data:image\/png/)
    expect(w.find('.inv-sec-img__thumb').attributes('aria-hidden')).toBe('true')
    expect(w.find('.inv-sec-img__frame').attributes('style')).toContain('--inv-sec-img-ratio: 1440 / 960')
    expect(w.attributes('data-state')).toBe('pending')
  })

  it('priority loads eagerly with high fetch priority; the aspect prop wins over the real size; contain is honoured', () => {
    const w = mountImage({ priority: true, aspect: '16:10', fit: 'contain' })
    expect(w.find('.inv-sec-img__photo').attributes()).toMatchObject({ loading: 'eager', fetchpriority: 'high' })
    expect(w.find('.inv-sec-img__frame').attributes('style')).toContain('16 / 10')
    expect(w.find('.inv-sec-img__photo').attributes('style')).toContain('object-fit: contain')
  })

  it('fades in on load (state loaded) and goes away on error', async () => {
    const failed = ref(false)
    const w = mountImage({}, failed)
    await w.find('.inv-sec-img__photo').trigger('load')
    expect(w.attributes('data-state')).toBe('loaded')
    await w.find('.inv-sec-img__photo').trigger('error')
    expect(failed.value).toBe(true)
    expect(w.find('.inv-sec-img').exists()).toBe(false)
  })

  it('works without a ThumbHash or a known size', () => {
    const w = mountImage({ image: cleanSectionImage({ srcset: [{ url: '/a.webp', w: 480 }] }) })
    expect(w.find('.inv-sec-img__thumb').exists()).toBe(false)
    expect(w.find('.inv-sec-img__frame').attributes('style') ?? '').not.toContain('--inv-sec-img-ratio: 1')
  })

  it('resets when the photo changes', async () => {
    const failed = ref(true)
    const w = mountImage({}, failed)
    await w.setProps({ image: cleanSectionImage({ srcset: [{ url: '/b.webp', w: 480 }] }) })
    expect(failed.value).toBe(false)
  })

  describe('near-viewport preload', () => {
    it('keeps the real src out of the DOM until the section is one screen away', async () => {
      let notify
      const observe = vi.fn()
      const disconnect = vi.fn()
      vi.stubGlobal('IntersectionObserver', class {
        constructor(cb, opts) { notify = cb; this.opts = opts; IntersectionObserver.last = this }
        observe(...a) { observe(...a) }
        disconnect() { disconnect() }
      })
      const w = mountImage()
      expect(w.find('.inv-sec-img__photo').exists()).toBe(false)
      expect(w.find('.inv-sec-img__thumb').exists()).toBe(true)
      expect(observe).toHaveBeenCalled()
      expect(IntersectionObserver.last.opts.rootMargin).toBe('100% 0px')
      notify([{ isIntersecting: false }])
      await nextTick()
      expect(w.find('.inv-sec-img__photo').exists()).toBe(false)
      notify([{ isIntersecting: true }])
      await nextTick()
      expect(w.find('.inv-sec-img__photo').exists()).toBe(true)
      expect(disconnect).toHaveBeenCalled()
      w.unmount()
    })

    it('priority skips the observer', () => {
      const ctor = vi.fn()
      vi.stubGlobal('IntersectionObserver', ctor)
      mountImage({ priority: true })
      expect(ctor).not.toHaveBeenCalled()
    })
  })
})

describe('q-section-image block', () => {
  const withImage = image => ({ sections: [{ type: 'cover', data: {} }, { type: 'closing', title: 't', data: {}, image }], ctx: undefined })
  const ctx = image => ({ ...withImage(image), ctx: { section: { type: 'closing', image } } })

  it('validates its props', () => {
    const { aspect, fit, priority } = BLOCKS['section-image'].props
    expect([aspect('21:9'), aspect('9:16'), fit('contain'), fit('x'), priority('true'), priority('x')]).toEqual(['21:9', undefined, 'contain', undefined, true, undefined])
  })

  it('draws the photo of its own section inside the engine wrapper', () => {
    const { html } = renderToDom(el('div', {}, q('section-image', { priority: true })), ctx(IMAGE))
    expect(html).toContain('inv-q--section-image')
    expect(html).toContain('data-q="section-image"')
    expect(html).toContain('a-480.webp')
    expect(html).toContain('loading="eager"')
  })

  it.each([undefined, null, { srcset: [] }, { srcset: [{ url: 'javascript:1', w: 480 }] }])('draws nothing without a usable photo (%j)', image => {
    const { html } = renderToDom(el('div', {}, q('section-image')), ctx(image))
    expect(html).not.toContain('section-image')
    expect(html).not.toContain('<img')
  })

  it('draws nothing when there is no section in the context', () => {
    expect(BLOCKS['section-image'].render({}, { ctx: {} })).toBeNull()
  })
})

describe('PackageSection facts', () => {
  const mountSection = section => {
    const invitation = ref({ event: { name: 'X', startsAt: '2026-12-28T19:00:00', typeSlug: 'wedding' }, guest: { name: 'G' }, sections: [section] })
    return mount(PackageSection, {
      props: { ast: el('div', { class: 'pkg-t' }, q('section-image')), section, position: 2, count: 3, base: 'https://a.test/p/' },
      global: { provide: { [INVITATION_KEY]: { invitation, locale: ref('es'), tt } } }
    })
  }

  it('publishes has-image, tone and veil on the wrapper when the photo is there', () => {
    const w = mountSection({ type: 'closing', title: 'Gracias', data: {}, image: IMAGE })
    expect(w.attributes()).toMatchObject({ 'data-inv-has-image': 'true', 'data-inv-photo-tone': 'dark', 'data-inv-photo-veil': 'medium' })
    expect(w.find('.inv-sec-img__photo').exists()).toBe(true)
  })

  it('says false without a photo and flips to false when the photo fails to load', async () => {
    expect(mountSection({ type: 'closing', title: 'x', data: {} }).attributes('data-inv-has-image')).toBe('false')
    const w = mountSection({ type: 'closing', title: 'x', data: {}, image: IMAGE })
    await w.find('.inv-sec-img__photo').trigger('error')
    expect(w.attributes('data-inv-has-image')).toBe('false')
    expect(w.attributes('data-inv-photo-tone')).toBeUndefined()
    expect(w.find('.inv-sec-img').exists()).toBe(false)
  })

  it('does not put the image facts on the cover wrapper', () => {
    const w = mountSection({ type: 'cover', title: 'x', data: { eventName: 'X' } })
    expect(w.attributes('data-inv-has-image')).toBeUndefined()
    expect(w.attributes('data-inv-has-photo')).toBe('false')
  })
})
