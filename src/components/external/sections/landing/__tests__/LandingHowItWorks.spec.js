import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import i18n, { setLocale } from '@/locales/i18n'
import LandingHowItWorks from '../LandingHowItWorks.vue'

const render = () => mount(LandingHowItWorks, { global: { plugins: [i18n] } })

describe('LandingHowItWorks', () => {
  beforeEach(() => setLocale('es'))

  it('keeps the #como-funciona anchor and shows who does what, in order', () => {
    const wrapper = render()
    expect(wrapper.attributes('id')).toBe('como-funciona')
    expect(wrapper.findAll('h3').map(h => h.text())).toEqual([
      'Ella elige el diseño',
      'Tú agregas a los invitados',
      'Lo mandas por WhatsApp y ves quién confirma'
    ])
  })

  it('says the organizer shares each link from her WhatsApp and marks automatic sending as coming soon', () => {
    const text = render().text()
    expect(text).toContain('Compartes el enlace desde tu WhatsApp')
    expect(text).toMatch(/Muy pronto\s*Que Quinvite los mande/)
  })

  it('shows the family photo with its alt text', () => {
    expect(render().get('img').attributes('alt')).toContain('mamá y su papá')
  })

  it('renders in English', () => {
    setLocale('en')
    expect(render().text()).toContain('Three steps, and you do them together')
  })
})
