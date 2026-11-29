import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { ModalStub, board, i18n } from './helpers'

import SeatingSummary from '../components/SeatingSummary.vue'
import SeatingAlertsBar from '../components/SeatingAlertsBar.vue'
import SeatingTableSvg from '../components/SeatingTableSvg.vue'
import SeatingTableCard from '../components/SeatingTableCard.vue'
import SeatingPartyCard from '../components/SeatingPartyCard.vue'
import SeatingPartyList from '../components/SeatingPartyList.vue'
import SeatingReview from '../components/SeatingReview.vue'
import SeatingTableDetails from '../components/SeatingTableDetails.vue'
import SeatingTablePicker from '../components/SeatingTablePicker.vue'
import SeatingPlan from '../components/SeatingPlan.vue'
import SeatingClearTableModal from '../components/SeatingClearTableModal.vue'
import SeatingDeleteTableModal from '../components/SeatingDeleteTableModal.vue'
import SeatingRemoveGuestModal from '../components/SeatingRemoveGuestModal.vue'
import SeatingClearAllModal from '../components/SeatingClearAllModal.vue'
import { guestIndex } from '../utils/board'

const DropdownStub = {
  props: ['items'],
  template: '<div><slot name="trigger" /><button v-for="(i, n) in items" :key="n" class="dd-item" :disabled="i.disabled" @click="i.onSelect()">{{ i.label }}</button></div>'
}
const mountC = (component, props = {}, locale = 'es') =>
  mount(component, { props, global: { plugins: [i18n(locale)], stubs: { UiModal: ModalStub, UiDropdown: DropdownStub } } })
const tableOf = id => board().tables.find(t => t.id === id)
const partyOf = id => board().unseated_parties.find(p => p.party_id === id)
const byId = id => board().tables.find(t => t.id === id)

