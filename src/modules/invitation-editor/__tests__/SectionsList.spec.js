import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createRouter, createMemoryHistory } from 'vue-router'
import i18n, { setLocale } from '@/locales/i18n'
import SectionsList from '../components/SectionsList.vue'
import { moveRange, moveSectionTo, isFixedSection } from '../utils/editorFields'

const base = () => [
  { type: 'cover', enabled: true, order: 1, required: true, title: { es: 'Portada', en: 'Cover' } },
  { type: 'program', enabled: true, order: 2, required: false, title: { es: 'Programa', en: 'Program' } },
  { type: 'gallery', enabled: true, order: 3, required: false, title: { es: 'Galería', en: 'Gallery' } },
  { type: 'music', enabled: true, order: 4, required: false, title: { es: 'Música', en: 'Music' } },
  { type: 'closing', enabled: true, order: 5, required: false, title: { es: 'Cierre', en: 'Closing' } }
]
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' } }, { path: '/u/:module', name: 'unlock', component: { template: '<div />' } }] })

let wrapper
function mountList(props = {}) {
  wrapper = mount(SectionsList, { props: { sections: base(), ...props }, global: { plugins: [i18n, router] }, attachTo: document.body })
  // jsdom has no layout: every row is 50 px tall
  Object.values(wrapper.vm.$.setupState.rows ?? {}).forEach(el => el && (el.getBoundingClientRect = () => ({ height: 50 })))
  return wrapper
}
const handle = type => wrapper.get(`[data-section=${type}] [data-testid=drag-handle]`)
// jsdom has no PointerEvent: a MouseEvent named like one carries clientY, and pointerId is added by hand
const ptr = (el, name, y = 0, button = 0) => {
  const event = Object.assign(new MouseEvent(name, { clientY: y, button, bubbles: true }), { pointerId: 1 })
  el.element.dispatchEvent(event)
  return nextTick()
}

