import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { ModalStub, i18n } from './helpers'
import SeatingTableFormModal from '../components/SeatingTableFormModal.vue'
import route from '../routes/seating.route'
import {
  NO_LOCATION,
  emptyTableForm,
  errorMessageKey,
  exportErrorKey,
  formToPayload,
  namesPreview,
  rsvpTone,
  sortTables,
  tableToForm,
  validateTableForm
} from '../utils/seating'

describe('form validation and payload', () => {
  it('requires name and a positive integer capacity within the limits', () => {
    expect(validateTableForm(emptyTableForm())).toEqual({ name: 'required', capacity: 'invalid' })
    expect(validateTableForm({ ...emptyTableForm(), name: ' ', capacity: 4 }).name).toBe('required')
    expect(validateTableForm({ ...emptyTableForm(), name: 'A', capacity: 2.5 }).capacity).toBe('invalid')
    expect(validateTableForm({ ...emptyTableForm(), name: 'A', capacity: 51 }).capacity).toBe('tooBig')
    expect(validateTableForm({ ...emptyTableForm(), name: 'x'.repeat(51), capacity: 4 }).name).toBe('tooLong')
    expect(validateTableForm({ ...emptyTableForm(), name: 'A', capacity: '8' })).toEqual({})
    expect(validateTableForm({ ...emptyTableForm(), name: 'A', capacity: 4, type: 'zz', priority: 11, reserved_for: 'y'.repeat(101) })).toEqual({ type: 'invalid', priority: 'invalid', reserved_for: 'tooLong' })
    expect(errorMessageKey('capacity', 'tooBig')).toBe('capacityTooBig')
    expect(errorMessageKey('name', 'required')).toBe('name')
  })

  it('builds the API payload and round-trips a table', () => {
    expect(formToPayload({ name: ' Mesa 1 ', capacity: '8', type: 'vip', priority: 7, reserved_for: ' ', location: NO_LOCATION })).toEqual({ name: 'Mesa 1', capacity: 8, type: 'vip', priority: 7, reserved_for: null, location: null })
    expect(formToPayload({ capacity: '4' })).toMatchObject({ name: '', reserved_for: null, location: null })
    expect(tableToForm({ name: 'A', capacity: 6, type: 'family', priority: 3, reserved_for: null, location: null })).toEqual({ name: 'A', capacity: 6, type: 'family', priority: 3, reserved_for: '', location: NO_LOCATION })
    expect(tableToForm(null)).toMatchObject({ name: '', type: 'general', priority: 5 })
  })

  it('sorts tables, previews names, tones an RSVP and classes export errors', () => {
    expect(sortTables([{ name: 'b' }, { name: 'a', priority: 9 }, { name: null }]).map(x => x.name)).toEqual(['a', null, 'b'])
    expect(sortTables(undefined)).toEqual([])
    expect(namesPreview(['a', 'b', 'c', 'd'], 2)).toBe('a, b +2')
    expect(namesPreview(['a'])).toBe('a')
    expect(rsvpTone('attending')).toBe('success')
    expect(rsvpTone('not-attending')).toBe('danger')
    expect(rsvpTone('pending')).toBe('warning')
    expect(['tooMany', 'forbidden', 'missing', 'invalid', 'generic']).toEqual([429, 403, 404, 422, 500].map(status => exportErrorKey({ response: { status } })))
  })
})

describe('SeatingTableFormModal', () => {
  it('loads a table, validates live and cancels', async () => {
    const table = { id: 1, name: 'Honor', capacity: 6, type: 'vip', priority: 9, reserved_for: 'R', location: 'front' }
    const w = mount(SeatingTableFormModal, { props: { open: false, table }, global: { plugins: [i18n()], stubs: { UiModal: ModalStub } } })
    await w.setProps({ open: true })
    expect(w.findAll('input')[0].element.value).toBe('Honor')
    await w.find('form').trigger('submit')
    expect(w.emitted('save')[0][0]).toMatchObject({ name: 'Honor', capacity: 6 })
    await w.findAll('input')[0].setValue('')
    await w.find('form').trigger('submit')
    expect(w.text()).toContain('Ponle un nombre')
    await w.findAll('button').find(b => b.text() === 'Cancelar').trigger('click')
    expect(w.emitted('update:open')[0]).toEqual([false])
    await w.setProps({ open: false })
    await w.setProps({ open: true, table: null })
    expect(w.findAll('input')[0].element.value).toBe('')
    expect(w.text()).toContain('Crear mesa')
  })
})

describe('route', () => {
  it('needs the seating feature', () => {
    expect(route[0].meta.requiresFeature).toBe('seating')
    expect(typeof route[0].component).toBe('function')
  })
})
