import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import i18n, { setLocale } from '@/locales/i18n'
import LandingFaq from '../LandingFaq.vue'

const render = () => mount(LandingFaq, { global: { plugins: [i18n] } })

describe('LandingFaq', () => {
  beforeEach(() => setLocale('es'))

  it('opens the four questions that stop a payment and leaves the rest closed', () => {
    const items = render().findAll('details')
    expect(items.length).toBeGreaterThanOrEqual(8)
    expect(items.slice(0, 4).every(d => d.attributes('open') !== undefined)).toBe(true)
    expect(items.slice(4).every(d => d.attributes('open') === undefined)).toBe(true)
  })

  it('answers people per plan (with companions), refund, validity and date change first', () => {
    const text = render().findAll('summary').map(s => s.text())
    expect(text.slice(0, 4)).toEqual([
      '¿Cuántas personas caben en cada plan?',
      '¿Me devuelven el dinero si cambio de idea?',
      '¿La invitación caduca?',
      '¿Qué pasa si cambia la fecha?'
    ])
    const wrapper = render()
    expect(wrapper.text()).toContain('contando acompañantes')
    expect(wrapper.text()).toContain('hoy Quinvite no manda avisos automáticos')
  })

  it('states the refund rule: full before publishing, none after', () => {
    const text = render().text()
    expect(text).toContain('te devolvemos el pago completo')
    expect(text).toContain('Después de publicarla ya no hay reembolso')
  })

  it('does not promise automatic WhatsApp as available, nor limited spots', () => {
    const text = render().text()
    expect(text).toContain('Todavía no. Hoy compartes cada enlace desde tu WhatsApp')
    expect(text.toLowerCase()).not.toContain('cupos')
  })

  it('says weddings are possible but the designs lean to quinces', () => {
    expect(render().text()).toContain('Sí, puedes crear una boda. Hoy los diseños están pensados sobre todo para quinceañeras.')
  })

  it('links the support mailbox with a 44 px hit area', () => {
    const link = render().find('a[href^="mailto:"]')
    expect(link.text()).toBe('hola@quinvite.com')
    expect(link.classes()).toContain('min-h-11')
  })

  it('renders in English too', () => {
    setLocale('en')
    expect(render().text()).toContain('What every mom asks before paying')
  })
})
