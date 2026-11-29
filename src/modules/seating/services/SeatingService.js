import { CWM_API } from '@/services/axios'

/** The name the server gave the file (Content-Disposition), or a fallback. */
export function filenameOf(response, fallback) {
  const match = /filename="?([^";]+)"?/i.exec(response?.headers?.['content-disposition'] ?? '')
  return match ? match[1] : fallback
}

class SeatingService {
  async createTable({
    eventId,
    name,
    capacity,
    assignedGuests,
    type,
    priority,
    reserved_for,
    location
  }) {
    return CWM_API.post(`event/${eventId}/tables`, {
      name,
      capacity,
      assignedGuests,
      type,
      priority,
      reserved_for,
      location
    })
  }

  /** `version` is required by the API when the table still has people (they go back to "to seat"). */
  async deleteTable({ eventId, tableId, version }) {
    return CWM_API.delete(`event/${eventId}/tables/${tableId}`, { params: version ? { version } : {} })
  }

  /** The whole board: summary, tables with their people, unseated parties, warnings and `version` (`meta.can_edit`). */
  async getBoard(eventId) {
    return CWM_API.get(`event/${eventId}/seating`)
  }

  /** Seats a whole party (`partyId`) or chosen people (`guestIds`) at one table, all or nothing. Answer: the new board. */
  async assign({ eventId, partyId, guestIds, tableId, version }) {
    return CWM_API.post(`event/${eventId}/seating/assign`, {
      ...(partyId != null ? { party_id: partyId } : { guest_ids: guestIds }),
      table_id: tableId,
      version
    })
  }

  /** Moves a split party to one table (`tableId`, or the server picks one). `version` is required. */
  async reunite({ eventId, partyId, tableId, version }) {
    return CWM_API.post(`event/${eventId}/seating/reunite`, {
      party_id: partyId,
      ...(tableId != null ? { table_id: tableId } : {}),
      version
    })
  }

  /** Takes people off their table: `{ guestIds }`, `{ tableId }` (empty one table) or `{ all: true }`. */
  async unassign({ eventId, guestIds, tableId, all, version }) {
    const body = all ? { all: true } : tableId != null ? { table_id: tableId } : { guest_ids: guestIds }
    return CWM_API.post(`event/${eventId}/seating/unassign`, { ...body, version })
  }

  /** Moves seated people to another table, all or nothing. Answer: the new board. */
  async moveGuests({ eventId, guestIds, toTableId, version }) {
    return CWM_API.post(`event/${eventId}/seating/move`, { guest_ids: guestIds, to_table_id: toTableId, version })
  }

  /**
   * Catering and venue file: `{ blob, filename }`. `format` is 'xlsx' or 'pdf'; `locale` 'es' or 'en'.
   * Declined guests never go in; `includePending` adds the ones who have not answered yet.
   */
  async downloadCatering(eventId, { format = 'xlsx', locale, includePending = false } = {}) {
    const response = await CWM_API.get(`event/${eventId}/seating/export/catering`, {
      params: { format, locale, include_pending: includePending ? 1 : 0 },
      responseType: 'blob'
    })
    return { blob: response.data, filename: filenameOf(response, `catering.${format}`) }
  }

  async updateTable({ eventId, tableId, name, capacity, type, priority, reserved_for, location, version }) {
    return CWM_API.put(`event/${eventId}/tables/${tableId}`, {
      name,
      capacity,
      type,
      priority,
      reserved_for,
      location,
      version
    })
  }
}

export default new SeatingService()
