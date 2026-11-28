import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const { CWM_API } = vi.hoisted(() => ({ CWM_API: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))
vi.mock('@/services/axios', () => ({ CWM_API }))
vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/', params: {}, query: {} }), useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/modules/template-picker/components/ModuleTemplateGate.vue', () => ({ default: { template: '<div />' } }))

import i18n from '@/locales/i18n'
import CCommentsView from '../views/CCommentsView.vue'
import { useEventsStore } from '@/modules/events/stores/useEventsStore'
import { useUserStore } from '@/stores/useUserStore'

const COUNTS = { total: 12, visible: 8, hidden: 3, pendingReview: 1, pinned: 2, favorites: 5 }
const raw = (id, extra = {}) => ({
  id,
  comment: `Mensaje ${id}`,
  status: 'visible',
  isPinned: false,
  isFavorite: false,
  created_at: `2026-01-0${id}T10:00:00Z`,
  author: { name: `Invitado ${id}` },
  ...extra
})
const page = (data, { counts = COUNTS, last = 1, current = 1 } = {}) => ({
  status: 200,
  data: { data, meta: { current_page: current, last_page: last, per_page: 10, counts: { ...counts } } }
})

let wrapper
const lastParams = () => CWM_API.get.mock.calls.at(-1)[1].params
const tick = async () => {
  await flushPromises()
}

async function mountView(response = page([raw(1), raw(2, { isPinned: true })])) {
  setActivePinia(createPinia())
  useUserStore().activeEvent = 7
  useEventsStore().activeEvent = { id: 7 }
  CWM_API.get.mockResolvedValue(response)
  wrapper = mount(CCommentsView, { global: { plugins: [i18n], stubs: { 'router-link': true } }, attachTo: document.body })
  await tick()
  return wrapper
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  Object.values(CWM_API).forEach(f => f.mockReset())
  window.matchMedia = window.matchMedia || (() => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} })
})
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
})

beforeAll(() => {
  i18n.global.locale.value = 'es'
})

describe('comments panel list query', () => {
  it('loads page 1 newest first, with no filter, and shows the totals of the whole event', async () => {
    await mountView()
    expect(CWM_API.get.mock.calls[0][0]).toBe('event/7/comments/paginated')
    expect(lastParams()).toMatchObject({ page: 1, sort: 'newest' })
    expect(lastParams().search).toBeUndefined()
    expect(lastParams().status).toBeUndefined()
    expect(wrapper.get('[data-testid=count-all]').text()).toBe('12')
    expect(wrapper.get('[data-testid=count-pinned]').text()).toBe('2')
    expect(wrapper.get('[data-testid=chip-pending]').exists()).toBe(true)
  })

  it('sends the chosen chip to the server and starts again at page 1', async () => {
    await mountView()
    await wrapper.get('[data-testid=chip-hidden]').trigger('click')
    await tick()
    expect(lastParams()).toMatchObject({ page: 1, status: 'hidden' })
    await wrapper.get('[data-testid=chip-pinned]').trigger('click')
    await tick()
    expect(lastParams()).toMatchObject({ page: 1, pinned: 1 })
    expect(lastParams().status).toBeUndefined()
    await wrapper.get('[data-testid=chip-favorites]').trigger('click')
    await tick()
    expect(lastParams()).toMatchObject({ favorite: 1 })
    await wrapper.get('[data-testid=chip-pending]').trigger('click')
    await tick()
    expect(lastParams()).toMatchObject({ status: 'pending_review' })
    await wrapper.get('[data-testid=chip-visible]').trigger('click')
    await tick()
    expect(lastParams()).toMatchObject({ status: 'visible' })
    await wrapper.get('[data-testid=chip-all]').trigger('click')
    await tick()
    expect(lastParams().status).toBeUndefined()
  })

  it('sends the order to the server', async () => {
    await mountView()
    await wrapper.get('[data-testid=sort]').trigger('click')
    await tick()
    expect(lastParams()).toMatchObject({ page: 1, sort: 'oldest' })
  })

  it('searches only after a pause in typing', async () => {
    await mountView()
    const calls = CWM_API.get.mock.calls.length
    const input = wrapper.get('input[type=search]')
    await input.setValue('an')
    await input.setValue('ana')
    vi.advanceTimersByTime(200)
    expect(CWM_API.get.mock.calls.length).toBe(calls)
    vi.advanceTimersByTime(150)
    await tick()
    expect(CWM_API.get.mock.calls.length).toBe(calls + 1)
    expect(lastParams()).toMatchObject({ search: 'ana', page: 1 })
  })

  it('keeps the filters (and says so) when a filter matches nothing', async () => {
    await mountView()
    CWM_API.get.mockResolvedValue(page([], { counts: COUNTS }))
    await wrapper.get('[data-testid=chip-hidden]').trigger('click')
    await tick()
    expect(wrapper.text()).toContain('No encontramos comentarios')
    expect(wrapper.find('[data-testid=chip-all]').exists()).toBe(true)
  })

  it('shows the empty state only when the event has no comments at all', async () => {
    await mountView(page([], { counts: { ...COUNTS, total: 0 } }))
    expect(wrapper.text()).toContain('Aún no hay comentarios')
    expect(wrapper.find('[data-testid=chip-all]').exists()).toBe(false)
  })

  it('loads the next page keeping the current query', async () => {
    await mountView(page([raw(1)], { last: 2 }))
    CWM_API.get.mockResolvedValue(page([raw(2)], { last: 2, current: 2 }))
    const more = wrapper.findAll('button').find(b => b.text().includes('Ver más comentarios'))
    await more.trigger('click')
    await tick()
    expect(lastParams()).toMatchObject({ page: 2, sort: 'newest' })
    expect(wrapper.findAll('[data-testid=author]')).toHaveLength(2)
  })

  it('does not break when the list fails to load', async () => {
    setActivePinia(createPinia())
    useUserStore().activeEvent = 7
    vi.spyOn(console, 'error').mockImplementation(() => {})
    CWM_API.get.mockRejectedValue(new Error('offline'))
    wrapper = mount(CCommentsView, { global: { plugins: [i18n], stubs: { 'router-link': true } }, attachTo: document.body })
    await tick()
    expect(wrapper.find('.animate-pulse, [class*=skeleton]').exists()).toBe(false)
  })

  it('runs one request at a time and repeats once if the query changed meanwhile', async () => {
    await mountView()
    let release
    CWM_API.get.mockImplementationOnce(() => new Promise(r => (release = () => r(page([raw(1)])))))
    CWM_API.get.mockResolvedValue(page([raw(1)]))
    await wrapper.get('[data-testid=chip-hidden]').trigger('click')
    await wrapper.get('[data-testid=chip-pinned]').trigger('click')
    const during = CWM_API.get.mock.calls.length
    release()
    await tick()
    expect(CWM_API.get.mock.calls.length).toBe(during + 1)
    expect(lastParams()).toMatchObject({ pinned: 1 })
  })
})

