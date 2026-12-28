import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import i18n, { setLocale } from '@/locales/i18n'
import LandingFeatures from '../LandingFeatures.vue'

const render = () => mount(LandingFeatures, { global: { plugins: [i18n] } })

describe('LandingFeatures', () => {
  beforeEach(() => setLocale('es'))

  it('shows the month plan as a short list with the next step highlighted', () => {
    const steps = render().findAll('ol li').map(li => li.text())
    expect(steps).toHaveLength(4)
    expect(steps[2]).toContain('Cerrar el menú y las mesas')
  })

  it('is the #fiesta anchor of the header and speaks to mom', () => {
    const wrapper = render()
    expect(wrapper.attributes('id')).toBe('fiesta')
    expect(wrapper.get('h2').text()).toBe('Ella presume la invitación. Tú sabes qué falta para la fiesta.')
  })

  it('shows the month plan, RSVPs by name, padrinos, budget, menu, tables and collaborators', () => {
    const titles = render().findAll('h3').map(h => h.text())
    expect(titles).toEqual([
      'Un plan por meses que te dice el siguiente paso',
      'Cada persona confirma por su nombre',
      'Padrinos',
      'Presupuesto',
      'Menú y alergias',
      'Mesas'
    ])
  })

  it('tells the truth about WhatsApp: today by hand, automatic is "Muy pronto"', () => {
    const text = render().text()
    expect(text).toContain('Hoy mandas cada enlace desde tu propio WhatsApp.')
    expect(text).toMatch(/Muy pronto\s*Envío y recordatorios automáticos/)
    expect(text.toLowerCase()).not.toContain('animaci')
  })

  it('puts padrinos and budget in the free plan and menu, tables and collaborators in the full plan', () => {
    const columns = render().findAll('article').slice(2)
    const tier = key => columns.find(c => c.text().includes(key)).text()
    expect(tier('Padrinos')).toContain('Desde el plan gratis')
    expect(tier('Presupuesto')).toContain('Desde el plan gratis')
    expect(tier('Menú y alergias')).toContain('Plan completo')
    expect(tier('Mesas')).toContain('Plan completo')
    expect(render().text()).toMatch(/No lo hagas sola\..*Plan completo/)
  })

  it('labels every sample panel as an example and names the table plan for assistive tech', () => {
    const wrapper = render()
    expect(wrapper.text()).toContain('Ejemplo')
    expect(wrapper.get('svg[role="img"]').attributes('aria-label')).toBe('Plano de mesas de ejemplo')
  })

  it('keeps long panels desktop-only so phones stay short', () => {
    const lists = render().findAll('ul')
    expect(lists.filter(l => l.classes().includes('hidden'))).toHaveLength(2)
    expect(render().get('svg[role="img"]').classes()).toContain('hidden')
  })

  it('renders in English', () => {
    setLocale('en')
    expect(render().text()).toContain('She shows off the invitation')
  })
})
