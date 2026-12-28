import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import i18n, { setLocale } from '@/locales/i18n'
import PublicFooter from '../PublicFooter.vue'

async function render() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  router.push('/')
  await router.isReady()
  return mount(PublicFooter, { global: { plugins: [i18n, router] } })
}

describe('PublicFooter', () => {
  beforeEach(() => setLocale('es'))

  it('gives every link a 44 px hit area', async () => {
    const wrapper = await render()
    const links = wrapper.findAll('a')
    expect(links.length).toBeGreaterThanOrEqual(8)
    for (const link of links) expect(link.classes()).toContain('min-h-11')
  })

  it('lists the product and legal links and the support mailbox, and keeps the language switch', async () => {
    const wrapper = await render()
    const hrefs = wrapper.findAll('a').map(a => a.attributes('href'))
    expect(hrefs).toEqual(expect.arrayContaining(['/#como-funciona', '/#precios', '/help', '/terms', '/privacy', '/cookies', '/data-deletion', 'mailto:hola@quinvite.com']))
    expect(wrapper.find('[role="group"]').exists()).toBe(true)
  })
})
