import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@/ui'
import { useSeatingStore } from '@/modules/seating/stores/useSeatingStore'
import { useMediaQuery } from '@/modules/seating/composables/useMediaQuery'
import { useSeatingSelection } from '@/modules/seating/composables/useSeatingSelection'
import { useSeatingDrag } from '@/modules/seating/composables/useSeatingDrag'
import { boardError, fits, freeSeats, partyNames } from '@/modules/seating/utils/board'
import { formToPayload } from '@/modules/seating/utils/seating'
import { templateMissingFrom } from '@/modules/template-picker/utils/templatePicker'

/**
 * State and actions of the seating screen. The board lives in the store; this holds what only the screen knows
 * (panel, sheets, modals, selection, drag) and turns every answer into a toast and an aria-live announcement.
 */
export function useSeatingController() {
  const { t } = useI18n()
  const { toast } = useToast()
  const store = useSeatingStore()
  /** From 1024 px: the plan with a 300 px side panel. Below: tabs and bottom sheets. */
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  const loading = ref(true)
  const loadFailed = ref(false)
  /** Phones: which tab shows. */
  const tab = ref('tables')
  /** Desktop side panel: 'parties' (to seat) | 'table' (detail) | 'review' (split parties and declined). */
  const panel = ref('parties')
  const detailSheet = ref(false)
  const reviewSheet = ref(false)
  /** `{ party }` while the "Sentar a ..." sheet is open; `{ member, from }` while moving one person. */
  const seatSheet = ref(null)

  const showFormModal = ref(false)
  const editingTable = ref(null)
  const tableToDelete = ref(null)
  const tableToClear = ref(null)
  const guestToRemove = ref(null)
  const showClearAll = ref(false)
  const blocked = ref(null)
  const formSaving = ref(false)
  /** guest_ids drawn with the strong halo while a row of the review is hovered or focused. */
  const highlight = ref(new Set())

  const canEdit = computed(() => store.canEdit)
  const saving = computed(() => store.saving)
  const tables = computed(() => store.tables)
  const tableById = id => store.board?.tables.find(tb => tb.id === id)

  const drag = useSeatingDrag({
    canDrag: () => store.canEdit && isDesktop.value && !store.saving,
    onDrop: (party, tableId) => dropParty(party, tableId),
    onCancel: party => selection.announce(t('app.seating.announce.cancelled', { names: label(party) }))
  })
  const selection = useSeatingSelection(store, { dragging: drag.dragging })

  const label = party => {
    const n = partyNames(party)
    return n.shown.join(' + ') + (n.more ? ` + ${n.more}` : '')
  }

  /** Highlighted people: the row of the review under the pointer, or everybody with the amber ring while it is open. */
  const reviewing = computed(() => (isDesktop.value ? panel.value === 'review' : reviewSheet.value))
  const highlightIds = computed(() => (highlight.value.size ? highlight.value : reviewing.value ? store.splitIds : new Set()))
  const dimmedOf = table => reviewing.value && !(table.warnings || []).some(w => w.type === 'party_split' || w.type === 'not_attending')

  const toastError = (error, context = {}) => {
    const e = boardError(error)
    const table = context.table
    if (e.kind === 'capacity') {
      const left = e.context.free ?? (table ? freeSeats(table) : 0)
      toast({ title: t('app.seating.toast.capacity', { table: tableById(e.context.table_id)?.name || table?.name || '', count: left }, left), tone: 'warning' })
    } else if (e.kind === 'version') toast({ title: t('app.seating.toast.version'), tone: 'warning' })
    else if (e.kind === 'already') toast({ title: t('app.seating.toast.already'), tone: 'warning' })
    else if (e.kind === 'noFit') toast({ title: t('app.seating.toast.noFit', { count: e.context.needed ?? 0 }, e.context.needed ?? 0), tone: 'warning' })
    else if (e.kind === 'nothing') toast({ title: t('app.seating.toast.nothing'), tone: 'warning' })
    else if (e.kind === 'forbidden') toast({ title: t('app.seating.toast.forbidden'), tone: 'danger' })
    else if (e.kind === 'locked') toast({ title: t('app.seating.toast.locked'), tone: 'danger' })
    else if (e.kind === 'missing') toast({ title: t('app.seating.toast.missing'), tone: 'warning' })
    else if (e.kind === 'validation') toast({ title: t('app.seating.toast.invalid'), tone: 'danger' })
    else toast({ title: t(context.fallback || 'app.seating.toast.error'), tone: 'danger' })
    selection.announce(t('app.seating.announce.failed'))
  }

  async function load() {
    loading.value = true
    loadFailed.value = false
    try {
      await store.loadBoard()
    } catch (error) {
      loadFailed.value = true
      if (boardError(error).kind === 'locked') return
      toast({ title: t('app.seating.toast.loadError'), tone: 'danger' })
    } finally {
      loading.value = false
    }
  }
  onMounted(load)

  /** Escape drops the selected group (unless a dialog is open: Escape closes that first). */
  function onEscape(event) {
    if (event.key !== 'Escape' || !selection.selectedPartyId.value || document.querySelector('[role="dialog"]')) return
    cancelSelection()
  }
  onMounted(() => window.addEventListener('keydown', onEscape))
  onBeforeUnmount(() => window.removeEventListener('keydown', onEscape))

  /* ---- which party is being seated ---- */

  function selectParty(party) {
    if (drag.consumeClick()) return
    if (!store.canEdit) return
    selection.toggle(party)
    selection.announce(
      selection.selectedPartyId.value === party.party_id
        ? t('app.seating.announce.pick', { names: label(party), count: party.size }, party.size)
        : t('app.seating.announce.cancelled', { names: label(party) })
    )
  }
  function cancelSelection() {
    const party = selection.selectedParty.value
    selection.clear()
    if (party) selection.announce(t('app.seating.announce.cancelled', { names: label(party) }))
  }

  /** The one path to seat a party: a click on a table, a drop and a pick in the phone sheet all end here. */
  async function seatParty(party, table, { keyboard = false } = {}) {
    if (!store.canEdit || !party || !table) return false
    if (!fits(table, party)) {
      const left = freeSeats(table)
      toast({ title: t('app.seating.toast.capacity', { table: table.name, count: left }, left), tone: 'warning' })
      selection.announce(t('app.seating.toast.capacity', { table: table.name, count: left }, left))
      return false
    }
    try {
      await store.assignParty(party, table.id)
      const n = party.size
      toast({ title: t('app.seating.toast.seated', { names: label(party), table: table.name }, n), tone: 'success' })
      selection.announce(t('app.seating.announce.seated', { names: label(party), table: table.name }))
      selection.clear()
      if (keyboard) await focusNextParty()
      return true
    } catch (error) {
      toastError(error, { table })
      return false
    }
  }
  function dropParty(party, tableId) {
    const table = tableById(tableId)
    selection.clear()
    return seatParty(party, table)
  }
  async function focusNextParty() {
    await nextTick()
    document.querySelector('[data-party-btn]:not([disabled])')?.focus()
  }

  /* ---- tables ---- */

  function activateTable(table, event) {
    if (selection.activeParty.value && store.canEdit) {
      seatParty(selection.selectedParty.value, table, { keyboard: event?.detail === 0 })
      return
    }
    openTable(table)
  }
  function openTable(table) {
    store.selectTable(table)
    if (isDesktop.value) panel.value = 'table'
    else detailSheet.value = true
  }
  function viewTable(tableId) {
    const table = tableById(tableId)
    if (table) openTable(table)
  }
  function closeTable() {
    panel.value = 'parties'
    detailSheet.value = false
  }
  function openReview() {
    if (isDesktop.value) panel.value = 'review'
    else reviewSheet.value = true
  }
  function closeReview() {
    panel.value = 'parties'
    reviewSheet.value = false
    highlight.value = new Set()
  }
  function setHighlight(row) {
    highlight.value = new Set(row?.guest_ids || [])
  }

  const openCreate = () => {
    editingTable.value = null
    showFormModal.value = true
  }
  const openEdit = table => {
    editingTable.value = table
    showFormModal.value = true
  }

  async function saveTable(form) {
    formSaving.value = true
    blocked.value = null
    try {
      const payload = formToPayload(form)
      if (editingTable.value) {
        await store.updateTable(editingTable.value.id, payload)
        toast({ title: t('app.seating.toast.updated', { name: payload.name }), tone: 'success' })
      } else {
        const created = await store.createTable(payload)
        toast({ title: t('app.seating.toast.created', { name: created.name }), tone: 'success' })
      }
      showFormModal.value = false
    } catch (error) {
      blocked.value = templateMissingFrom(error)
      if (!blocked.value) toastError(error)
    } finally {
      formSaving.value = false
    }
  }

  async function confirmDelete() {
    const table = tableToDelete.value
    if (!table) return
    try {
      const freed = await store.deleteTable(table.id)
      toast({
        title: freed
          ? t('app.seating.toast.deletedWithGuests', { name: table.name, count: freed }, freed)
          : t('app.seating.toast.deleted', { name: table.name }),
        tone: 'success'
      })
      if (!store.selectedTable) closeTable()
      tableToDelete.value = null
    } catch (error) {
      toastError(error)
    }
  }

  async function confirmClearTable() {
    const table = tableToClear.value
    if (!table) return
    try {
      await store.unassign({ tableId: table.id })
      toast({ title: t('app.seating.toast.tableCleared', { table: table.name, count: table.occupied }, table.occupied), tone: 'success' })
      tableToClear.value = null
    } catch (error) {
      toastError(error)
    }
  }

  async function confirmClearAll() {
    const count = store.summary?.seated || 0
    try {
      await store.unassign({ all: true })
      toast({ title: t('app.seating.toast.cleared', { count }, count), tone: 'success' })
      showClearAll.value = false
      closeTable()
    } catch (error) {
      toastError(error)
    }
  }

  /* ---- people ---- */

  /** A seated person (a member of a table, or an entry of `not_attending`) to take off their table. */
  function askRemove(person) {
    const id = person.guest_id
    const known = store.guests.get(id)
    guestToRemove.value = { guest_id: id, name: person.name || known?.name || '', table: tableById(person.table_id ?? known?.tableId) || store.selectedTable }
  }
  function askRemoveById(guestId) {
    const known = store.guests.get(guestId)
    if (known) askRemove({ guest_id: guestId, name: known.name, table_id: known.tableId })
  }
  async function confirmRemoveGuest() {
    const guest = guestToRemove.value
    if (!guest) return
    try {
      await store.unassign({ guestIds: [guest.guest_id] })
      toast({ title: t('app.seating.toast.removed', { guest: guest.name, table: guest.table?.name || '' }), tone: 'success' })
      selection.announce(t('app.seating.toast.removed', { guest: guest.name, table: guest.table?.name || '' }))
      guestToRemove.value = null
    } catch (error) {
      toastError(error)
    }
  }

  const openMove = member => {
    seatSheet.value = { member, from: store.selectedTable }
  }
  const openSeatSheet = party => {
    seatSheet.value = { party }
  }
  const closeSeatSheet = () => {
    seatSheet.value = null
  }
  /** A pick in the sheet: seat the party, or move the person. */
  async function pickInSheet(table) {
    const sheet = seatSheet.value
    if (!sheet) return
    if (sheet.party) {
      if (await seatParty(sheet.party, table)) seatSheet.value = null
      return
    }
    try {
      await store.moveGuests([sheet.member.guest_id], table.id)
      toast({ title: t('app.seating.toast.moved', { guest: sheet.member.name, table: table.name }), tone: 'success' })
      seatSheet.value = null
    } catch (error) {
      toastError(error, { table })
    }
  }

  async function reuniteParty(row, tableId) {
    try {
      const meta = await store.reunite(row.party_id, tableId)
      const table = tableById(meta.table_id ?? tableId)
      toast({ title: t('app.seating.toast.reunited', { name: row.label, table: table?.name || '' }), tone: 'success' })
      selection.announce(t('app.seating.toast.reunited', { name: row.label, table: table?.name || '' }))
    } catch (error) {
      toastError(error)
    }
  }

  const goSeat = () => {
    detailSheet.value = false
    tab.value = 'toSeat'
  }

  return {
    store,
    isDesktop,
    loading,
    loadFailed,
    saving,
    canEdit,
    tab,
    panel,
    detailSheet,
    reviewSheet,
    seatSheet,
    showFormModal,
    editingTable,
    tableToDelete,
    tableToClear,
    guestToRemove,
    showClearAll,
    blocked,
    formSaving,
    tables,
    selection,
    drag,
    highlightIds,
    dimmedOf,
    load,
    label,
    selectParty,
    cancelSelection,
    seatParty,
    activateTable,
    openTable,
    viewTable,
    closeTable,
    openReview,
    closeReview,
    setHighlight,
    openCreate,
    openEdit,
    saveTable,
    confirmDelete,
    confirmClearTable,
    confirmClearAll,
    askRemove,
    askRemoveById,
    confirmRemoveGuest,
    openMove,
    openSeatSheet,
    closeSeatSheet,
    pickInSheet,
    reuniteParty,
    goSeat,
    tableById
  }
}