describe('comments panel actions', () => {
  it('toggles pin and favorite from the detail and keeps the chip totals right', async () => {
    await mountView()
    CWM_API.post.mockResolvedValue({ status: 200 })
    CWM_API.put.mockResolvedValue({ status: 200 })
    CWM_API.patch.mockResolvedValue({ status: 200 })
    const pin = wrapper.get('[data-testid=toggle-pin]')
    const before = pin.attributes('aria-pressed')
    await pin.trigger('click')
    await tick()
    expect(wrapper.get('[data-testid=toggle-pin]').attributes('aria-pressed')).not.toBe(before)
    const pinnedCount = Number(wrapper.get('[data-testid=count-pinned]').text())
    expect(pinnedCount).toBe(3)
    await wrapper.get('[data-testid=toggle-favorite]').trigger('click')
    await tick()
    expect(wrapper.get('[data-testid=toggle-favorite]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid=count-favorites]').text()).toBe('6')
  })

  it('changes the visibility and moves the totals', async () => {
    await mountView()
    CWM_API.post.mockResolvedValue({ status: 200 })
    CWM_API.put.mockResolvedValue({ status: 200 })
    CWM_API.patch.mockResolvedValue({ status: 200 })
    const hide = wrapper.findAll('button').find(b => b.text() === 'Oculto' && b.attributes('aria-pressed'))
    await hide.trigger('click')
    await tick()
    expect(wrapper.get('[data-testid=count-visible]').text()).toBe('7')
    expect(wrapper.get('[data-testid=count-hidden]').text()).toBe('4')
  })

  it('always asks before deleting, and deletes only after confirming', async () => {
    await mountView()
    CWM_API.delete.mockResolvedValue({ status: 200 })
    await wrapper.get('[data-testid=delete]').trigger('click')
    await tick()
    expect(CWM_API.delete).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('¿Eliminar este comentario?')
    const cancel = [...document.body.querySelectorAll('button')].find(b => b.textContent.trim() === 'Cancelar')
    cancel.click()
    await tick()
    expect(CWM_API.delete).not.toHaveBeenCalled()

    await wrapper.get('[data-testid=delete]').trigger('click')
    await tick()
    const confirm = [...document.body.querySelectorAll('[role=dialog] button')].find(b => b.textContent.trim() === 'Eliminar comentario')
    confirm.click()
    await tick()
    expect(CWM_API.delete).toHaveBeenCalledTimes(1)
    expect(wrapper.findAll('[data-testid=author]')).toHaveLength(1)
    expect(wrapper.get('[data-testid=count-all]').text()).toBe('11')
  })

  it('shows a toast-free failure when saving a toggle fails', async () => {
    await mountView()
    CWM_API.post.mockRejectedValue(new Error('x'))
    CWM_API.put.mockRejectedValue(new Error('x'))
    CWM_API.patch.mockRejectedValue(new Error('x'))
    await wrapper.get('[data-testid=toggle-favorite]').trigger('click')
    await tick()
    expect(wrapper.get('[data-testid=toggle-favorite]').attributes('aria-pressed')).toBe('false')
  })

  it('reports a failed visibility change and a failed delete without losing the comment', async () => {
    await mountView()
    CWM_API.patch.mockRejectedValue(new Error('x'))
    CWM_API.delete.mockRejectedValue(new Error('x'))
    const hide = wrapper.findAll('button').find(b => b.text() === 'Oculto' && b.attributes('aria-pressed'))
    await hide.trigger('click')
    await tick()
    expect(wrapper.get('[data-testid=count-hidden]').text()).toBe('3')
    await wrapper.get('[data-testid=delete]').trigger('click')
    await tick()
    const confirm = [...document.body.querySelectorAll('[role=dialog] button')].find(b => b.textContent.trim() === 'Eliminar comentario')
    confirm.click()
    await tick()
    expect(wrapper.findAll('[data-testid=author]')).toHaveLength(2)
  })

  it('on a phone the detail opens in a sheet when a comment is chosen', async () => {
    window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
    await mountView()
    expect(wrapper.find('[data-testid=toggle-pin]').exists()).toBe(false)
    await wrapper.get('[aria-label="Abrir comentario de Invitado 2"]').trigger('click')
    await tick()
    expect(document.body.querySelector('[role=dialog] [data-testid=toggle-pin]')).toBeTruthy()
  })

  it('reads createdAtIso from the API and never invents the current time', async () => {
    const old = new Date(Date.now() - 15 * 86400000).toISOString()
    await mountView(page([raw(1, { createdAtIso: old, createdAt: 'hace 15 días', created_at: undefined }), raw(2, { created_at: undefined, createdAt: 'hace 1 minuto' })]))
    const times = wrapper.findAll('time')
    expect(times[0].attributes('datetime')).toBe(old)
    expect(times[1].text()).toBe('hace 1 minuto')
    expect(times[1].attributes('datetime')).toBeUndefined()
  })
})

