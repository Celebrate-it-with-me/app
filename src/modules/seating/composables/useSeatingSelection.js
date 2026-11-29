import { computed, ref } from 'vue'
import { fits as partyFits, freeSeats, needOf } from '@/modules/seating/utils/board'

/**
 * "Which party am I seating?": one state shared by click, keyboard and drag, so there is a single path of logic
 * and three ways in. `dragging` is the party being dragged (a ref); while it is set it wins over the selected one.
 * `announce` feeds the aria-live region.
 */
export function useSeatingSelection(store, { dragging = ref(null) } = {}) {
  const selectedPartyId = ref(null)
  const announcement = ref('')

  const selectedParty = computed(() => store.parties.find(p => p.party_id === selectedPartyId.value) || null)
  const activeParty = computed(() => dragging.value || selectedParty.value)

  const announce = text => {
    announcement.value = text
  }
  const select = party => {
    selectedPartyId.value = party?.party_id ?? null
  }
  const clear = () => {
    selectedPartyId.value = null
  }
  const toggle = party => {
    if (selectedPartyId.value === party.party_id) clear()
    else select(party)
  }

  /** 'fits' | 'nofit' for a table while a party is active, else null. */
  const tableState = table => {
    const party = activeParty.value
    if (!party) return null
    return partyFits(table, party) ? 'fits' : 'nofit'
  }
  const leftAt = table => freeSeats(table)
  const need = computed(() => needOf(activeParty.value))

  return { selectedPartyId, selectedParty, activeParty, announcement, announce, select, clear, toggle, tableState, leftAt, need }
}