describe('SeatingSummary', () => {
  it('writes the line and the bar from the summary, in both languages', () => {
    const w = mountC(SeatingSummary, { summary: board().summary })
    for (const part of ['32 sentados de 39', '16 lugares libres', '5 por sentar', '2 no asisten']) expect(w.text()).toContain(part)
    expect(w.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('82')
    const en = mountC(SeatingSummary, { summary: board().summary }, 'en')
    expect(en.text()).toContain('32 seated of 39')
    expect(en.text()).toContain('16 free seats')
    expect(en.text()).toContain('5 to seat')
  })

  it('uses the singular and drops the parts that are zero', () => {
    const w = mountC(SeatingSummary, { summary: { total_people: 3, seated: 1, free_seats: 1, unseated: 0, not_attending: 0 } })
    expect(w.text()).toContain('1 sentado de 3')
    expect(w.text()).toContain('1 lugar libre')
    expect(w.text()).toContain('Todos sentados')
    expect(w.text()).not.toContain('no asiste')
  })

  it('has a word for an event without guests and nothing before the board arrives', () => {
    const w = mountC(SeatingSummary, { summary: { total_people: 0, seated: 0, free_seats: 0, unseated: 0, not_attending: 0 } })
    expect(w.text()).toContain('Aún no hay invitados')
    expect(w.find('[role="progressbar"]').exists()).toBe(false)
    expect(mountC(SeatingSummary, { summary: null }).html()).toBe('<!--v-if-->')
    expect(mountC(SeatingSummary, { summary: { total_people: 2, seated: 1, free_seats: -1, unseated: 1 } }).text()).not.toContain('libres')
  })
})

describe('SeatingAlertsBar', () => {
  it('renders nothing without warnings', () => {
    expect(mountC(SeatingAlertsBar, { warnings: {}, notAttending: [] }).find('ul').exists()).toBe(false)
  })

  it('shows split groups and a declined person with their actions', async () => {
    const b = board()
    const w = mountC(SeatingAlertsBar, { warnings: b.warnings_summary, notAttending: b.not_attending, canEdit: true })
    expect(w.text()).toContain('7 grupos separados en mesas distintas')
    await w.find('[data-alert="split"] button').trigger('click')
    expect(w.emitted('review')).toHaveLength(1)
    await w.find('[data-alert="declined"] button').trigger('click')
    expect(w.emitted('remove')[0][0]).toMatchObject({ guest_id: 16, name: 'Andrés Castillo' })
  })

  it('hides the remove action for a viewer and groups several declined people', async () => {
    const people = [{ guest_id: 1, name: 'A', seated: true }, { guest_id: 2, name: 'B', seated: true }, { guest_id: 3, name: 'C', seated: false }]
    const w = mountC(SeatingAlertsBar, { warnings: { over_capacity: 2 }, notAttending: people })
    expect(w.find('[data-alert="declined"]').text()).toContain('2 personas sentadas no asisten')
    await w.find('[data-alert="declined"] button').trigger('click')
    expect(w.emitted('review')).toHaveLength(1)
    expect(w.find('[data-alert="over"]').text()).toContain('2 mesas pasan de su capacidad')
    const one = mountC(SeatingAlertsBar, { warnings: {}, notAttending: [people[0]] })
    expect(one.find('button').exists()).toBe(false)
  })
})

describe('SeatingTableSvg', () => {
  it('describes the table in its aria-label and draws a ring only around the split people', () => {
    const w = mountC(SeatingTableSvg, { table: tableOf(4) })
    const label = w.find('svg').attributes('aria-label')
    expect(label).toContain('Mesa general: 9 de 14 lugares ocupados')
    expect(label).toContain('5 libres')
    expect(label).toContain('4 con su grupo en otra mesa')
    expect(w.findAll('[data-testid="split-ring"]')).toHaveLength(4)
    expect(w.findAll('[data-chair="free"]')).toHaveLength(5)
    expect(w.text()).toContain('9/14')
  })

  it('says "llena" and counts the declined people in the label', () => {
    const label = mountC(SeatingTableSvg, { table: tableOf(3) }).find('svg').attributes('aria-label')
    expect(label).toContain('Llena')
    expect(label).toContain('1 no asiste')
  })

  it('titles each chair and lights the people asked for', () => {
    const table = tableOf(3)
    const w = mountC(SeatingTableSvg, { table, highlightIds: new Set([36]) })
    const titles = w.findAll('title').map(t => t.text())
    expect(titles).toContain('Andrés Castillo · no asiste')
    expect(titles.find(t => t.startsWith('Camila Torres'))).toContain('por confirmar')
    expect(titles.find(t => t.startsWith('Claudia Ibarra'))).toContain('su grupo también está en Familia Fernández')
    expect(w.findAll('circle[stroke-width="4"]')).toHaveLength(1)
    const free = mountC(SeatingTableSvg, { table: tableOf(1) }).findAll('title').map(t => t.text())
    expect(free).toContain('Lugar libre')
  })

  it('is a decorative thumbnail with no text when small', () => {
    const w = mountC(SeatingTableSvg, { table: tableOf(1), size: 'sm' })
    expect(w.find('svg').attributes('aria-hidden')).toBe('true')
    expect(w.find('svg').attributes('role')).toBeUndefined()
    expect(w.find('text').exists()).toBe(false)
    expect(w.find('title').exists()).toBe(false)
  })

  it('fits a table of 50 seats with dots and no initials', () => {
    const table = { id: 9, name: 'Grande', capacity: 50, occupied: 3, free: 47, members: [{ guest_id: 1, name: 'Ana Pérez', party_id: 1, rsvp: 'attending' }] }
    const w = mountC(SeatingTableSvg, { table })
    expect(w.findAll('g[data-chair]')).toHaveLength(50)
    expect(w.findAll('g text')).toHaveLength(0)
  })
})

describe('SeatingTableCard', () => {
  it('shows the name, the type chip and the warnings of the table', () => {
    const w = mountC(SeatingTableCard, { table: tableOf(4), canEdit: true })
    expect(w.text()).toContain('Mesa general')
    expect(w.text()).toContain('General')
    expect(w.text()).toContain('4 con su grupo en otra mesa')
    expect(w.attributes('data-drop-table')).toBe('4')
    expect(w.find('[data-table-btn]').classes()).toContain('pt-10')
  })

  it('shows the over-capacity and declined warnings and the "llena" chip', () => {
    const table = { ...tableOf(3), warnings: [{ type: 'not_attending', guest_ids: [16], params: {} }, { type: 'over_capacity', guest_ids: [], params: { over: 2 } }] }
    const w = mountC(SeatingTableCard, { table })
    expect(w.text()).toContain('1 no asiste')
    expect(w.text()).toContain('Pasa por 2 lugares')
    expect(w.text()).toContain('Llena')
    expect(w.find('[data-table-btn]').classes()).toContain('pt-3')
    expect(w.find('.dd-item').exists()).toBe(false)
  })

  it('marks the tables that fit or not and the one under the dragged group', () => {
    const fit = mountC(SeatingTableCard, { table: tableOf(4), state: 'fits' })
    expect(fit.text()).toContain('Caben aquí')
    expect(fit.classes().join(' ')).toContain('border-success-500')
    expect(mountC(SeatingTableCard, { table: tableOf(4), state: 'fits', over: true }).classes().join(' ')).toContain('bg-success-50')
    const no = mountC(SeatingTableCard, { table: tableOf(3), state: 'nofit' })
    expect(no.text()).toContain('No caben')
    expect(no.classes()).toContain('opacity-55')
    expect(mountC(SeatingTableCard, { table: tableOf(3), state: 'nofit', over: true }).classes().join(' ')).toContain('border-danger-500')
    expect(mountC(SeatingTableCard, { table: tableOf(3), selected: true }).classes().join(' ')).toContain('border-rose-600')
    expect(mountC(SeatingTableCard, { table: tableOf(3), dimmed: true }).classes()).toContain('opacity-55')
  })

  it('offers edit, empty and delete in the menu, and empty is off for an empty table', async () => {
    const w = mountC(SeatingTableCard, { table: tableOf(1), canEdit: true })
    const items = w.findAll('.dd-item')
    expect(items.map(i => i.text())).toEqual(['Editar', 'Vaciar mesa', 'Eliminar'])
    await items[0].trigger('click')
    await items[1].trigger('click')
    await items[2].trigger('click')
    expect(w.emitted('edit')[0][0].id).toBe(1)
    expect(w.emitted('clear')).toHaveLength(1)
    expect(w.emitted('delete')).toHaveLength(1)
    const empty = mountC(SeatingTableCard, { table: { ...tableOf(1), occupied: 0, members: [] }, canEdit: true })
    expect(empty.findAll('.dd-item')[1].attributes('disabled')).toBeDefined()
  })

  it('activates and reports focus', async () => {
    const w = mountC(SeatingTableCard, { table: tableOf(1) })
    await w.find('[data-table-btn]').trigger('click')
    await w.find('[data-table-btn]').trigger('focus')
    expect(w.emitted('activate')).toHaveLength(1)
    expect(w.emitted('focus')).toHaveLength(1)
  })
})

describe('SeatingPartyCard', () => {
  const guests = guestIndex(board())
  const tableById = byId

  it('names the people, what they need and their RSVP', () => {
    const w = mountC(SeatingPartyCard, { party: partyOf(29), canEdit: true })
    expect(w.text()).toContain('Ricardo Peña + Marta Peña')
    expect(w.text()).toContain('2 lugares juntos')
    expect(w.text()).toContain('2 pendientes')
    const confirmed = { ...partyOf(29), rsvp_summary: { attending: 1, pending: 0 } }
    expect(mountC(SeatingPartyCard, { party: confirmed }).text()).toContain('1 confirmado')
  })

  it('shortens a big group to the first names and a count', () => {
    const members = Array.from({ length: 5 }, (_, i) => ({ guest_id: i + 1, name: `Persona ${i + 1}`, rsvp: 'attending' }))
    const w = mountC(SeatingPartyCard, { party: { party_id: 1, size: 5, members, hints: [], rsvp_summary: {} } })
    expect(w.text()).toContain('Persona 1 + Persona 2 + Persona 3 + 2')
    expect(w.find('[data-party-btn] [title*="Persona 5"]').attributes('title')).toContain('Persona 5')
  })

  it('toggles on click, starts a drag on press and is disabled for a viewer or while saving', async () => {
    const w = mountC(SeatingPartyCard, { party: partyOf(29), canEdit: true, selected: true })
    const btn = w.find('[data-party-btn]')
    expect(btn.attributes('aria-pressed')).toBe('true')
    await btn.trigger('click')
    expect(w.emitted('toggle')[0][0].party_id).toBe(29)
    await btn.trigger('pointerdown')
    expect(w.emitted('press')).toHaveLength(1)
    expect(w.text()).toContain('Elige una mesa en el plano.')
    await w.find('[role="status"] button').trigger('click')
    expect(w.emitted('cancel')).toHaveLength(1)
    expect(mountC(SeatingPartyCard, { party: partyOf(29) }).find('[data-party-btn]').attributes('disabled')).toBeDefined()
    expect(mountC(SeatingPartyCard, { party: partyOf(29), canEdit: true, busy: true }).find('[data-party-btn]').attributes('disabled')).toBeDefined()
  })

  it('on a phone it has a "Sentar" button instead of selecting', async () => {
    const w = mountC(SeatingPartyCard, { party: partyOf(29), canEdit: true, mobile: true })
    expect(w.find('[data-party-btn]').element.tagName).toBe('DIV')
    await w.find('[data-party-btn]').trigger('click')
    expect(w.emitted('toggle')).toBeUndefined()
    await w.findAll('button').find(b => b.text() === 'Sentar').trigger('click')
    expect(w.emitted('seat')[0][0].party_id).toBe(29)
    expect(mountC(SeatingPartyCard, { party: partyOf(29), mobile: true }).find('button').exists()).toBe(false)
  })

  it('turns the hints into text and actions, and a viewer cannot remove', async () => {
    const w = mountC(SeatingPartyCard, { party: partyOf(23), canEdit: true, guests, tableById })
    expect(w.text()).toContain('Camila Torres ya está sentado en Amigos de Valentina. Esa mesa está llena.')
    await w.findAll('button').find(b => b.text() === 'Ver mesa').trigger('click')
    await w.findAll('button').find(b => b.text() === 'Quitar de la mesa').trigger('click')
    expect(w.emitted('view-table')[0]).toEqual([3])
    expect(w.emitted('remove-guest')[0]).toEqual([16])
    const viewer = mountC(SeatingPartyCard, { party: partyOf(23), guests, tableById })
    expect(viewer.findAll('button').find(b => b.text() === 'Quitar de la mesa')).toBeUndefined()
    const roomy = mountC(SeatingPartyCard, { party: partyOf(23), guests, tableById: id => ({ ...byId(id), free: 2 }) })
    expect(roomy.text()).not.toContain('Esa mesa está llena')
    expect(mountC(SeatingPartyCard, { party: partyOf(23) }).text()).toContain('ya está sentado en .')
  })
})

describe('SeatingPartyList', () => {
  const props = () => ({ parties: board().unseated_parties, unseated: 5, declined: board().not_attending, guests: guestIndex(board()), tableById: byId, canEdit: true })

  it('lists the groups with the count of people and the declined line', async () => {
    const w = mountC(SeatingPartyList, props())
    expect(w.find('h2').text()).toBe('Por sentar · 5 personas')
    expect(w.findAll('[data-party-card]')).toHaveLength(4)
    expect(w.text()).toContain('No asisten (2)')
    expect(w.text()).toContain('Elige un grupo y toca una mesa')
    expect(w.text()).not.toContain('Paula Castillo')
    await w.find('[aria-expanded]').trigger('click')
    expect(w.text()).toContain('Paula Castillo')
    expect(w.text()).toContain('Javier Montes')
    await w.find('[aria-expanded]').trigger('click')
    expect(w.text()).not.toContain('Javier Montes')
  })

  it('forwards the events of its cards', async () => {
    const w = mountC(SeatingPartyList, props())
    await w.find('[data-party-id="29"] [data-party-btn]').trigger('click')
    await w.find('[data-party-id="29"] [data-party-btn]').trigger('pointerdown')
    await w.find('[data-party-id="23"]').findAll('button').find(b => b.text() === 'Ver mesa').trigger('click')
    await w.find('[data-party-id="23"]').findAll('button').find(b => b.text() === 'Quitar de la mesa').trigger('click')
    expect(w.emitted('toggle')).toHaveLength(1)
    expect(w.emitted('press')).toHaveLength(1)
    expect(w.emitted('view-table')).toHaveLength(1)
    expect(w.emitted('remove-guest')).toHaveLength(1)
    const sel = mountC(SeatingPartyList, { ...props(), selectedId: 29 })
    await sel.find('[role="status"] button').trigger('click')
    expect(sel.emitted('cancel')).toHaveLength(1)
    const phone = mountC(SeatingPartyList, { ...props(), mobile: true })
    await phone.findAll('button').find(b => b.text() === 'Sentar').trigger('click')
    expect(phone.emitted('seat')).toHaveLength(1)
    expect(phone.text()).not.toContain('Elige un grupo y toca')
  })

  it('searches by group or by member once the list is long', async () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ party_id: 100 + i, label: `Familia ${i}`, size: 1, members: [{ guest_id: 100 + i, name: `Nombre ${i}`, rsvp: 'pending' }], hints: [], rsvp_summary: { pending: 1 } }))
    const w = mountC(SeatingPartyList, { ...props(), parties: many })
    await w.find('input[type="search"]').setValue('nombre 3')
    expect(w.findAll('[data-party-card]')).toHaveLength(1)
    await w.find('input[type="search"]').setValue('zzz')
    expect(w.text()).toContain('Nadie coincide')
    expect(mountC(SeatingPartyList, props()).find('input[type="search"]').exists()).toBe(false)
  })

  it('celebrates an empty list, and asks for a table when there are none', () => {
    const done = mountC(SeatingPartyList, { ...props(), parties: [], unseated: 0 })
    expect(done.text()).toContain('Todos tienen mesa')
    expect(done.text()).toContain('No queda nadie por sentar')
    expect(mountC(SeatingPartyList, { ...props(), parties: [], unseated: 0, hasTables: false }).text()).toContain('Crea una mesa')
  })
})

