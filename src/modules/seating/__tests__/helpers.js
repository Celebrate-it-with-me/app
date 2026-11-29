import { createI18n } from 'vue-i18n'
import es from '@/locales/es'
import en from '@/locales/en'
import getSeating from './fixtures/get-seating.json'
import viewer from './fixtures/get-seating-viewer.json'
import assignOk from './fixtures/post-assign-party-ok.json'
import reuniteOk from './fixtures/post-reunite-ok.json'
import unassignOk from './fixtures/post-unassign-ok.json'
import errors from './fixtures/errors.json'

/** Deep copies, so a test can change a board without touching the fixture. */
const clone = x => JSON.parse(JSON.stringify(x))
export const boardResponse = () => clone(getSeating)
export const viewerResponse = () => clone(viewer)
export const assignResponse = () => clone(assignOk.response)
export const reuniteResponse = () => clone(reuniteOk.response)
export const unassignResponse = () => clone(unassignOk.response)
export const errorCase = name => clone(errors[name])
export const board = () => boardResponse().data
export const i18n = (locale = 'es') => createI18n({ legacy: false, locale, fallbackLocale: 'es', messages: { es, en } })

/** An axios-like rejection from a fixture of errors.json. */
export const rejection = name => {
  const c = errorCase(name)
  return Object.assign(new Error(name), { response: { status: c.status ?? 409, data: c.response } })
}
export const apiError = (status, data = {}) => Object.assign(new Error('x'), { response: { status, data } })

/** window.matchMedia answering for a viewport width. */
export const viewport = width => {
  window.matchMedia = query => {
    const min = Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0)
    return { matches: width >= min, addEventListener() {}, removeEventListener() {} }
  }
}

/** Tab-friendly stubs for the modal kit components (Reka dialogs need a DOM they do not get in jsdom). */
export const ModalStub = {
  props: ['open', 'title', 'description'],
  emits: ['update:open'],
  template: '<div v-if="open" class="modal"><h2>{{ title }}</h2><p>{{ description }}</p><button class="modal-x" @click="$emit(\'update:open\', false)">x</button><slot /><slot name="footer" /></div>'
}
export const SheetStub = {
  props: ['open', 'title', 'subtitle'],
  emits: ['update:open'],
  template: '<div v-if="open" class="sheet" data-testid="bottom-sheet"><h2>{{ title }}</h2><p class="sheet-sub">{{ subtitle }}</p><button class="sheet-x" @click="$emit(\'update:open\', false)">x</button><slot /></div>'
}
