import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import es from '@/locales/es'
import en from '@/locales/en'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }))
vi.mock('@/services/axios', () => ({ CWM_API: api }))
vi.mock('@/ui', async importOriginal => ({ ...(await importOriginal()), useToast: () => ({ toast: vi.fn() }) }))
vi.mock('@/modules/events/stores/useEventsStore', () => ({ useEventsStore: () => ({ activeEvent: { id: 1 } }) }))

import SeatingView from '../views/SeatingView.vue'
import SeatingTableDetails from '../components/SeatingTableDetails.vue'
import SeatingUnassignedGuests from '../components/SeatingUnassignedGuests.vue'

const tables = [
  { id: 1, name: 'Honor', capacity: 4, type: 'vip', priority: 10, assigned_guests: [{ id: 101, name: 'Valentina Rosales', rsvpStatus: 'attending' }], available_seats: 3 },
  { id: 2, name: 'Familia', capacity: 3, type: 'family', priority: 5, assigned_guests: [], available_seats: 3 }
]
const guests = [{ id: 5, name: 'Sofia Rivas', rsvpStatus: 'pending', parentId: null }]

// width -> which of the two layout queries match
const media = width => {
  window.matchMedia = query => {
    const min = Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0)
    return { matches: width >= min, addEventListener() {}, removeEventListener() {} }
  }
}

let wrapper
const mountView = async width => {
  media(width)
  api.get.mockImplementation(url =>
    Promise.resolve({ data: { data: url.endsWith('/seating/unassigned') ? guests : tables } })
  )
  wrapper = mount(SeatingView, {
    global: {
      plugins: [createI18n({ legacy: false, locale: 'es', fallbackLocale: 'es', messages: { es } })],
      stubs: { UiModal: true, ModuleTemplateGate: true, ModuleTemplateNotice: true }
    }
  })
  await flushPromises()
  return wrapper
}
const detailPanel = () => wrapper.find('[data-testid="seating-detail-panel"]')
const unassignedSection = () => wrapper.find('section[aria-labelledby="seating-unassigned-title"]')
const shown = el => el.element.style.display !== 'none'
const gridOf = () => wrapper.find('section[aria-labelledby="seating-tables-title"]').element.parentElement
const pickTable = async name => {
  const b = wrapper.findAll('section[aria-labelledby="seating-tables-title"] button[aria-pressed]').find(x => x.text().includes(name))
  await b.trigger('click')
  await flushPromises()
}

beforeEach(() => {
  setActivePinia(createPinia())
  Object.values(api).forEach(fn => fn.mockReset())
})
afterEach(() => wrapper?.unmount())

describe('SeatingView layout by width', () => {
  it('from 1440 px keeps three columns: the first table is open and the unseated list shows too', async () => {
    await mountView(1440)
    expect([...gridOf().classList]).toContain('min-[1440px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.15fr)]')
    expect(detailPanel().exists()).toBe(true)
    expect(detailPanel().text()).toContain('Honor')
    expect(shown(unassignedSection())).toBe(true)
    expect(wrapper.text()).not.toContain('Volver a Sin sentar')
  })

  it('between 1024 and 1439 px the side panel starts on the unseated list, with no detail', async () => {
    await mountView(1200)
    expect(detailPanel().exists()).toBe(false)
    expect(shown(unassignedSection())).toBe(true)
    expect([...gridOf().classList]).toContain('lg:max-[1439px]:grid-cols-[minmax(0,1fr)_300px]')
  })

  it('between 1024 and 1439 px opening a table puts its detail in the side panel and "back" restores the list', async () => {
    await mountView(1200)
    await pickTable('Honor')
    expect(detailPanel().exists()).toBe(true)
    expect(detailPanel().text()).toContain('Valentina Rosales')
    expect(shown(unassignedSection())).toBe(false)
    const back = detailPanel().findAll('button').find(b => b.text().includes('Volver a Sin sentar'))
    expect(back).toBeTruthy()
    await back.trigger('click')
    expect(detailPanel().exists()).toBe(false)
    expect(shown(unassignedSection())).toBe(true)
  })

  it('below 1024 px there is no side panel: tabs and the bottom detail stay as they were', async () => {
    await mountView(390)
    expect(detailPanel().exists()).toBe(false)
    expect(wrapper.find('[role="tablist"]').exists()).toBe(true)
    await pickTable('Honor')
    expect(detailPanel().exists()).toBe(false)
  })
})

describe('person names are never broken by letters', () => {
  it('the detail, the unseated rows, and the table card use overflow-wrap normal', async () => {
    media(1280)
    const i18n = createI18n({ legacy: false, locale: 'en', fallbackLocale: 'en', messages: { en } })
    const details = mount(SeatingTableDetails, { props: { table: tables[0] }, global: { plugins: [i18n] } })
    const name = details.findAll('p').find(p => p.text() === 'Valentina Rosales')
    expect(name.classes()).toContain('[overflow-wrap:normal]')
    expect(name.classes()).not.toContain('break-words')
    expect(name.classes()).not.toContain('break-all')
    const list = mount(SeatingUnassignedGuests, { props: { guests }, global: { plugins: [i18n] } })
    const row = list.findAll('span').find(s => s.text() === 'Sofia Rivas')
    expect(row.classes()).toContain('[overflow-wrap:normal]')
    expect(row.classes()).not.toContain('break-words')
  })
})