describe('SeatingReview', () => {
  const props = () => {
    const b = board()
    return { splitParties: b.split_parties, declinedSeated: [{ guest_id: 16, name: 'Andrés Castillo', table_id: 3 }], guests: guestIndex(b), tableById: byId, canEdit: true }
  }

  it('lists where each person of a split group sits and how to bring them together', async () => {
    const w = mountC(SeatingReview, props())
    const row = w.findAll('[data-split-party]').find(r => r.text().includes('Héctor Fernández'))
    expect(row.text()).toContain('Mesa de Honor: Héctor Fernández')
    expect(row.text()).toContain('Mesa general: Elena Marrero')
    await row.find('button').trigger('click')
    expect(w.emitted('reunite')[0][1]).toBe(1)
    await row.findAll('button').find(b => b.text() === 'Familia Fernández').trigger('click')
    expect(w.emitted('reunite')[1][1]).toBe(2)
    await row.trigger('mouseenter')
    await row.trigger('focusin')
    await row.trigger('mouseleave')
    await row.trigger('focusout')
    expect(w.emitted('highlight')).toHaveLength(4)
    await w.find('#review-declined').element.parentElement.querySelector('button').click()
    expect(w.emitted('remove')[0][0].guest_id).toBe(16)
  })

  it('is read only for a viewer and says so when there is nothing to review', () => {
    const w = mountC(SeatingReview, { ...props(), canEdit: false })
    expect(w.find('[data-split-party] button').exists()).toBe(false)
    expect(w.text()).toContain('Andrés Castillo')
    const clean = mountC(SeatingReview, { ...props(), splitParties: [], declinedSeated: [] })
    expect(clean.text()).toContain('Todos los grupos están juntos')
    expect(clean.find('#review-declined').exists()).toBe(false)
  })
})

