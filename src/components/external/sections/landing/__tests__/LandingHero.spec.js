import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import i18n, { setLocale } from '@/locales/i18n'
import { DEMO_INVITATION_PATH } from '@/config/brand'
import LandingHero from '../LandingHero.vue'

async function render() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  router.push('/')
  await router.isReady()
  return mount(LandingHero, { global: { plugins: [i18n, router] } })
}

describe('LandingHero', () => {
  beforeEach(() => setLocale('es'))

  it('speaks to both: she picks the design, mom keeps the party in order', async () => {
    const wrapper = await render()
    expect(wrapper.get('h1').text()).toBe('Ella elige el diseño. Tú tienes la fiesta en orden.')
    expect(wrapper.text()).toContain('Gratis hasta 30 personas. Sin tarjeta.')
  })

  it('has one primary button with the launch code, marked for the mobile bar, and the demo link', async () => {
    const wrapper = await render()
    const cta = wrapper.get('[data-primary-cta]')
    expect(cta.text()).toBe('Crear la invitación gratis')
    expect(cta.attributes('href')).toBe('/sign-up?code=LANZAMIENTO79')
    const demo = wrapper.findAll('a').find(a => a.text() === 'Ver una de ejemplo')
    expect(demo.attributes('href')).toBe(DEMO_INVITATION_PATH)
  })

  it('never shows a past date, a wrong weekday or limited spots', async () => {
    const wrapper = await render()
    expect(wrapper.text()).toContain('Sábado 12 de junio de 2027')
    expect(new Date(2027, 5, 12).getDay()).toBe(6)
    expect(wrapper.text()).not.toContain('2025')
    expect(wrapper.text().toLowerCase()).not.toContain('cupos')
  })

  it('shows the photo with its alt text and the next-step example', async () => {
    const wrapper = await render()
    expect(wrapper.get('img[fetchpriority="high"]').attributes('alt')).toContain('Quinceañera')
    expect(wrapper.text()).toContain('Hablar con los padrinos del vals')
    expect(wrapper.text()).toContain('Faltan 5 meses · Tu fiesta va al 40 %')
  })

  it('renders in English', async () => {
    setLocale('en')
    const wrapper = await render()
    expect(wrapper.text()).toContain('Saturday, June 12, 2027')
    expect(wrapper.get('[data-primary-cta]').text()).toBe('Create the invitation free')
  })
})
