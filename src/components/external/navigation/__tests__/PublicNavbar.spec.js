import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import i18n, { setLocale } from '@/locales/i18n'
import { publicMenuOpen } from '@/composables/usePublicMenu'
import PublicNavbar from '../PublicNavbar.vue'

async function render(path = '/') {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  router.push(path)
  await router.isReady()
  return { wrapper: mount(PublicNavbar, { global: { plugins: [i18n, router] } }), router }
}

describe('PublicNavbar', () => {
  beforeEach(() => {
    setLocale('es')
    publicMenuOpen.value = false
  })

  it('links the four landing sections that exist', async () => {
    const { wrapper } = await render()
    const nav = wrapper.get('nav')
    expect(nav.findAll('a').map(a => a.text())).toEqual(['Diseños', 'Organiza la fiesta', 'Precios', 'Preguntas'])
    expect(nav.findAll('a').map(a => a.attributes('href'))).toEqual(['/#disenos', '/#fiesta', '/#precios', '/#preguntas'])
  })

  it('keeps the language switch outside the collapsed menu, with 44 px hit areas', async () => {
    const { wrapper } = await render()
    expect(wrapper.find('#public-mobile-menu').exists()).toBe(false)
    const buttons = wrapper.get('[role="group"]').findAll('button')
    expect(buttons).toHaveLength(2)
    for (const b of buttons) expect(b.classes()).toEqual(expect.arrayContaining(['min-h-11', 'min-w-11']))
  })

  it('has a 44 px menu button that opens the menu and tells the rest of the page', async () => {
    const { wrapper } = await render()
    const button = wrapper.get('button[aria-controls="public-mobile-menu"]')
    expect(button.classes()).toEqual(expect.arrayContaining(['h-11', 'w-11']))
    await button.trigger('click')
    expect(publicMenuOpen.value).toBe(true)
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('#public-mobile-menu').text()).toContain('Crear gratis')
    await button.trigger('click')
    expect(publicMenuOpen.value).toBe(false)
  })

  it('closes the menu with Escape and on navigation', async () => {
    const { wrapper, router } = await render()
    await wrapper.get('button[aria-controls="public-mobile-menu"]').trigger('click')
    await wrapper.get('header').trigger('keydown.esc')
    expect(publicMenuOpen.value).toBe(false)
    await wrapper.get('button[aria-controls="public-mobile-menu"]').trigger('click')
    await router.push('/help')
    expect(publicMenuOpen.value).toBe(false)
  })

  it('carries the launch code only on the landing', async () => {
    const home = await render('/')
    expect(home.wrapper.findAll('a').some(a => a.attributes('href') === '/sign-up?code=LANZAMIENTO79')).toBe(true)
    const help = await render('/help')
    expect(help.wrapper.findAll('a').some(a => a.attributes('href') === '/sign-up')).toBe(true)
  })

  it('names the sign-up button "Crear gratis" / "Start free"', async () => {
    const { wrapper } = await render()
    expect(wrapper.text()).toContain('Crear gratis')
    setLocale('en')
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Start free')
  })

  it('returns the focus to the menu button when Escape closes the menu, and ignores Escape when closed', async () => {
    const { router } = await render()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const wrapper = mount(PublicNavbar, { attachTo: host, global: { plugins: [i18n, router] } })
    await wrapper.get('header').trigger('keydown.esc')
    expect(publicMenuOpen.value).toBe(false)
    const button = wrapper.get('button[aria-controls="public-mobile-menu"]')
    await button.trigger('click')
    await wrapper.get('header').trigger('keydown.esc')
    await wrapper.vm.$nextTick()
    expect(publicMenuOpen.value).toBe(false)
    expect(document.activeElement).toBe(button.element)
    wrapper.unmount()
    host.remove()
  })

  it('closes the menu when a menu link or button is chosen', async () => {
    const { wrapper } = await render()
    const toggle = wrapper.get('button[aria-controls="public-mobile-menu"]')
    for (const selector of ['#public-mobile-menu nav a', '#public-mobile-menu a[href="/sign-in"]']) {
      await toggle.trigger('click')
      await wrapper.get(selector).trigger('click')
      expect(publicMenuOpen.value).toBe(false)
    }
    await toggle.trigger('click')
    const create = wrapper.findAll('#public-mobile-menu a').find(a => a.attributes('href').startsWith('/sign-up'))
    await create.trigger('click')
    expect(publicMenuOpen.value).toBe(false)
  })
})
