import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import i18n, { setLocale } from '@/locales/i18n'
import LandingCta from '../LandingCta.vue'

async function render() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  router.push('/')
  await router.isReady()
  return mount(LandingCta, { global: { plugins: [i18n, router] } })
}

describe('LandingCta', () => {
  beforeEach(() => setLocale('es'))

  it('closes for both of them with one primary button carrying the launch code', async () => {
    const wrapper = await render()
    expect(wrapper.get('h2').text()).toBe('Empiecen por la invitación. Lo demás viene en orden.')
    const cta = wrapper.get('[data-primary-cta]')
    expect(cta.text()).toBe('Crear la invitación gratis')
    expect(cta.attributes('href')).toBe('/sign-up?code=LANZAMIENTO79')
  })

  it('has a tiara photo, no envelope and no limited-spots claim', async () => {
    const wrapper = await render()
    expect(wrapper.get('img').attributes('alt')).toContain('Tiara')
    expect(wrapper.find('.envelope').exists()).toBe(false)
    expect(wrapper.text().toLowerCase()).not.toContain('cupos')
    expect(wrapper.text()).toContain('Gratis hasta 30 personas. Sin tarjeta.')
  })

  it('renders in English', async () => {
    setLocale('en')
    expect((await render()).text()).toContain('Start with the invitation')
  })
})