describe('SeatingTableDetails', () => {
  it('asks for a table when none is chosen', () => {
    expect(mountC(SeatingTableDetails, { table: null }).text()).toContain('Elige una mesa')
  })

  it('lists the people with their RSVP, companion mark and where the rest of the group sits', async () => {
    const w = mountC(SeatingTableDetails, { table: tableOf(4), canEdit: true })
    expect(w.text()).toContain('9 de 14 lugares ocupados')
    expect(w.text()).toContain('quedan 5 libres')
    const elena = w.find('[data-guest="4"]')
    expect(elena.text()).toContain('Acompañante')
    expect(elena.text()).toContain('su grupo también está en Mesa de Honor, Familia Fernández')
    await elena.find('[aria-label="Mover a Elena Marrero a otra mesa"]').trigger('click')
    await elena.find('[aria-label="Quitar a Elena Marrero de la mesa"]').trigger('click')
    expect(w.emitted('move-guest')[0][0].guest_id).toBe(4)
    expect(w.emitted('remove-guest')[0][0].guest_id).toBe(4)
  })

  it('flags a declined person, an over-capacity table and a full table', () => {
    const w = mountC(SeatingTableDetails, { table: tableOf(3) })
    expect(w.text()).toContain('Llena')
    expect(w.text()).toContain('No asiste: puedes quitarle la mesa.')
    expect(w.find('button').exists()).toBe(false)
    const over = { ...tableOf(1), warnings: [{ type: 'over_capacity', guest_ids: [], params: { over: 2 } }], location: 'front', reserved_for: 'Padrinos' }
    const o = mountC(SeatingTableDetails, { table: over })
    expect(o.text()).toContain('Pasa por 2 lugares')
    expect(o.text()).toContain('Al frente')
    expect(o.text()).toContain('Reservada para: Padrinos')
  })

  it('says a table is empty', () => {
    const w = mountC(SeatingTableDetails, { table: { ...tableOf(1), members: [], occupied: 0, free: 10 } })
    expect(w.text()).toContain('Nadie sentado todavía')
  })
})

