import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createRouter, createMemoryHistory } from 'vue-router'
import i18n, { setLocale } from '@/locales/i18n'
import { publicMenuOpen } from '@/composables/usePublicMenu'
import MobileCtaBar from '../MobileCtaBar.vue'

let observers
class FakeObserver {
  constructor(cb) { this.cb = cb; this.targets = []; this.disconnected = false; observers.push(this) }
  observe(el) { this.targets.push(el) }
  disconnect() { this.disconnected = true }
  fire(entries) { this.cb(entries) }
}

async function render() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  router.push('/')
  await router.isReady()
  return mount(MobileCtaBar, { global: { plugins: [i18n, router] } })
}

describe('MobileCtaBar', () => {
  beforeEach(() => {
    setLocale('es')
    observers = []
    publicMenuOpen.value = false
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    document.body.innerHTML = '<a data-primary-cta id="hero"></a><a data-primary-cta id="plan"></a><footer id="foot"></footer>'
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  const ctaObserver = () => observers[0]
  const footerObserver = () => observers[1]

  it('watches every primary CTA and the footer', async () => {
    await render()
    expect(ctaObserver().targets.map(t => t.id)).toEqual(['hero', 'plan'])
    expect(footerObserver().targets[0].tagName).toBe('FOOTER')
  })

  it('is hidden while a primary CTA is in view and shows once none is', async () => {
    const wrapper = await render()
    expect(wrapper.find('[data-testid="mobile-cta-bar"]').exists()).toBe(false)
    ctaObserver().fire([{ target: ctaObserver().targets[0], isIntersecting: true }])
    await nextTick()
    expect(wrapper.find('[data-testid="mobile-cta-bar"]').exists()).toBe(false)
    ctaObserver().fire([{ target: ctaObserver().targets[0], isIntersecting: false }])
    await nextTick()
    const bar = wrapper.get('[data-testid="mobile-cta-bar"]')
    expect(bar.text()).toContain('Gratis hasta 30 personas')
    expect(bar.get('a').attributes('href')).toBe('/sign-up?code=LANZAMIENTO79')
  })

  it('stays hidden while any one of several CTAs is still in view', async () => {
    const wrapper = await render()
    const [a, b] = ctaObserver().targets
    ctaObserver().fire([{ target: a, isIntersecting: true }, { target: b, isIntersecting: true }])
    ctaObserver().fire([{ target: a, isIntersecting: false }])
    await nextTick()
    expect(wrapper.find('[data-testid="mobile-cta-bar"]').exists()).toBe(false)
  })

  it('steps aside while the header menu is open', async () => {
    const wrapper = await render()
    ctaObserver().fire([{ target: ctaObserver().targets[0], isIntersecting: false }])
    await nextTick()
    expect(wrapper.find('[data-testid="mobile-cta-bar"]').exists()).toBe(true)
    publicMenuOpen.value = true
    await nextTick()
    expect(wrapper.find('[data-testid="mobile-cta-bar"]').exists()).toBe(false)
  })

  it('steps aside when the footer is in view', async () => {
    const wrapper = await render()
    ctaObserver().fire([{ target: ctaObserver().targets[0], isIntersecting: false }])
    footerObserver().fire([{ isIntersecting: true }])
    await nextTick()
    expect(wrapper.find('[data-testid="mobile-cta-bar"]').exists()).toBe(false)
  })

  it('shows the bar when the page has no primary CTA at all', async () => {
    document.body.innerHTML = '<footer></footer>'
    const wrapper = await render()
    await nextTick()
    expect(wrapper.find('[data-testid="mobile-cta-bar"]').exists()).toBe(true)
  })

  it('does nothing without IntersectionObserver (no duplicate buttons)', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    delete window.IntersectionObserver
    const wrapper = await render()
    expect(wrapper.find('[data-testid="mobile-cta-bar"]').exists()).toBe(false)
  })

  it('disconnects its observers on unmount', async () => {
    const wrapper = await render()
    wrapper.unmount()
    expect(observers.every(o => o.disconnected)).toBe(true)
  })

  it('works on a page without a footer', async () => {
    document.body.innerHTML = '<a data-primary-cta></a>'
    await render()
    expect(observers).toHaveLength(1)
  })
})
