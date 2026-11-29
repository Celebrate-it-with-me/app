import { describe, it, expect, vi, beforeEach } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }))
vi.mock('@/services/axios', () => ({ CWM_API: api }))

import SeatingService, { filenameOf } from '../services/SeatingService'

beforeEach(() => Object.values(api).forEach(fn => fn.mockReset().mockResolvedValue({ data: {} })))

describe('SeatingService', () => {
  it('reads the board', async () => {
    await SeatingService.getBoard(7)
    expect(api.get).toHaveBeenCalledWith('event/7/seating')
  })

  it('assigns a party or chosen people, with the version', async () => {
    await SeatingService.assign({ eventId: 1, partyId: 29, tableId: 4, version: 'v' })
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/assign', { party_id: 29, table_id: 4, version: 'v' })
    await SeatingService.assign({ eventId: 1, guestIds: [1, 2], tableId: 4 })
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/assign', { guest_ids: [1, 2], table_id: 4, version: undefined })
  })

  it('reunites with or without a chosen table', async () => {
    await SeatingService.reunite({ eventId: 1, partyId: 3, version: 'v' })
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/reunite', { party_id: 3, version: 'v' })
    await SeatingService.reunite({ eventId: 1, partyId: 3, tableId: 1, version: 'v' })
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/reunite', { party_id: 3, table_id: 1, version: 'v' })
  })

  it('unassigns people, a table or everything', async () => {
    await SeatingService.unassign({ eventId: 1, guestIds: [16], version: 'v' })
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/unassign', { guest_ids: [16], version: 'v' })
    await SeatingService.unassign({ eventId: 1, tableId: 3, version: 'v' })
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/unassign', { table_id: 3, version: 'v' })
    await SeatingService.unassign({ eventId: 1, all: true, version: 'v' })
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/unassign', { all: true, version: 'v' })
  })

  it('moves people in a batch', async () => {
    await SeatingService.moveGuests({ eventId: 1, guestIds: [6], toTableId: 4, version: 'v' })
    expect(api.post).toHaveBeenCalledWith('event/1/seating/move', { guest_ids: [6], to_table_id: 4, version: 'v' })
  })

  it('creates, updates and deletes tables', async () => {
    await SeatingService.createTable({ eventId: 1, name: 'A', capacity: 4 })
    expect(api.post).toHaveBeenCalledWith('event/1/tables', expect.objectContaining({ name: 'A', capacity: 4 }))
    await SeatingService.updateTable({ eventId: 1, tableId: 2, name: 'B', version: 'v' })
    expect(api.put).toHaveBeenCalledWith('event/1/tables/2', expect.objectContaining({ name: 'B', version: 'v' }))
    await SeatingService.deleteTable({ eventId: 1, tableId: 2, version: 'v' })
    expect(api.delete).toHaveBeenLastCalledWith('event/1/tables/2', { params: { version: 'v' } })
    await SeatingService.deleteTable({ eventId: 1, tableId: 2 })
    expect(api.delete).toHaveBeenLastCalledWith('event/1/tables/2', { params: {} })
  })

  it('downloads the catering file with its name', async () => {
    api.get.mockResolvedValue({ data: 'blob', headers: { 'content-disposition': 'attachment; filename="mesas.xlsx"' } })
    expect(await SeatingService.downloadCatering(1, { locale: 'es', includePending: true })).toEqual({ blob: 'blob', filename: 'mesas.xlsx' })
    expect(api.get).toHaveBeenCalledWith('event/1/seating/export/catering', { params: { format: 'xlsx', locale: 'es', include_pending: 1 }, responseType: 'blob' })
    expect(filenameOf({}, 'x.pdf')).toBe('x.pdf')
  })
})