describe('SeatingTablePicker', () => {
  it('puts the suggested table first, then the ones with room, and disables the rest', async () => {
    const w = mountC(SeatingTablePicker, { tables: board().tables, need: 2, suggestedId: 4 })
    const ids = w.findAll('[data-picker-table]').map(b => b.attributes('data-picker-table'))
    expect(ids[0]).toBe('4')
    expect(ids.at(-1)).toBe('3')
    expect(w.find('[data-picker-table="3"]').text()).toContain('Llena')
    expect(w.find('[data-picker-table="4"]').text()).toContain('Sugerida')
    expect(w.find('[data-picker-table="1"]').text()).toContain('7 libres · caben')
    await w.find('[data-picker-table="4"]').trigger('click')
    expect(w.emitted('pick')[0][0].id).toBe(4)
  })

  it('says "no caben" when there is some room but not enough, and skips the table it leaves', () => {
    const w = mountC(SeatingTablePicker, { tables: board().tables, need: 6, excludeId: 4 })
    expect(w.find('[data-picker-table="4"]').exists()).toBe(false)
    expect(w.find('[data-picker-table="2"]').text()).toContain('4 libres · no caben')
    expect(w.find('[data-picker-table="2"]').attributes('disabled')).toBeDefined()
    const noSuggestion = mountC(SeatingTablePicker, { tables: board().tables, need: 1, suggestedId: 3 })
    expect(noSuggestion.findAll('[data-picker-table]')[0].attributes('data-picker-table')).not.toBe('3')
  })

  it('explains an empty list and is disabled while saving', () => {
    expect(mountC(SeatingTablePicker, { tables: [] }).text()).toContain('No hay otra mesa disponible')
    expect(mountC(SeatingTablePicker, { tables: board().tables, busy: true }).find('[data-picker-table="4"]').attributes('disabled')).toBeDefined()
  })
})

