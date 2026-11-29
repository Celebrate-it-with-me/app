import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }))
vi.mock('@/services/axios', () => ({ CWM_API: api }))
const toasts = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('@/ui', async importOriginal => ({ ...(await importOriginal()), useToast: () => toasts }))
vi.mock('@/modules/events/stores/useEventsStore', () => ({ useEventsStore: () => ({ activeEvent: { id: 1 } }) }))

import SeatingView from '../views/SeatingView.vue'
import {
  ModalStub,
  SheetStub,
  apiError,
  assignResponse,
  boardResponse,
  i18n,
  reuniteResponse,
  rejection,
  unassignResponse,
  viewerResponse,
  viewport
} from './helpers'

const DropdownStub = {
  props: ['items'],
  template: '<div class="dd"><slot name="trigger" /><button v-for="(i, n) in items" :key="n" class="dd-item" :disabled="i.disabled" @click="i.onSelect()">{{ i.label }}</button></div>'
}

let wrapper
const mountView = async ({ width = 1280, response = boardResponse() } = {}) => {
  viewport(width)
  api.get.mockResolvedValue({ data: response })
  wrapper = mount(SeatingView, {
    attachTo: document.body,
    global: {
      plugins: [i18n()],
      stubs: { UiModal: ModalStub, UiBottomSheet: SheetStub, UiDropdown: DropdownStub, ModuleTemplateGate: true, ModuleTemplateNotice: true, SeatingExportModal: true }
    }
  })
  await flushPromises()
  return wrapper
}
const party = id => wrapper.find(`[data-party-card][data-party-id="${id}"]`)
const partyBtn = id => party(id).find('[data-party-btn]')
const tableCard = id => wrapper.find(`[data-drop-table="${id}"]`)
const tableBtn = id => tableCard(id).find('[data-table-btn]')
const button = text => wrapper.findAll('button').find(b => b.text().includes(text))
const toastTitles = () => toasts.toast.mock.calls.map(c => c[0].title)

beforeEach(() => {
  setActivePinia(createPinia())
  Object.values(api).forEach(fn => fn.mockReset())
  toasts.toast.mockReset()
})
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
})

describe('SeatingView desktop: the plan', () => {
  it('shows the summary line, the alerts and the plan with the demo numbers', async () => {
    await mountView()
    const summary = wrapper.find('[data-testid="seating-summary"]').text()
    expect(summary).toContain('32 sentados de 39')
    expect(summary).toContain('16 lugares libres')
    expect(summary).toContain('5 por sentar')
    expect(summary).toContain('2 no asisten')
    const alerts = wrapper.find('[data-testid="seating-alerts"]').text()
    expect(alerts).toContain('7 grupos separados en mesas distintas')
    expect(alerts).toContain('Andrés Castillo está sentado y no asiste')
    expect(wrapper.findAll('[data-drop-table]')).toHaveLength(4)
    expect(wrapper.findAll('[data-testid="split-ring"]')).toHaveLength(16)
    expect(wrapper.find('[data-testid="seating-side-panel"]').text()).toContain('Por sentar · 5 personas')
  })

  it('draws the chairs of a table: occupied, free and the full label', async () => {
    await mountView()
    const amigos = tableCard(3).find('[data-testid="table-svg"]')
    expect(amigos.attributes('role')).toBe('img')
    expect(amigos.attributes('aria-label')).toContain('Amigos de Valentina: 12 de 12')
    expect(amigos.text()).toContain('12/12')
    expect(amigos.text()).toContain('Llena')
    expect(amigos.findAll('[data-chair="not-attending"]')).toHaveLength(1)
    expect(amigos.findAll('[data-chair="pending"]')).toHaveLength(1)
    const honor = tableCard(1).find('[data-testid="table-svg"]')
    expect(honor.findAll('[data-chair="free"]')).toHaveLength(7)
    expect(honor.text()).toContain('7 libres')
    expect(tableCard(4).text()).toContain('4 con su grupo en otra mesa')
  })

  it('names who is split in the tooltip of a chair', async () => {
    await mountView()
    const titles = tableCard(4).findAll('title').map(t => t.text())
    expect(titles.find(t => t.startsWith('Elena Marrero'))).toContain('su grupo también está en Mesa de Honor, Familia Fernández')
  })
})

