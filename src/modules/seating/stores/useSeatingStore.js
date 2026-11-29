import { defineStore } from 'pinia'
import SeatingService from '@/modules/seating/services/SeatingService'
import { applyAssign, guestIndex, splitGuestIds } from '@/modules/seating/utils/board'
import { sortTables } from '@/modules/seating/utils/seating'
import { useEventsStore } from '@/modules/events/stores/useEventsStore'

const currentEventId = () => useEventsStore().activeEvent?.id || 0

/**
 * The seating board as the server sends it (summary, tables with their people, parties still to seat, warnings and
 * `version`). Every mutation sends the version it saw, and the server answers with the new whole board, so the
 * screen never has to reload. Actions throw on API errors; the controller turns them into toasts.
 *
 * Mutations run one after another (a queue of one): each uses the version the previous one returned.
 */
export const useSeatingStore = defineStore('seatingStore', {
  state: () => ({
    board: null,
    canEdit: false,
    selectedTableId: null,
    /** Mutations waiting or running. */
    pending: 0,
    queue: Promise.resolve()
  }),

  getters: {
    tables: state => sortTables(state.board?.tables || []),
    summary: state => state.board?.summary || null,
    warningsSummary: state => state.board?.warnings_summary || { party_split: 0, party_split_people: 0, not_attending_seated: 0, over_capacity: 0 },
    parties: state => state.board?.unseated_parties || [],
    splitParties: state => state.board?.split_parties || [],
    notAttending: state => state.board?.not_attending || [],
    version: state => state.board?.version || null,
    saving: state => state.pending > 0,
    selectedTable: state => (state.board?.tables || []).find(t => t.id === state.selectedTableId) || null,
    guests: state => guestIndex(state.board),
    splitIds: state => splitGuestIds(state.board)
  },

  actions: {
    /** Puts a board from the server in place. Keeps the selected table only if it still exists. */
    setBoard(board, meta) {
      this.board = board
      if (meta && typeof meta.can_edit === 'boolean') this.canEdit = meta.can_edit
      if (this.selectedTableId && !board.tables.some(t => t.id === this.selectedTableId)) this.selectedTableId = null
    },

    selectTable(table) {
      this.selectedTableId = table?.id ?? null
    },

    async loadBoard() {
      const response = await SeatingService.getBoard(currentEventId())
      this.setBoard(response.data.data, response.data.meta)
    },

    /** Runs `job` after the ones already waiting; a failed job does not stop the next. */
    enqueue(job) {
      this.pending += 1
      const run = this.queue.then(job, job)
      this.queue = run
        .catch(() => {})
        .finally(() => {
          this.pending -= 1
        })
      return run
    },

    /** Takes the answer of a mutation: its board and meta replace the local state. Returns `meta`. */
    adopt(response) {
      const body = response?.data || {}
      if (body.data?.tables) this.setBoard(body.data, body.meta)
      return body.meta || {}
    },

    /** A mutation that failed: keep the current board the server sent (version conflict) or put the old one back and reload. */
    async recover(error, snapshot) {
      const fresh = error?.response?.data?.data
      if (fresh?.tables) {
        this.setBoard(fresh, error.response.data.meta)
        return
      }
      if (snapshot) this.board = snapshot
      await this.loadBoard().catch(() => {})
    },

    /** Seats a party at once. Optimistic: the board changes now, and goes back if the server says no. */
    assignParty(party, tableId) {
      return this.enqueue(async () => {
        const snapshot = this.board
        this.board = applyAssign(snapshot, party, tableId)
        try {
          const response = await SeatingService.assign({
            eventId: currentEventId(),
            partyId: party.party_id,
            tableId,
            version: snapshot.version
          })
          return this.adopt(response)
        } catch (error) {
          await this.recover(error, snapshot)
          throw error
        }
      })
    },

    /** Runs a call that answers with the new board. */
    async mutate(call) {
      try {
        return this.adopt(await call())
      } catch (error) {
        await this.recover(error)
        throw error
      }
    },

    /** Moves people to another table (nobody is moved if it does not fit). */
    moveGuests(guestIds, toTableId) {
      return this.enqueue(() =>
        this.mutate(() => SeatingService.moveGuests({ eventId: currentEventId(), guestIds, toTableId, version: this.version }))
      )
    },

    /** Brings a split party together. `tableId` is optional: the server picks the best table. */
    reunite(partyId, tableId = null) {
      return this.enqueue(() =>
        this.mutate(() => SeatingService.reunite({ eventId: currentEventId(), partyId, tableId, version: this.version }))
      )
    },

    /** `{ guestIds }`, `{ tableId }` or `{ all: true }`. Returns the answer's `meta` (`removed_guest_ids`). */
    unassign(target) {
      return this.enqueue(() =>
        this.mutate(() => SeatingService.unassign({ eventId: currentEventId(), ...target, version: this.version }))
      )
    },

    /** Table changes answer with the new board in `meta.board`; an older server only says "ok", so reload. */
    async adoptTable(response) {
      const board = response?.data?.meta?.board
      if (board?.tables) this.setBoard(board, response.data.meta)
      else await this.loadBoard()
    },

    async createTable(payload) {
      const response = await SeatingService.createTable({ eventId: currentEventId(), ...payload })
      const table = response?.data?.data
      if (!table) throw new Error('Failed to create table')
      await this.adoptTable(response)
      this.selectTable(table)
      return table
    },

    async updateTable(tableId, payload) {
      const response = await SeatingService.updateTable({ eventId: currentEventId(), tableId, ...payload, version: this.version })
      await this.adoptTable(response)
    },

    /** Returns how many people went back to "to seat". */
    async deleteTable(tableId) {
      const freed = this.board?.tables.find(t => t.id === tableId)?.occupied || 0
      const response = await SeatingService.deleteTable({
        eventId: currentEventId(),
        tableId,
        version: freed > 0 ? this.version : undefined
      })
      if (this.selectedTableId === tableId) this.selectedTableId = null
      await this.adoptTable(response)
      return Number(response?.data?.meta?.guests_unassigned ?? freed) || 0
    }
  }
})