describe('SeatingPlan', () => {
  it('shows skeletons, the retry state and the first-table state', async () => {
    expect(mountC(SeatingPlan, { loading: true }).find('[aria-busy="true"]').exists()).toBe(true)
    const failed = mountC(SeatingPlan, { failed: true })
    await failed.find('button').trigger('click')
    expect(failed.emitted('retry')).toHaveLength(1)
    const empty = mountC(SeatingPlan, { tables: [], canEdit: true })
    await empty.find('button').trigger('click')
    expect(empty.emitted('create')).toHaveLength(1)
    expect(mountC(SeatingPlan, { tables: [] }).find('button').exists()).toBe(false)
  })

  it('draws the tables, the "Nueva mesa" tile and forwards what the cards say', async () => {
    const w = mountC(SeatingPlan, { tables: board().tables, canEdit: true })
    expect(w.findAll('[data-drop-table]')).toHaveLength(4)
    await w.findAll('.dd-item')[0].trigger('click')
    await w.findAll('.dd-item')[1].trigger('click')
    await w.findAll('.dd-item')[2].trigger('click')
    await w.find('[data-table-btn]').trigger('click')
    expect(w.emitted('edit')).toHaveLength(1)
    expect(w.emitted('clear')).toHaveLength(1)
    expect(w.emitted('delete')).toHaveLength(1)
    expect(w.emitted('activate')).toHaveLength(1)
    await w.findAll('li').at(-1).find('button').trigger('click')
    expect(w.emitted('create')).toHaveLength(1)
  })

  it('does nothing on arrows when it has no tables to move to', async () => {
    const w = mountC(SeatingPlan, { tables: board().tables })
    await w.find('ul').trigger('keydown', { key: 'ArrowLeft' })
    expect(w.findAll('[data-table-btn]')[0].attributes('tabindex')).toBe('0')
  })
})