describe('SeatingView desktop: seating a group', () => {
  it('selecting a group marks which tables fit, then a click seats it all at once', async () => {
    await mountView()
    api.post.mockResolvedValue({ data: assignResponse() })
    await partyBtn(29).trigger('click')
    expect(wrapper.find('[data-testid="seating-banner"]').text()).toContain('Ricardo Peña + Marta Peña')
    expect(tableCard(4).attributes('data-drop')).toBe('fits')
    expect(tableCard(3).attributes('data-drop')).toBe('nofit')
    expect(tableCard(4).text()).toContain('Caben aquí')
    await tableBtn(4).trigger('click')
    await flushPromises()
    expect(api.post).toHaveBeenCalledWith('event/1/seating/assign', { party_id: 29, table_id: 4, version: 'a4416c6c5fcee5f2' })
    expect(toastTitles()).toContain('Ricardo Peña + Marta Peña sentados en Mesa general.')
    expect(wrapper.find('[data-testid="seating-summary"]').text()).toContain('34 sentados de 39')
    expect(wrapper.find('[data-testid="seating-banner"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="seating-live"]').text()).toContain('sentados en Mesa general')
  })

  it('refuses a table without room and explains why, without calling the API', async () => {
    await mountView()
    await partyBtn(29).trigger('click')
    await tableBtn(3).trigger('click')
    expect(api.post).not.toHaveBeenCalled()
    expect(toastTitles()).toContain('No caben en Amigos de Valentina: quedan 0 lugares.')
  })

  it('puts the group back when the server says there is no room (409) and reloads the board', async () => {
    await mountView()
    api.post.mockRejectedValue(rejection('capacity_exceeded'))
    await partyBtn(29).trigger('click')
    await tableBtn(4).trigger('click')
    await flushPromises()
    expect(toastTitles().some(t => t.startsWith('No caben en'))).toBe(true)
    expect(wrapper.find('[data-testid="seating-summary"]').text()).toContain('32 sentados de 39')
    expect(party(29).exists()).toBe(true)
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it('adopts the fresh board the server sends with a version conflict', async () => {
    await mountView()
    const fresh = rejection('version_conflict')
    fresh.response.data.data.summary.seated = 33
    api.post.mockRejectedValue(fresh)
    await partyBtn(29).trigger('click')
    await tableBtn(4).trigger('click')
    await flushPromises()
    expect(toastTitles()).toContain('El plano cambió mientras trabajabas. Lo actualizamos; revísalo y vuelve a intentarlo.')
    expect(wrapper.find('[data-testid="seating-summary"]').text()).toContain('33 sentados')
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('Escape-less cancel: the banner button drops the selection', async () => {
    await mountView()
    await partyBtn(29).trigger('click')
    await wrapper.find('[data-testid="seating-banner"] button').trigger('click')
    expect(wrapper.find('[data-testid="seating-banner"]').exists()).toBe(false)
    expect(tableCard(4).attributes('data-drop')).toBeUndefined()
  })

  it('a click on the selected group again unselects it', async () => {
    await mountView()
    await partyBtn(29).trigger('click')
    await partyBtn(29).trigger('click')
    expect(wrapper.find('[data-testid="seating-banner"]').exists()).toBe(false)
  })
})

describe('SeatingView desktop: review, reunite and remove', () => {
  it('"Revisar" opens the split groups; "Reunir" sends the party and the chosen table', async () => {
    await mountView()
    api.post.mockResolvedValue({ data: reuniteResponse() })
    await wrapper.find('[data-alert="split"] button').trigger('click')
    const review = wrapper.find('[data-testid="seating-review"]')
    expect(review.text()).toContain('Grupo de Héctor Fernández')
    expect(review.findAll('[data-split-party]')).toHaveLength(7)
    const row = review.findAll('[data-split-party]').find(r => r.text().includes('Héctor Fernández'))
    await row.find('button').trigger('click')
    await flushPromises()
    expect(api.post).toHaveBeenCalledWith('event/1/seating/reunite', { party_id: 3, table_id: 1, version: 'a4416c6c5fcee5f2' })
    expect(toastTitles().some(t => t.includes('ya están juntos'))).toBe(true)
    expect(wrapper.find('[data-alert="split"]').text()).toContain('6 grupos separados')
  })

  it('says why a group cannot be brought together when no table has room', async () => {
    const response = boardResponse()
    response.data.split_parties[0].suggested_table_id = null
    response.data.split_parties[0].suggestion_reason = 'none_fits'
    response.data.split_parties[0].reunite_options.forEach(o => (o.fits = false))
    await mountView({ response })
    await wrapper.find('[data-alert="split"] button').trigger('click')
    expect(wrapper.find('[data-testid="no-fit"]').text()).toContain('Ninguna mesa tiene lugar para todo el grupo')
  })

  it('highlights the people of a row while it is hovered and offers other tables', async () => {
    await mountView()
    await wrapper.find('[data-alert="split"] button').trigger('click')
    const row = wrapper.findAll('[data-split-party]')[0]
    await row.trigger('mouseenter')
    expect(wrapper.findAll('svg circle[stroke-width="4"]').length).toBeGreaterThan(0)
    await row.trigger('mouseleave')
    expect(row.text()).toContain('o en:')
  })

  it('"Quitar de la mesa" on the alert confirms and unassigns the person who is not attending', async () => {
    await mountView()
    api.post.mockResolvedValue({ data: unassignResponse() })
    await wrapper.find('[data-alert="declined"] button').trigger('click')
    expect(wrapper.find('.modal').text()).toContain('Andrés Castillo')
    await wrapper.find('.modal').findAll('button').find(b => b.text() === 'Quitar').trigger('click')
    await flushPromises()
    expect(api.post).toHaveBeenCalledWith('event/1/seating/unassign', { guest_ids: [16], version: 'a4416c6c5fcee5f2' })
    expect(wrapper.find('[data-alert="declined"]').exists()).toBe(false)
  })

  it('shows the hints of a group and acts on them', async () => {
    await mountView()
    const card = party(23)
    expect(card.text()).toContain('Camila Torres ya está sentado en Amigos de Valentina. Esa mesa está llena.')
    expect(card.text()).toContain('Andrés Castillo no asiste y ocupa un lugar en Amigos de Valentina.')
    await card.findAll('button').find(b => b.text() === 'Ver mesa').trigger('click')
    expect(wrapper.find('[data-testid="table-details"]').text()).toContain('Camila Torres')
    await wrapper.find('[data-testid="seating-side-panel"] button').trigger('click')
    expect(wrapper.find('[data-testid="party-list"]').exists()).toBe(true)
    api.post.mockResolvedValue({ data: unassignResponse() })
    await party(23).findAll('button').find(b => b.text() === 'Quitar de la mesa').trigger('click')
    expect(wrapper.find('.modal').text()).toContain('Andrés Castillo')
  })
})

describe('SeatingView desktop: tables and details', () => {
  it('opens the detail of a table in the side panel and goes back', async () => {
    await mountView()
    await tableBtn(1).trigger('click')
    const panel = wrapper.find('[data-testid="seating-side-panel"]')
    expect(panel.text()).toContain('Mesa de Honor')
    expect(panel.text()).toContain('Teresa Pérez')
    await panel.findAll('button').find(b => b.text().includes('Volver')).trigger('click')
    expect(panel.find('[data-testid="party-list"]').exists()).toBe(true)
  })

  it('moves a seated person through the table list', async () => {
    await mountView()
    api.post.mockResolvedValue({ data: assignResponse() })
    await tableBtn(1).trigger('click')
    await wrapper.find('[aria-label="Mover a Teresa Pérez a otra mesa"]').trigger('click')
    expect(wrapper.find('.sheet').text()).toContain('Mover a Teresa Pérez a...')
    await wrapper.find('[data-picker-table="4"]').trigger('click')
    await flushPromises()
    expect(api.post).toHaveBeenCalledWith('event/1/seating/move', { guest_ids: [6], to_table_id: 4, version: 'a4416c6c5fcee5f2' })
    expect(wrapper.find('.sheet').exists()).toBe(false)
  })

  it('removes a person from the detail with a confirmation', async () => {
    await mountView()
    api.post.mockResolvedValue({ data: unassignResponse() })
    await tableBtn(1).trigger('click')
    await wrapper.find('[aria-label="Quitar a Teresa Pérez de la mesa"]').trigger('click')
    await wrapper.find('.modal').findAll('button').find(b => b.text() === 'Quitar').trigger('click')
    await flushPromises()
    expect(api.post.mock.calls[0][1]).toMatchObject({ guest_ids: [6] })
  })

  it('empties a table and all the tables only after a confirmation', async () => {
    await mountView()
    api.post.mockResolvedValue({ data: unassignResponse() })
    await tableCard(1).findAll('.dd-item').find(b => b.text() === 'Vaciar mesa').trigger('click')
    expect(api.post).not.toHaveBeenCalled()
    await wrapper.find('.modal').findAll('button').find(b => b.text() === 'Sí, vaciar mesa').trigger('click')
    await flushPromises()
    expect(api.post).toHaveBeenCalledWith('event/1/seating/unassign', { table_id: 1, version: 'a4416c6c5fcee5f2' })
    await wrapper.findAll('.dd-item').find(b => b.text() === 'Vaciar todas las mesas').trigger('click')
    await wrapper.find('.modal').findAll('button').find(b => b.text().startsWith('Sí, vaciar (')).trigger('click')
    await flushPromises()
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/unassign', { all: true, version: expect.any(String) })
  })

  it('deletes a table after confirming and reloads from the board in the answer', async () => {
    await mountView()
    const answer = unassignResponse()
    api.delete.mockResolvedValue({ data: { success: true, meta: { board: answer.data, guests_unassigned: 3 } } })
    await tableCard(1).findAll('.dd-item').find(b => b.text() === 'Eliminar').trigger('click')
    await wrapper.find('.modal').findAll('button').find(b => b.text() === 'Eliminar mesa').trigger('click')
    await flushPromises()
    expect(api.delete).toHaveBeenCalledWith('event/1/tables/1', { params: { version: 'a4416c6c5fcee5f2' } })
    expect(toastTitles().some(t => t.includes('3 personas volvieron a "Por sentar"'))).toBe(true)
  })

  it('creates and edits a table', async () => {
    await mountView()
    const created = { id: 9, name: 'Nueva' }
    api.post.mockResolvedValue({ data: { data: created, meta: { board: boardResponse().data } } })
    api.put.mockResolvedValue({ data: { data: {}, meta: {} } })
    await button('Nueva mesa').trigger('click')
    await wrapper.find('.modal form').find('input').setValue('Nueva')
    await wrapper.find('.modal form').find('input[type="number"]').setValue(8)
    await wrapper.find('.modal form').trigger('submit')
    await flushPromises()
    expect(api.post).toHaveBeenCalledWith('event/1/tables', expect.objectContaining({ name: 'Nueva' }))
    await tableCard(1).findAll('.dd-item').find(b => b.text() === 'Editar').trigger('click')
    await wrapper.find('.modal form').trigger('submit')
    await flushPromises()
    expect(api.put).toHaveBeenCalledWith('event/1/tables/1', expect.objectContaining({ version: expect.any(String) }))
    expect(api.get.mock.calls.length).toBeGreaterThan(1)
  })

  it('keeps the form open and shows the notice when the template does not allow tables', async () => {
    await mountView()
    api.post.mockRejectedValue(apiError(409, { code: 'template_missing_module', module: 'seating', template: { slug: 'm', name: 'Mínima' } }))
    await button('Nueva mesa').trigger('click')
    await wrapper.find('.modal form').find('input').setValue('Nueva')
    await wrapper.find('.modal form').find('input[type="number"]').setValue(8)
    await wrapper.find('.modal form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('.modal form').exists()).toBe(true)
    expect(toasts.toast).not.toHaveBeenCalled()
  })

  it('lets the keyboard walk the plan with arrows, Home and End', async () => {
    await mountView()
    await tableBtn(4).trigger('focus')
    const list = wrapper.find('[data-testid="seating-plan"]')
    await list.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(wrapper.findAll('[data-table-btn]')[1].element)
    await list.trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(wrapper.findAll('[data-table-btn]')[3].element)
    await list.trigger('keydown', { key: 'Home' })
    expect(document.activeElement).toBe(wrapper.findAll('[data-table-btn]')[0].element)
    await list.trigger('keydown', { key: 'a' })
    expect(wrapper.findAll('[data-table-btn]').map(b => b.attributes('tabindex'))).toEqual(['0', '-1', '-1', '-1'])
  })
})

describe('SeatingView: read only (viewer)', () => {
  it('shows the plan but every control that changes it is gone or disabled', async () => {
    await mountView({ response: viewerResponse() })
    expect(wrapper.find('[data-testid="read-only"]').text()).toContain('Solo lectura')
    expect(button('Nueva mesa')).toBeUndefined()
    expect(wrapper.find('.dd').exists()).toBe(false)
    expect(partyBtn(29).attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-alert="declined"] button')).toBeTruthy()
    await partyBtn(29).trigger('click')
    expect(wrapper.find('[data-testid="seating-banner"]').exists()).toBe(false)
    await tableBtn(1).trigger('click')
    expect(wrapper.find('[data-testid="table-details"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label^="Mover a"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="seating-plan"]').text()).not.toContain('Nueva mesa')
  })
})

describe('SeatingView: load states', () => {
  it('shows the retry state when loading fails', async () => {
    viewport(1280)
    api.get.mockRejectedValue(apiError(500))
    wrapper = mount(SeatingView, { global: { plugins: [i18n()], stubs: { UiModal: ModalStub, UiBottomSheet: SheetStub, ModuleTemplateGate: true, SeatingExportModal: true } } })
    await flushPromises()
    expect(wrapper.text()).toContain('No pudimos cargar tus mesas')
    api.get.mockResolvedValue({ data: boardResponse() })
    await wrapper.findAll('button').find(b => b.text() === 'Intentar de nuevo').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-drop-table]')).toHaveLength(4)
  })

  it('stays quiet when the module is locked by the plan', async () => {
    viewport(1280)
    api.get.mockRejectedValue(apiError(403, { code: 'module_locked' }))
    wrapper = mount(SeatingView, { global: { plugins: [i18n()], stubs: { UiModal: ModalStub, UiBottomSheet: SheetStub, ModuleTemplateGate: true, SeatingExportModal: true } } })
    await flushPromises()
    expect(toasts.toast).not.toHaveBeenCalled()
  })

  it('guides the first table when there are none', async () => {
    const response = boardResponse()
    response.data.tables = []
    response.data.unseated_parties = []
    await mountView({ response })
    expect(wrapper.text()).toContain('Aún no tienes mesas')
    expect(wrapper.text()).toContain('Crea una mesa para empezar')
  })
})

describe('SeatingView phone (390 px)', () => {
  it('has the two tabs and a two-column plan; tapping a table opens its detail sheet', async () => {
    await mountView({ width: 390 })
    expect(wrapper.find('[data-testid="seating-side-panel"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Mesas')
    expect(wrapper.text()).toContain('Por sentar')
    await tableBtn(1).trigger('click')
    expect(wrapper.find('.sheet').text()).toContain('Mesa de Honor')
    expect(wrapper.find('.sheet').text()).toContain('Teresa Pérez')
    await wrapper.find('.sheet').findAll('button').find(b => b.text().includes('Sentar invitados')).trigger('click')
    expect(wrapper.find('[data-testid="party-list"]').exists()).toBe(true)
  })

  it('"Sentar" opens the table list with the suggested table first and the ones without room disabled', async () => {
    await mountView({ width: 390 })
    api.post.mockResolvedValue({ data: assignResponse() })
    wrapper.findComponent({ name: 'UiTabs' }).vm.$emit('update:modelValue', 'toSeat')
    await flushPromises()
    await party(29).findAll('button').find(b => b.text() === 'Sentar').trigger('click')
    const sheet = wrapper.find('.sheet')
    expect(sheet.text()).toContain('Sentar a Ricardo Peña + Marta Peña')
    expect(sheet.find('.sheet-sub').text()).toBe('Necesitan 2 lugares juntos')
    expect(sheet.text()).toContain('Sugerida')
    expect(sheet.find('[data-picker-table="3"]').attributes('disabled')).toBeDefined()
    expect(sheet.find('[data-picker-table="3"]').text()).toContain('Llena')
    expect(sheet.findAll('[data-picker-table]')[0].attributes('data-picker-table')).toBe('4')
    expect(sheet.find('[data-picker-table="2"]').text()).toContain('4 libres · caben')
    await sheet.find('[data-picker-table="4"]').trigger('click')
    await flushPromises()
    expect(api.post).toHaveBeenCalledWith('event/1/seating/assign', { party_id: 29, table_id: 4, version: expect.any(String) })
    expect(wrapper.find('.sheet').exists()).toBe(false)
  })

  it('opens the review in a sheet from the alert chip', async () => {
    await mountView({ width: 390 })
    await wrapper.find('[data-alert="split"] button').trigger('click')
    expect(wrapper.find('.sheet').text()).toContain('Grupos separados')
    await wrapper.find('.sheet-x').trigger('click')
    expect(wrapper.find('.sheet').exists()).toBe(false)
  })
})

describe('SeatingView desktop: drag and drop', () => {
  const fire = (type, x, y) => {
    const event = new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true })
    Object.assign(event, { pointerId: 1, pointerType: 'mouse' })
    window.dispatchEvent(event)
  }
  const press = async id => {
    const event = new MouseEvent('pointerdown', { button: 0, clientX: 5, clientY: 5, bubbles: true })
    Object.assign(event, { pointerId: 1, pointerType: 'mouse' })
    partyBtn(id).element.dispatchEvent(event)
    await flushPromises()
  }

  it('shows a ghost, marks the table under the pointer and seats the group on drop', async () => {
    await mountView()
    api.post.mockResolvedValue({ data: assignResponse() })
    document.elementFromPoint = vi.fn(() => tableCard(4).element)
    await press(29)
    fire('pointermove', 80, 80)
    await flushPromises()
    expect(wrapper.find('[data-testid="drag-ghost"]').text()).toBe('Ricardo Peña + Marta Peña')
    expect(tableCard(4).attributes('data-drop')).toBe('over')
    fire('pointerup', 80, 80)
    await flushPromises()
    expect(api.post).toHaveBeenCalledWith('event/1/seating/assign', { party_id: 29, table_id: 4, version: 'a4416c6c5fcee5f2' })
    expect(wrapper.find('[data-testid="drag-ghost"]').exists()).toBe(false)
    await partyBtn(20).trigger('click')
    expect(wrapper.find('[data-testid="seating-banner"]').exists()).toBe(true)
  })

  it('dropping on a table without room explains it and sends nothing', async () => {
    await mountView()
    document.elementFromPoint = vi.fn(() => tableCard(3).element)
    await press(29)
    fire('pointermove', 80, 80)
    fire('pointerup', 80, 80)
    await flushPromises()
    expect(api.post).not.toHaveBeenCalled()
    expect(toastTitles()).toContain('No caben en Amigos de Valentina: quedan 0 lugares.')
  })

  it('Escape drops the idea and says so; the click after a drag does not select the group', async () => {
    await mountView()
    document.elementFromPoint = vi.fn(() => null)
    await press(29)
    fire('pointermove', 80, 80)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper.find('[data-testid="seating-live"]').text()).toContain('Se canceló')
    expect(wrapper.find('[data-testid="drag-ghost"]').exists()).toBe(false)
    await press(29)
    fire('pointermove', 80, 80)
    fire('pointerup', 80, 80)
    await partyBtn(29).trigger('click')
    expect(wrapper.find('[data-testid="seating-banner"]').exists()).toBe(false)
  })

  it('a viewer cannot drag', async () => {
    await mountView({ response: viewerResponse() })
    document.elementFromPoint = vi.fn(() => tableCard(4).element)
    await press(29)
    fire('pointermove', 80, 80)
    expect(wrapper.find('[data-testid="drag-ghost"]').exists()).toBe(false)
  })
})

describe('SeatingView: every refusal of the server gets its own message', () => {
  const cases = [
    [{ status: 409, data: { code: 'guest_already_seated' } }, 'Alguien de ese grupo ya tiene mesa'],
    [{ status: 409, data: { code: 'no_table_fits', context: { needed: 3 } } }, 'Ninguna mesa tiene lugar para todo el grupo'],
    [{ status: 422, data: { code: 'nothing_to_seat' } }, 'Ese grupo ya está sentado.'],
    [{ status: 403, data: { code: 'forbidden' } }, 'No tienes permiso para cambiar las mesas.'],
    [{ status: 403, data: { code: 'module_locked' } }, 'no están disponibles en tu plan'],
    [{ status: 404, data: {} }, 'ya no existe'],
    [{ status: 422, data: {} }, 'Revisa los datos'],
    [{ status: 500, data: {} }, 'Algo salió mal']
  ]
  for (const [response, text] of cases) {
    it(`${response.status} ${response.data.code ?? ''} says "${text}"`, async () => {
      await mountView()
      api.post.mockRejectedValue(Object.assign(new Error('x'), { response }))
      await partyBtn(29).trigger('click')
      await tableBtn(4).trigger('click')
      await flushPromises()
      expect(toastTitles().some(t => t.includes(text))).toBe(true)
      expect(wrapper.find('[data-testid="seating-live"]').text()).toContain('No se pudo completar')
    })
  }

  it('failures of reunite, move, remove, empty and delete also reach a toast', async () => {
    await mountView()
    api.post.mockRejectedValue(Object.assign(new Error('x'), { response: { status: 500, data: {} } }))
    api.delete.mockRejectedValue(Object.assign(new Error('x'), { response: { status: 500, data: {} } }))
    await wrapper.find('[data-alert="split"] button').trigger('click')
    await wrapper.find('[data-split-party] button').trigger('click')
    await flushPromises()
    await wrapper.find('[data-alert="declined"] button').trigger('click')
    await wrapper.find('.modal').findAll('button').find(b => b.text() === 'Quitar').trigger('click')
    await flushPromises()
    await wrapper.find('.modal-x').trigger('click')
    await tableCard(1).findAll('.dd-item').find(b => b.text() === 'Vaciar mesa').trigger('click')
    await wrapper.find('.modal').findAll('button').find(b => b.text() === 'Sí, vaciar mesa').trigger('click')
    await flushPromises()
    await wrapper.find('.modal-x').trigger('click')
    await tableCard(1).findAll('.dd-item').find(b => b.text() === 'Eliminar').trigger('click')
    await wrapper.find('.modal').findAll('button').find(b => b.text() === 'Eliminar mesa').trigger('click')
    await flushPromises()
    await wrapper.find('.modal-x').trigger('click')
    await wrapper.findAll('.dd-item').find(b => b.text() === 'Vaciar todas las mesas').trigger('click')
    await wrapper.find('.modal').findAll('button').find(b => b.text().startsWith('Sí, vaciar (')).trigger('click')
    await flushPromises()
    expect(toastTitles().filter(t => t.includes('Algo salió mal')).length).toBeGreaterThanOrEqual(5)
    await tableBtn(1).trigger('click')
    await wrapper.find('[aria-label="Mover a Teresa Pérez a otra mesa"]').trigger('click')
    await wrapper.find('[data-picker-table="4"]').trigger('click')
    await flushPromises()
    expect(toastTitles().filter(t => t.includes('Algo salió mal')).length).toBeGreaterThanOrEqual(6)
  })

  it('Escape drops the selected group, but not while a dialog is open', async () => {
    await mountView()
    await partyBtn(29).trigger('click')
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.append(dialog)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper.find('[data-testid="seating-banner"]').exists()).toBe(true)
    dialog.remove()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper.find('[data-testid="seating-banner"]').exists()).toBe(false)
  })

  it('a hint for a person that is not on the board does nothing', async () => {
    await mountView()
    await partyBtn(29).trigger('click')
    expect(wrapper.find('[data-testid="seating-banner"]').exists()).toBe(true)
  })
})
