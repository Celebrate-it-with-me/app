import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import i18n, { setLocale } from '@/locales/i18n'
import LandingDesigns from '../LandingDesigns.vue'

const render = () => mount(LandingDesigns, { global: { plugins: [i18n] } })

describe('LandingDesigns', () => {
  beforeEach(() => setLocale('es'))

  it('shows the two real templates, Clásica (Gratis) and Miami Nights (Completo), and not the invented ones', () => {
    const wrapper = render()
    const names = wrapper.findAll('h3').map(h => h.text())
    expect(names).toEqual(['Clásica', 'Miami Nights'])
    const text = wrapper.text()
    expect(text).toContain('Gratis')
    expect(text).toContain('Completo')
    expect(text).not.toMatch(/Jardín|Noche\b|animaci/)
  })

  it('puts each template in a phone with a screenshot and an accessible name', () => {
    const wrapper = render()
    const phones = wrapper.findAll('[role="img"]')
    expect(phones.map(p => p.attributes('aria-label'))).toEqual(['Plantilla Clásica en un teléfono', 'Plantilla Miami Nights en un teléfono'])
    expect(wrapper.findAll('img')).toHaveLength(2)
  })

  it('speaks to the quinceañera in "tu" and lists language, Save the Date and no expiry', () => {
    const wrapper = render()
    expect(wrapper.get('h2').text()).toBe('Elige la tuya como elegiste el vestido')
    expect(wrapper.text()).toContain('No caduca: queda como recuerdo de tus XV')
    expect(wrapper.text()).toContain('Primero «Guarda la fecha» y después la invitación')
  })

  it('makes the swipeable row keyboard reachable', () => {
    const row = render().get('[role="group"]')
    expect(row.attributes('tabindex')).toBe('0')
    expect(row.attributes('aria-label')).toBe('Plantillas')
  })

  it('renders in English', () => {
    setLocale('en')
    expect(render().text()).toContain('Pick yours the way you picked the dress')
  })
})