describe('SectionsList reordering', () => {
  beforeEach(() => setLocale('es'))
  afterEach(() => { wrapper?.unmount(); document.body.innerHTML = '' })

  it('gives the movable rows a grip named after the section and the fixed ones a padlock', () => {
    mountList()
    expect(handle('program').attributes('aria-label')).toBe('Reordenar Programa')
    expect(handle('program').classes()).toContain('hit-44')
    for (const type of ['cover', 'closing']) {
      const row = wrapper.get(`[data-section=${type}]`)
      expect(row.find('[data-testid=drag-handle]').exists()).toBe(false)
      expect(row.get('[data-testid=section-fixed]').attributes('aria-label')).toContain('no se puede mover')
    }
  })

  it('drags a row down: the dragged row follows the pointer, the ones in between slide, and the drop asks for the new position once', async () => {
    mountList()
    const grip = handle('program')
    await ptr(grip, 'pointerdown', 100)
    await ptr(grip, 'pointermove', 160) // 60px = 1 row (50px) plus a bit -> position index 2
    expect(wrapper.get('[data-section=program]').attributes('style')).toContain('translateY(60px)')
    expect(wrapper.get('[data-section=program]').attributes('data-dragging')).toBe('true')
    expect(wrapper.get('[data-section=gallery]').attributes('style')).toContain('translateY(-50px)')
    expect(wrapper.get('[data-section=music]').attributes('style')).toBeUndefined()
    expect(wrapper.emitted('reorder')).toBeUndefined() // nothing saved while dragging
    await ptr(grip, 'pointerup', 160)
    expect(wrapper.emitted('reorder')).toEqual([['program', 2]])
    expect(wrapper.get('[data-section=program]').attributes('style')).toBeUndefined()
    expect(wrapper.get('[data-testid=reorder-live]').text()).toBe('Programa: posición 3 de 5')
  })

  it('drags up and clamps at the cover (never above it) and at the pinned closing (never below it)', async () => {
    mountList()
    const grip = handle('music')
    await ptr(grip, 'pointerdown', 300)
    await ptr(grip, 'pointermove', -900)
    expect(wrapper.get('[data-section=music]').attributes('style')).toContain('translateY(-100px)') // 2 rows up = index 1, right under the cover
    await ptr(grip, 'pointerup', -900)
    expect(wrapper.emitted('reorder')).toEqual([['music', 1]])
    const g2 = handle('program')
    await ptr(g2, 'pointerdown', 0)
    await ptr(g2, 'pointermove', 900)
    expect(wrapper.get('[data-section=program]').attributes('style')).toContain('translateY(100px)') // only down to index 3
    await ptr(g2, 'pointerup', 900)
    expect(wrapper.emitted('reorder')[1]).toEqual(['program', 3])
  })

  it('does not save a drop where it started, nor a cancelled drag (Escape or pointercancel)', async () => {
    mountList()
    const grip = handle('gallery')
    await ptr(grip, 'pointerdown', 10)
    await ptr(grip, 'pointermove', 15)
    await ptr(grip, 'pointerup', 15)
    await ptr(grip, 'pointerdown', 10)
    await ptr(grip, 'pointermove', 90)
    await grip.trigger('keydown', { key: 'Escape' })
    await ptr(grip, 'pointerup', 90)
    await ptr(grip, 'pointerdown', 10)
    await ptr(grip, 'pointermove', 90)
    await ptr(grip, 'pointercancel')
    expect(wrapper.emitted('reorder')).toBeUndefined()
    expect(wrapper.get('[data-section=gallery]').attributes('style')).toBeUndefined()
  })

  it('ignores the pointer when the list is read-only or saving, and a secondary mouse button', async () => {
    mountList({ readOnly: true })
    expect(handle('program').attributes('disabled')).toBeDefined()
    wrapper.unmount()
    mountList()
    await ptr(handle('program'), 'pointerdown', 0, 2)
    await ptr(handle('program'), 'pointermove', 100)
    await ptr(handle('program'), 'pointerup', 100)
    expect(wrapper.emitted('reorder')).toBeUndefined()
    // pointer events on a move without a drag in course do nothing
    await ptr(handle('music'), 'pointermove', 100)
    expect(wrapper.get('[data-section=music]').attributes('style')).toBeUndefined()
  })

  it('moves one place with the arrow keys on the grip, keeps the focus there and announces the new position', async () => {
    // like the editor does: the parent swaps the rows as soon as it gets the event
    mountList({ onMove: () => wrapper.setProps({ sections: [base()[0], base()[2], base()[1], base()[3], base()[4]].map((s, i) => ({ ...s, order: i + 1 })) }) })
    const grip = handle('gallery')
    grip.element.focus()
    await grip.trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.emitted('move')).toEqual([['gallery', -1]])
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(handle('gallery').element)
    expect(wrapper.get('[data-testid=reorder-live]').text()).toBe('Galería: posición 2 de 5')
  })

  it('arrow keys that cannot move (against the cover or the closing) and other keys do nothing', async () => {
    mountList()
    await handle('program').trigger('keydown', { key: 'ArrowUp' }) // the cover is above
    await handle('music').trigger('keydown', { key: 'ArrowDown' }) // the closing is below
    await handle('music').trigger('keydown', { key: 'a' })
    expect(wrapper.emitted('move')).toBeUndefined()
  })

  it('keeps the arrows (hidden below 768 px) and the 2-line name with its full text as title', () => {
    mountList()
    const row = wrapper.get('[data-section=program]')
    expect(row.get('[data-testid=move-down]').element.parentElement.className).toContain('hidden md:flex')
    expect(row.get('[title=Programa]').classes()).toContain('line-clamp-2')
    wrapper.get('[data-section=program] [data-testid=move-down]').trigger('click')
    expect(wrapper.emitted('move')).toEqual([['program', 1]])
  })

  it('unlocks a locked module from its padlock button, which stays visible on phones', async () => {
    const sections = base()
    sections[2] = { ...sections[2], enabled: false, moduleState: 'locked' }
    mountList({ sections })
    const controls = wrapper.get('[data-section=gallery] [data-testid=section-controls]')
    expect(controls.classes()).toContain('flex')
    expect(controls.classes()).not.toContain('hidden')
    await wrapper.get('[data-section=gallery] [data-testid=section-locked]').trigger('click')
    await new Promise(resolve => setTimeout(resolve))
    expect(router.currentRoute.value.name).toBe('unlock')
  })

  it('draws the aria text in English', () => {
    setLocale('en')
    mountList()
    expect(handle('program').attributes('aria-label')).toBe('Reorder Program')
  })
})

describe('section move helpers', () => {
  it('computes the range a section can take and moves it straight there', () => {
    const list = base()
    expect(moveRange(list, 'program')).toEqual({ min: 1, max: 3 })
    expect(moveRange(list, 'cover')).toBeNull()
    expect(moveRange(list, 'closing')).toBeNull()
    expect(moveRange(list, 'nope')).toBeNull()
    expect(moveRange([{ type: 'cover', order: 1, enabled: true }, { type: 'x', order: 2, enabled: true }, { type: 'closing', order: 3, enabled: true }], 'x')).toEqual({ min: 1, max: 1 })
    expect(moveRange([{ type: 'cover', order: 1, enabled: true }, { type: 'closing', order: 2, enabled: true }], 'closing')).toBeNull()
    expect(moveSectionTo(list, 'program', 3).map(s => s.type)).toEqual(['cover', 'gallery', 'music', 'program', 'closing'])
    expect(moveSectionTo(list, 'music', -5).map(s => s.type)).toEqual(['cover', 'music', 'program', 'gallery', 'closing'])
    expect(moveSectionTo(list, 'program', 1)).toBe(list)
    expect(moveSectionTo(list, 'cover', 3)).toBe(list)
    expect(moveSectionTo(list, 'program', 3).map(s => s.order)).toEqual([1, 2, 3, 4, 5])
    expect(isFixedSection({ type: 'closing', enabled: false })).toBe(false)
    expect(moveRange([{ type: 'a', order: 1, enabled: true }, { type: 'closing', order: 2, enabled: false }], 'a')).toEqual({ min: 0, max: 1 })
  })
})
