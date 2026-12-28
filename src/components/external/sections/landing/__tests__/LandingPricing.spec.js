import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import i18n, { setLocale } from '@/locales/i18n'
import LandingPricing from '../LandingPricing.vue'

async function render(props = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  router.push('/')
  await router.isReady()
  return mount(LandingPricing, { props, global: { plugins: [i18n, router] } })
}

describe('LandingPricing', () => {
  beforeEach(() => setLocale('es'))

  it('renders the two plans of today, free and full, in that order', async () => {
    const wrapper = await render()
    const plans = wrapper.findAll('[data-plan]')
    expect(plans.map(p => p.attributes('data-plan'))).toEqual(['free', 'full'])
    expect(wrapper.find('[data-plan="free"]').text()).toContain('Hasta 30 personas')
    expect(wrapper.find('[data-plan="full"]').text()).toContain('Hasta 300 personas')
  })

  it('shows $99 big with $79 and the code below, and never "cupos limitados"', async () => {
    const wrapper = await render()
    const full = wrapper.find('[data-plan="full"]')
    expect(full.text()).toContain('$99')
    expect(full.text()).toContain('$79 con el código LANZAMIENTO79')
    expect(wrapper.text().toLowerCase()).not.toContain('cupos')
  })

  it('puts the refund guarantee on the paid plan only, and the never-expires line below the plans', async () => {
    const wrapper = await render()
    expect(wrapper.find('[data-plan="full"]').text()).toContain('Reembolso total')
    expect(wrapper.find('[data-plan="free"]').text()).not.toContain('Reembolso')
    expect(wrapper.text()).toContain('La invitación no caduca.')
  })

  it('lists padrinos as free and Miami Nights as paid; automatic WhatsApp is only "Muy pronto"', async () => {
    const wrapper = await render()
    expect(wrapper.find('[data-plan="free"]').text()).toContain('Padrinos')
    const full = wrapper.find('[data-plan="full"]').text()
    expect(full).toContain('Miami Nights')
    expect(full).not.toContain('Padrinos')
    expect(full).toMatch(/Muy pronto\s*WhatsApp automático/)
  })

  it('states that companions count toward the limit', async () => {
    const wrapper = await render()
    expect(wrapper.findAll('[data-plan]').every(p => p.text().includes('Contando acompañantes'))).toBe(true)
  })

  it('every plan button signs up with the launch code and is a primary CTA for the mobile bar', async () => {
    const wrapper = await render()
    const buttons = wrapper.findAll('[data-primary-cta]')
    expect(buttons).toHaveLength(2)
    for (const b of buttons) expect(b.attributes('href')).toBe('/sign-up?code=LANZAMIENTO79')
  })

  it('accepts three plans (the grid widens) without a placeholder when it is given two', async () => {
    i18n.global.mergeLocaleMessage('es', {
      pricing: { plans: { mid: { name: 'Medio', limit: 'Hasta 150 personas', limitNote: 'Contando acompañantes', price: '$39', priceNote: 'Pago único', items: ['Algo'], cta: 'Empezar', helper: 'Ayuda' } } }
    })
    const two = await render()
    expect(two.findAll('[data-plan]')).toHaveLength(2)
    const three = await render({ planKeys: ['free', 'mid', 'full'] })
    expect(three.findAll('[data-plan]')).toHaveLength(3)
    expect(three.find('[data-testid="plan-grid"]').classes()).toContain('lg:grid-cols-3')
    expect(three.find('[data-plan="mid"]').text()).toContain('Reembolso total')
    expect(two.find('[data-testid="plan-grid"]').classes()).not.toContain('lg:grid-cols-3')
  })

  it('links the custom design line to a prefilled mailto', async () => {
    const wrapper = await render()
    const link = wrapper.find('a[href^="mailto:"]')
    expect(link.text()).toBe('Pedir una cotización')
    expect(decodeURIComponent(link.attributes('href'))).toContain('Cotización de diseño personalizado')
  })

  it('speaks English when the locale is en', async () => {
    setLocale('en')
    const wrapper = await render()
    expect(wrapper.text()).toContain('One payment for the whole party')
    expect(wrapper.find('[data-plan="full"]').text()).toContain('$79 with code LANZAMIENTO79')
  })

  it('treats an unknown plan key as an unpaid, plain card', async () => {
    i18n.global.mergeLocaleMessage('es', { pricing: { plans: { extra: { name: 'Extra', limit: 'L', limitNote: 'N', price: '$1', priceNote: 'P', items: ['x'], cta: 'C', helper: 'H' } } } })
    const wrapper = await render({ planKeys: ['extra'] })
    expect(wrapper.find('[data-plan="extra"]').text()).not.toContain('Reembolso')
  })
})
