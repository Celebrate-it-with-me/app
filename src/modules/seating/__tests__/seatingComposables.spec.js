import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { useSeatingDrag, DRAG_THRESHOLD } from '../composables/useSeatingDrag'
import { useSeatingSelection } from '../composables/useSeatingSelection'
import { useMediaQuery } from '../composables/useMediaQuery'
import { board } from './helpers'

const fire = (type, x, y, extra = {}) => {
  const event = new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true })
  Object.assign(event, { pointerId: 1, pointerType: 'mouse', ...extra })
  window.dispatchEvent(event)
}
const down = (drag, party, x = 10, y = 10, extra = {}) =>
  drag.start({ pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y, ...extra }, party)

let drag
let host
const setup = options => {
  host = mount(defineComponent({ setup() { drag = useSeatingDrag(options); return () => h('div') } }))
}
const party = { party_id: 29, label: 'Ricardo' }
let target

beforeEach(() => {
  target = null
  document.elementFromPoint = vi.fn(() => target)
})
afterEach(() => host?.unmount())

describe('useSeatingDrag', () => {
  it('a press that does not travel is a click, not a drag', () => {
    const onDrop = vi.fn()
    setup({ onDrop })
    down(drag, party)
    fire('pointermove', 10 + DRAG_THRESHOLD - 2, 10)
    fire('pointerup', 12, 10)
    expect(drag.dragging.value).toBeNull()
    expect(onDrop).not.toHaveBeenCalled()
    expect(drag.consumeClick()).toBe(false)
  })

  it('drags past the threshold, follows the pointer over a table and drops on it', async () => {
    const onDrop = vi.fn()
    setup({ onDrop })
    const el = document.createElement('div')
    el.setAttribute('data-drop-table', '4')
    document.body.append(el)
    target = el
    down(drag, party)
    fire('pointermove', 40, 50)
    expect(drag.dragging.value).toEqual(party)
    expect(drag.overTableId.value).toBe(4)
    expect(drag.point.value).toEqual({ x: 40, y: 50 })
    expect(document.body.style.userSelect).toBe('none')
    fire('pointerup', 40, 50)
    expect(onDrop).toHaveBeenCalledWith(party, 4)
    expect(drag.dragging.value).toBeNull()
    expect(drag.consumeClick()).toBe(true)
    await new Promise(r => setTimeout(r, 5))
    expect(drag.consumeClick()).toBe(false)
    expect(document.body.style.userSelect).toBe('')
    el.remove()
  })

  it('dropping away from a table cancels', () => {
    const onDrop = vi.fn()
    const onCancel = vi.fn()
    setup({ onDrop, onCancel })
    down(drag, party)
    fire('pointermove', 60, 60)
    expect(drag.overTableId.value).toBeNull()
    fire('pointerup', 60, 60)
    expect(onDrop).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalledWith(party)
  })

  it('Escape and pointercancel cancel a drag in progress', () => {
    const onCancel = vi.fn()
    setup({ onCancel })
    down(drag, party)
    fire('pointermove', 60, 60)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(drag.dragging.value).toEqual(party)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(drag.dragging.value).toBeNull()
    expect(onCancel).toHaveBeenCalledTimes(1)
    down(drag, party)
    fire('pointermove', 60, 60)
    fire('pointercancel', 60, 60)
    expect(onCancel).toHaveBeenCalledTimes(2)
    down(drag, party)
    fire('pointercancel', 1, 1)
    expect(onCancel).toHaveBeenCalledTimes(2)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })

  it('ignores touch, other buttons, other pointers and a gate that says no', () => {
    const onDrop = vi.fn()
    setup({ onDrop, canDrag: () => false })
    down(drag, party)
    fire('pointermove', 90, 90)
    expect(drag.dragging.value).toBeNull()
    host.unmount()
    setup({ onDrop })
    down(drag, party, 10, 10, { pointerType: 'touch' })
    fire('pointermove', 90, 90)
    expect(drag.dragging.value).toBeNull()
    down(drag, party, 10, 10, { button: 2 })
    fire('pointermove', 90, 90)
    expect(drag.dragging.value).toBeNull()
    down(drag, party)
    fire('pointermove', 90, 90, { pointerId: 7 })
    fire('pointerup', 90, 90, { pointerId: 7 })
    expect(drag.dragging.value).toBeNull()
    fire('pointerup', 90, 90)
    host.unmount()
    setup({})
    down(drag, party)
    fire('pointermove', 90, 90)
    fire('pointerup', 90, 90)
  })

  it('scrolls the page near the top and bottom edge while dragging', async () => {
    const frames = []
    vi.stubGlobal('requestAnimationFrame', fn => frames.push(fn) && frames.length)
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    window.scrollBy = vi.fn()
    setup({})
    down(drag, party, 100, 400)
    fire('pointermove', 100, 20)
    frames.shift()()
    expect(window.scrollBy).toHaveBeenCalledWith(0, -14)
    fire('pointermove', 100, window.innerHeight - 10)
    frames.shift()()
    expect(window.scrollBy).toHaveBeenLastCalledWith(0, 14)
    fire('pointermove', 100, 300)
    frames.shift()()
    expect(window.scrollBy).toHaveBeenCalledTimes(2)
    fire('pointerup', 100, 300)
    vi.unstubAllGlobals()
  })
})

describe('useSeatingSelection', () => {
  const store = { parties: board().unseated_parties }
  it('selects, toggles and clears a party', () => {
    const s = useSeatingSelection(store)
    expect(s.selectedParty.value).toBeNull()
    s.select(store.parties[2])
    expect(s.selectedParty.value.party_id).toBe(29)
    expect(s.need.value).toBe(2)
    s.toggle(store.parties[2])
    expect(s.selectedParty.value).toBeNull()
    s.toggle(store.parties[2])
    s.clear()
    expect(s.selectedPartyId.value).toBeNull()
    s.select(null)
    expect(s.selectedPartyId.value).toBeNull()
    s.announce('hola')
    expect(s.announcement.value).toBe('hola')
  })

  it('tells which tables fit the active party; a dragged party wins over the selected one', () => {
    const dragging = ref(null)
    const s = useSeatingSelection(store, { dragging })
    const [general, amigos] = board().tables
    expect(s.tableState(general)).toBeNull()
    s.select(store.parties[2])
    expect(s.tableState(general)).toBe('fits')
    expect(s.tableState(amigos)).toBe('nofit')
    expect(s.leftAt(general)).toBe(5)
    dragging.value = store.parties[0]
    expect(s.activeParty.value.party_id).toBe(20)
    expect(s.tableState(amigos)).toBe('nofit')
  })
})

describe('useMediaQuery', () => {
  const Probe = defineComponent({
    props: { query: { type: String, default: '(min-width: 1px)' } },
    setup(p) {
      const matches = useMediaQuery(p.query)
      return () => h('p', String(matches.value))
    }
  })

  it('follows changes of the media query and cleans up', async () => {
    let listener
    const mql = { matches: true, addEventListener: (_, fn) => (listener = fn), removeEventListener: vi.fn() }
    window.matchMedia = () => mql
    const w = mount(Probe)
    expect(w.text()).toBe('true')
    listener({ matches: false })
    await flushPromises()
    expect(w.text()).toBe('false')
    w.unmount()
    expect(mql.removeEventListener).toHaveBeenCalled()
  })

  it('is false without matchMedia', () => {
    window.matchMedia = undefined
    expect(mount(Probe).text()).toBe('false')
  })
})
