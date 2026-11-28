import { describe, it, expect, vi, beforeAll } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import i18n from '@/locales/i18n'
import CommentFilters from '../components/CommentFilters.vue'
import CommentRow from '../components/CommentRow.vue'
import CommentDetails from '../components/CommentDetails.vue'

const COUNTS = { all: 12, visible: 8, hidden: 3, pending: 0, pinned: 2, favorites: 5 }
const comment = (extra = {}) => ({
  id: 4,
  authorName: 'Ana María Pérez',
  comment: 'Felicidades!',
  status: 'visible',
  is_pinned: false,
  is_favorite: false,
  created_at: '2026-01-02T10:00:00Z',
  ...extra
})

const mountFilters = (props = {}) =>
  mount(CommentFilters, { props: { counts: COUNTS, ...props }, global: { plugins: [i18n] }, attachTo: document.body })

function setScroll(el, { scrollLeft, clientWidth, scrollWidth }) {
  for (const [k, v] of Object.entries({ scrollLeft, clientWidth, scrollWidth })) Object.defineProperty(el, k, { value: v, configurable: true })
}

beforeAll(() => {
  i18n.global.locale.value = 'es'
})

describe('CommentFilters', () => {
  it('shows each chip with the total of the whole event, and hides Pending while nothing awaits review', () => {
    const w = mountFilters()
    expect(w.findAll('[data-testid^=chip-]').map(c => c.attributes('data-testid'))).toEqual([
      'chip-all',
      'chip-visible',
      'chip-hidden',
      'chip-pinned',
      'chip-favorites'
    ])
    expect(w.get('[data-testid=count-all]').text()).toBe('12')
    expect(w.get('[data-testid=count-favorites]').text()).toBe('5')
    expect(w.get('[data-testid=chip-all]').attributes('aria-pressed')).toBe('true')
    w.unmount()
  })

  it('adds the Pending chip when there are comments to review', () => {
    const w = mountFilters({ counts: { ...COUNTS, pending: 3 } })
    expect(w.get('[data-testid=chip-pending]').text()).toContain('3')
    w.unmount()
  })

  it('keeps Pending while it is the active filter, so it can be left', () => {
    const w = mountFilters({ filter: 'pending', counts: { ...COUNTS, pending: 0 } })
    expect(w.find('[data-testid=chip-pending]').exists()).toBe(true)
    w.unmount()
  })

  it('emits the chosen filter and scrolls it into view', async () => {
    const w = mountFilters()
    const chip = w.get('[data-testid=chip-hidden]').element
    chip.scrollIntoView = vi.fn()
    await w.get('[data-testid=chip-hidden]').trigger('click')
    await nextTick()
    expect(w.emitted('update:filter')[0]).toEqual(['hidden'])
    expect(chip.scrollIntoView).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest' })
    w.unmount()
  })

  it('marks the active chip with aria-pressed', () => {
    const w = mountFilters({ filter: 'pinned' })
    expect(w.get('[data-testid=chip-pinned]').attributes('aria-pressed')).toBe('true')
    expect(w.get('[data-testid=chip-all]').attributes('aria-pressed')).toBe('false')
    w.unmount()
  })

  it('drops the mask (.is-end) only when the end of the chips is reached', async () => {
    const w = mountFilters()
    const scroller = w.get('.comment-chips')
    setScroll(scroller.element, { scrollLeft: 0, clientWidth: 300, scrollWidth: 500 })
    await scroller.trigger('scroll')
    expect(scroller.classes()).not.toContain('is-end')

    setScroll(scroller.element, { scrollLeft: 199, clientWidth: 300, scrollWidth: 500 })
    await scroller.trigger('scroll')
    expect(scroller.classes()).toContain('is-end')

    setScroll(scroller.element, { scrollLeft: 0, clientWidth: 300, scrollWidth: 500 })
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    expect(scroller.classes()).not.toContain('is-end')
    w.unmount()
  })

  it('re-measures when the chips change size', async () => {
    let notify
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb) {
          notify = cb
        }
        observe() {}
        disconnect() {}
      }
    )
    const w = mountFilters()
    setScroll(w.get('.comment-chips').element, { scrollLeft: 0, clientWidth: 100, scrollWidth: 400 })
    notify()
    await nextTick()
    expect(w.get('.comment-chips').classes()).not.toContain('is-end')
    w.unmount()
    vi.unstubAllGlobals()
  })

  it('has no mask when every chip fits', async () => {
    const w = mountFilters()
    setScroll(w.get('.comment-chips').element, { scrollLeft: 0, clientWidth: 400, scrollWidth: 400 })
    await w.get('.comment-chips').trigger('scroll')
    expect(w.get('.comment-chips').classes()).toContain('is-end')
    w.unmount()
  })

  it('toggles the order and labels the button with the current one', async () => {
    const w = mountFilters({ sort: 'newest' })
    expect(w.get('[data-testid=sort]').attributes('aria-label')).toBe('Más recientes primero')
    await w.get('[data-testid=sort]').trigger('click')
    expect(w.emitted('update:sort')[0]).toEqual(['oldest'])
    await w.setProps({ sort: 'oldest' })
    expect(w.get('[data-testid=sort]').attributes('aria-label')).toBe('Más antiguos primero')
    await w.get('[data-testid=sort]').trigger('click')
    expect(w.emitted('update:sort')[1]).toEqual(['newest'])
    w.unmount()
  })

  it('emits what is typed in the search box', async () => {
    const w = mountFilters()
    await w.get('input[type=search]').setValue('ana')
    expect(w.emitted('update:search')[0]).toEqual(['ana'])
    w.unmount()
  })
})