describe('confirmation modals', () => {
  it('delete names who goes back to the list; clear-table and clear-all confirm and close', async () => {
    const del = mountC(SeatingDeleteTableModal, { table: tableOf(3) })
    expect(del.text()).toContain('12 invitados sentados')
    expect(del.text()).toContain('+8')
    await del.findAll('button').find(b => b.text() === 'Cancelar').trigger('click')
    await del.findAll('button').find(b => b.text() === 'Eliminar mesa').trigger('click')
    expect(del.emitted('close')).toHaveLength(1)
    expect(del.emitted('confirm')).toHaveLength(1)
    expect(mountC(SeatingDeleteTableModal, { table: { ...tableOf(1), occupied: 0, members: [] } }).text()).toContain('La mesa está vacía')
    expect(mountC(SeatingDeleteTableModal, { table: null }).find('.modal').exists()).toBe(false)

    const clear = mountC(SeatingClearTableModal, { table: tableOf(1) })
    expect(clear.text()).toContain('Vas a quitar a 3 personas de Mesa de Honor.')
    await clear.findAll('button').find(b => b.text() === 'Cancelar').trigger('click')
    await clear.findAll('button').find(b => b.text() === 'Sí, vaciar mesa').trigger('click')
    await clear.find('.modal-x').trigger('click')
    expect(clear.emitted('close')).toHaveLength(2)
    expect(clear.emitted('confirm')).toHaveLength(1)
    expect(mountC(SeatingClearTableModal, { table: null }).find('.modal').exists()).toBe(false)

    const all = mountC(SeatingClearAllModal, { open: true, count: 32 })
    expect(all.text()).toContain('32 personas')
    expect(all.text()).toContain('"Por sentar"')
    await all.findAll('button').find(b => b.text().startsWith('Sí')).trigger('click')
    expect(all.emitted('confirm')).toHaveLength(1)

    const rm = mountC(SeatingRemoveGuestModal, { guest: { name: 'Ana' }, table: tableOf(1) })
    expect(rm.text()).toContain('¿Quitar a Ana de Mesa de Honor?')
    await rm.findAll('button').find(b => b.text() === 'Quitar').trigger('click')
    expect(rm.emitted('confirm')).toHaveLength(1)
  })
})