describe('comments panel: pinned first', () => {
  const ids = () => wrapper.findAll('[aria-label^="Abrir comentario"]').map(b => b.attributes('aria-label').replace('Abrir comentario de Invitado ', ''))

  it('splits the list into Fijados and Resto, pinned on top whatever the server order was, with the labels in that order', async () => {
    await mountView(page([raw(1), raw(2, { isPinned: true }), raw(3), raw(4, { isPinned: true })]))
    expect(ids()).toEqual(['2', '4', '1', '3'])
    const labels = wrapper.findAll('h2').map(h => h.text())
    expect(labels).toEqual(['Fijados', 'Resto'])
    const html = wrapper.html()
    expect(html.indexOf('group-pinned')).toBeLessThan(html.indexOf('Invitado 2'))
    expect(html.indexOf('group-rest')).toBeGreaterThan(html.indexOf('Invitado 4'))
    expect(html.indexOf('group-rest')).toBeLessThan(html.indexOf('Invitado 1'))
  })

  it('shows no labels when nothing is pinned, nor when everything is', async () => {
    await mountView(page([raw(1), raw(2)]))
    expect(wrapper.find('[data-testid=group-pinned]').exists()).toBe(false)
    expect(wrapper.find('[data-testid=group-rest]').exists()).toBe(false)
    wrapper.unmount()
    await mountView(page([raw(1, { isPinned: true }), raw(2, { isPinned: true })]))
    expect(wrapper.find('[data-testid=group-pinned]').exists()).toBe(false)
  })

  it('with only pinned comments on the first page and more to load, it already labels the group; "Load more" does not repeat the labels', async () => {
    await mountView(page([raw(1, { isPinned: true }), raw(2, { isPinned: true })], { last: 2 }))
    expect(wrapper.findAll('h2').map(h => h.text())).toEqual(['Fijados'])
    CWM_API.get.mockResolvedValue(page([raw(3), raw(4)], { last: 2, current: 2 }))
    await wrapper.findAll('button').find(b => b.text().includes('Ver más comentarios')).trigger('click')
    await tick()
    expect(ids()).toEqual(['1', '2', '3', '4'])
    expect(wrapper.findAll('h2').map(h => h.text())).toEqual(['Fijados', 'Resto'])
  })

  it('in English the labels read Pinned and The rest', async () => {
    i18n.global.locale.value = 'en'
    await mountView(page([raw(1), raw(2, { isPinned: true })]))
    expect(wrapper.findAll('h2').map(h => h.text())).toEqual(['Pinned', 'The rest'])
    i18n.global.locale.value = 'es'
  })
})