describe('CommentRow', () => {
  const mountRow = (props = {}) => {
    setActivePinia(createPinia())
    return mount(CommentRow, { props: { comment: comment(), ...props }, global: { plugins: [i18n] }, attachTo: document.body })
  }
  const openMenu = async w => {
    const trigger = w.get('[aria-label^="Acciones"]')
    await trigger.trigger('keydown', { key: 'Enter' })
    await nextTick()
  }
  const item = label => [...document.body.querySelectorAll('[role=menuitem]')].find(el => el.textContent.includes(label))

  it('prints the full name without truncating it, and the chips with text', () => {
    const w = mountRow({ comment: comment({ is_pinned: true, is_favorite: true }) })
    expect(w.get('[data-testid=author]').text()).toBe('Ana María Pérez')
    expect(w.get('[data-testid=author]').classes()).not.toContain('truncate')
    expect(w.get('[data-testid=chip-pinned]').text()).toBe('Fijado arriba')
    expect(w.get('[data-testid=chip-favorite]').text()).toBe('Favorito')
    w.unmount()
  })

  it('shows neither chip when the comment is not highlighted', () => {
    const w = mountRow()
    expect(w.find('[data-testid=chip-pinned]').exists()).toBe(false)
    expect(w.find('[data-testid=chip-favorite]').exists()).toBe(false)
    w.unmount()
  })

  it('lets the message run under the menu button: the text spans from the name column to the edge, the menu sits above the select button with a 44 px tap area', () => {
    const w = mountRow()
    const text = w.get('p')
    expect(text.classes()).toEqual(expect.arrayContaining(['col-span-2', 'col-start-2']))
    expect(w.get('[aria-label^="Acciones"]').classes()).toContain('hit-44')
    expect(w.get('[aria-label^="Acciones"]').element.parentElement.className).toContain('z-10')
    expect(w.get('[aria-label^="Abrir"]').classes()).toContain('absolute')
    w.unmount()
  })

  it('opens the comment on click', async () => {
    const w = mountRow({ selected: true })
    await w.get('[aria-label="Abrir comentario de Ana María Pérez"]').trigger('click')
    expect(w.emitted('select')[0]).toEqual([4])
    expect(w.get('[aria-current=true]').exists()).toBe(true)
    w.unmount()
  })

  it('offers the actions in the menu and emits them', async () => {
    const w = mountRow()
    await openMenu(w)
    item('Ocultar de la invitación').click()
    item('Fijar arriba').click()
    expect(w.emitted('update-status')[0]).toEqual([{ id: 4, status: 'hidden' }])
    expect(w.emitted('toggle-pin')).toHaveLength(1)
    w.unmount()
  })

  it('menu: show a hidden comment, mark favorite and ask to delete', async () => {
    const w = mountRow({ comment: comment({ status: 'hidden' }) })
    await openMenu(w)
    item('Mostrar en la invitación').click()
    expect(w.emitted('update-status')[0]).toEqual([{ id: 4, status: 'visible' }])
    await nextTick()
    await openMenu(w)
    item('Marcar favorito')?.click()
    await nextTick()
    await openMenu(w)
    item('Eliminar').click()
    expect(w.emitted('delete')[0][0].id).toBe(4)
    w.unmount()
  })

  it('menu: undo pin and favorite', async () => {
    const w = mountRow({ comment: comment({ is_pinned: true, is_favorite: true }) })
    await openMenu(w)
    expect(item('Quitar de fijados')).toBeTruthy()
    expect(item('Quitar de favoritos')).toBeTruthy()
    item('Quitar de favoritos').click()
    expect(w.emitted('toggle-favorite')).toHaveLength(1)
    w.unmount()
  })
})

