import { onBeforeUnmount, ref } from 'vue'

/** Pixels the pointer must travel before a press becomes a drag (so a click still clicks and a list still scrolls). */
export const DRAG_THRESHOLD = 5
const EDGE = 60
const SCROLL_SPEED = 14

/**
 * Drag a party from the "to seat" panel onto a table. Mouse and pen only: on touch the way is "tap the group, tap the
 * table" (D1). Pointer events on the window, no library. The drop calls `onDrop(party, tableId)`, the same function
 * a click on a table calls. `Escape` and `pointercancel` cancel. Near the top or bottom edge the page scrolls.
 *
 * `canDrag()` gates it (viewer, saving). `dropSelector` marks the targets (`[data-drop-table="id"]`).
 */
export function useSeatingDrag({ canDrag = () => true, onDrop, onCancel } = {}) {
  const dragging = ref(null)
  const overTableId = ref(null)
  const point = ref({ x: 0, y: 0 })
  /** True just after a drag ended, so the click the browser fires on release is ignored. */
  let justDragged = false
  let press = null
  let raf = 0

  const tableAt = (x, y) => {
    const el = document.elementFromPoint(x, y)?.closest?.('[data-drop-table]')
    return el ? Number(el.getAttribute('data-drop-table')) : null
  }

  const autoScroll = () => {
    const y = point.value.y
    const dy = y < EDGE ? -SCROLL_SPEED : y > window.innerHeight - EDGE ? SCROLL_SPEED : 0
    if (dy) {
      window.scrollBy(0, dy)
      overTableId.value = tableAt(point.value.x, point.value.y)
    }
    raf = requestAnimationFrame(autoScroll)
  }

  const detach = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancelEvent)
    window.removeEventListener('keydown', onKey)
    cancelAnimationFrame(raf)
    raf = 0
    document.body.style.userSelect = ''
  }

  const finish = () => {
    detach()
    press = null
    dragging.value = null
    overTableId.value = null
  }

  function onMove(event) {
    if (!press || event.pointerId !== press.id) return
    point.value = { x: event.clientX, y: event.clientY }
    if (!dragging.value) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_THRESHOLD) return
      dragging.value = press.party
      document.body.style.userSelect = 'none'
      raf = requestAnimationFrame(autoScroll)
    }
    overTableId.value = tableAt(event.clientX, event.clientY)
  }

  function onUp(event) {
    if (!press || event.pointerId !== press.id) return
    const party = dragging.value
    const target = overTableId.value
    const wasDragging = !!party
    finish()
    if (wasDragging) {
      justDragged = true
      setTimeout(() => {
        justDragged = false
      }, 0)
      if (target != null) onDrop?.(party, target)
      else onCancel?.(party)
    }
  }

  function onCancelEvent(event) {
    if (!press || event.pointerId !== press.id) return
    const party = dragging.value
    finish()
    if (party) onCancel?.(party)
  }

  function onKey(event) {
    if (event.key !== 'Escape' || !dragging.value) return
    const party = dragging.value
    finish()
    onCancel?.(party)
  }

  /** Bind to `@pointerdown` of a party card. */
  function start(event, party) {
    if (!canDrag() || event.pointerType === 'touch' || event.button !== 0) return
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, party }
    point.value = { x: event.clientX, y: event.clientY }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancelEvent)
    window.addEventListener('keydown', onKey)
  }

  /** Use in the card's click handler: true when the click is the tail of a drag. */
  const consumeClick = () => justDragged

  onBeforeUnmount(finish)

  return { dragging, overTableId, point, start, consumeClick }
}