describe('comment dates', () => {
  const old = new Date(Date.now() - 15 * 86400000).toISOString()
  const year = String(new Date(old).getUTCFullYear())
  it('the row shows the real date and time inside a <time>, not today', () => {
    setActivePinia(createPinia())
    const w = mount(CommentRow, { props: { comment: comment({ created_at: old }) }, global: { plugins: [i18n] } })
    const t = w.get('time')
    expect(t.attributes('datetime')).toBe(old)
    const today = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(new Date())
    expect(t.text()).not.toContain(today.replace('.', ''))
    expect(t.text()).toMatch(/\d/)
  })

  it('falls back to the humanized text, and prints no time at all when there is no date', () => {
    setActivePinia(createPinia())
    const human = mount(CommentRow, { props: { comment: comment({ created_at: '', created_label: 'hace 1 minuto' }) }, global: { plugins: [i18n] } })
    expect(human.get('time').text()).toBe('hace 1 minuto')
    expect(human.get('time').attributes('datetime')).toBeUndefined()
    const none = mount(CommentRow, { props: { comment: comment({ created_at: '' }) }, global: { plugins: [i18n] } })
    expect(none.find('time').exists()).toBe(false)
  })

  it('the detail shows the date with year, the humanized text or nothing', () => {
    const mk = c => mount(CommentDetails, { props: { comment: comment(c), authorLabel: 'x' }, global: { plugins: [i18n] } })
    expect(mk({ created_at: old }).get('time').text()).toContain(year)
    expect(mk({ created_at: '', created_label: 'hace 2 días' }).get('time').text()).toBe('hace 2 días')
    expect(mk({ created_at: '' }).find('time').exists()).toBe(false)
  })
})

describe('CommentDetails', () => {
  const mountDetails = (props = {}) => mount(CommentDetails, { props: { comment: comment(), authorLabel: 'Invitado', ...props }, global: { plugins: [i18n] } })

  it('lays out "Destacar" by the width of the panel (container query), not the window: one column below 380 px, two above', () => {
    const w = mountDetails()
    expect(w.classes()).toContain('@container')
    const toggles = w.get('[data-testid=highlight-toggles]')
    expect(toggles.classes()).toEqual(expect.arrayContaining(['grid-cols-1', '@min-[380px]:grid-cols-2']))
    expect(toggles.classes().join(' ')).not.toContain('min-[420px]')
  })

  it('puts "Destacar" after the message, with toggles that say what each does', () => {
    const w = mountDetails()
    expect(w.text()).toContain('Destacar')
    expect(w.get('[data-testid=toggle-pin]').text()).toContain('Fijar arriba')
    expect(w.get('[data-testid=toggle-pin]').text()).toContain('Sale primero en la invitación')
    expect(w.get('[data-testid=toggle-favorite]').text()).toContain('Marcar favorito')
    expect(w.get('[data-testid=toggle-favorite]').text()).toContain('Para encontrarlo rápido')
    expect(w.get('[data-testid=toggle-pin]').attributes('aria-pressed')).toBe('false')
    expect(w.get('[data-testid=toggle-favorite]').attributes('aria-pressed')).toBe('false')
  })

  it('reflects the pinned and favorite state with aria-pressed and the active label', () => {
    const w = mountDetails({ comment: comment({ is_pinned: true, is_favorite: true }) })
    expect(w.get('[data-testid=toggle-pin]').attributes('aria-pressed')).toBe('true')
    expect(w.get('[data-testid=toggle-pin]').text()).toContain('Fijado arriba')
    expect(w.get('[data-testid=toggle-favorite]').attributes('aria-pressed')).toBe('true')
    expect(w.get('[data-testid=toggle-favorite]').text()).toContain('Favorito')
  })

  it('emits the toggles, the visibility and the delete request', async () => {
    const w = mountDetails()
    await w.get('[data-testid=toggle-pin]').trigger('click')
    await w.get('[data-testid=toggle-favorite]').trigger('click')
    await w.get('[data-testid=delete]').trigger('click')
    const hidden = w.findAll('button').find(b => b.text() === 'Oculto')
    await hidden.trigger('click')
    expect(w.emitted('toggle-pin')).toHaveLength(1)
    expect(w.emitted('toggle-favorite')).toHaveLength(1)
    expect(w.emitted('delete')[0][0].id).toBe(4)
    expect(w.emitted('update-status')[0]).toEqual([{ id: 4, status: 'hidden' }])
  })
})

describe('groupByPinned', () => {
  it('keeps the order of each group and puts the pinned ones first', async () => {
    const { groupByPinned } = await import('../utils/comments')
    const list = [{ id: 1 }, { id: 2, is_pinned: true }, { id: 3 }, { id: 4, is_pinned: true }]
    expect(groupByPinned(list)).toEqual({ pinned: [{ id: 2, is_pinned: true }, { id: 4, is_pinned: true }], rest: [{ id: 1 }, { id: 3 }] })
    expect(groupByPinned([])).toEqual({ pinned: [], rest: [] })
  })
})
