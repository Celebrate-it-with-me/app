import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }))
vi.mock('@/services/axios', () => ({ CWM_API: api }))
vi.mock('@/modules/events/stores/useEventsStore', () => ({ useEventsStore: () => ({ activeEvent: { id: 1 } }) }))

import { useSeatingStore } from '../stores/useSeatingStore'
import { assignResponse, boardResponse, reuniteResponse, rejection, unassignResponse, viewerResponse } from './helpers'

let store
const ricardo = () => store.parties.find(p => p.party_id === 29)
const deferred = () => {
  let resolve, reject
  const promise = new Promise((res, rej) => ((resolve = res), (reject = rej)))
  return { promise, resolve, reject }
}

beforeEach(async () => {
  setActivePinia(createPinia())
  Object.values(api).forEach(fn => fn.mockReset())
  api.get.mockResolvedValue({ data: boardResponse() })
  store = useSeatingStore()
  await store.loadBoard()
})

describe('useSeatingStore', () => {
  it('loads the board and who can edit', async () => {
    expect(store.version).toBe('a4416c6c5fcee5f2')
    expect(store.canEdit).toBe(true)
    expect(store.tables.map(t => t.name)).toEqual(['Mesa general', 'Amigos de Valentina', 'Familia Fernández', 'Mesa de Honor'])
    expect(store.summary.seated).toBe(32)
    expect(store.warningsSummary.party_split).toBe(7)
    expect(store.parties).toHaveLength(4)
    expect(store.splitParties).toHaveLength(7)
    expect(store.notAttending).toHaveLength(3)
    expect(store.guests.get(4).name).toBe('Elena Marrero')
    expect(store.splitIds.size).toBe(16)
    api.get.mockResolvedValue({ data: viewerResponse() })
    await store.loadBoard()
    expect(store.canEdit).toBe(false)
  })

  it('has safe defaults before the board arrives', () => {
    setActivePinia(createPinia())
    const empty = useSeatingStore()
    expect(empty.tables).toEqual([])
    expect(empty.summary).toBeNull()
    expect(empty.version).toBeNull()
    expect(empty.warningsSummary.party_split).toBe(0)
    expect(empty.parties).toEqual([])
    expect(empty.selectedTable).toBeNull()
  })

  it('selects a table and forgets it when it disappears', () => {
    store.selectTable(store.tables[0])
    expect(store.selectedTable.id).toBe(4)
    store.setBoard({ ...boardResponse().data, tables: [] })
    expect(store.selectedTableId).toBeNull()
    store.selectTable(null)
    expect(store.selectedTableId).toBeNull()
  })

  it('seats a party optimistically and adopts the answer with the new version', async () => {
    const wait = deferred()
    api.post.mockReturnValue(wait.promise)
    const job = store.assignParty(ricardo(), 4)
    await Promise.resolve()
    expect(store.summary.seated).toBe(34)
    expect(store.saving).toBe(true)
    wait.resolve({ data: assignResponse() })
    await job
    expect(store.version).toBe(assignResponse().data.version)
    expect(store.saving).toBe(false)
  })

  it('goes back and reloads when the server refuses (capacity)', async () => {
    api.post.mockRejectedValue(rejection('capacity_exceeded'))
    await expect(store.assignParty(ricardo(), 4)).rejects.toBeTruthy()
    expect(store.summary.seated).toBe(32)
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it('goes back even when the reload fails too', async () => {
    api.post.mockRejectedValue(rejection('capacity_exceeded'))
    api.get.mockRejectedValue(new Error('offline'))
    await expect(store.assignParty(ricardo(), 4)).rejects.toBeTruthy()
    expect(store.summary.seated).toBe(32)
  })

  it('keeps the fresh board of a version conflict without asking again', async () => {
    const conflict = rejection('version_conflict')
    conflict.response.data.data.summary.seated = 31
    api.post.mockRejectedValue(conflict)
    await expect(store.assignParty(ricardo(), 4)).rejects.toBeTruthy()
    expect(store.summary.seated).toBe(31)
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('runs mutations one after another, each with the version the last one returned', async () => {
    const first = deferred()
    api.post.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ data: unassignResponse() })
    const a = store.assignParty(ricardo(), 4)
    const b = store.unassign({ guestIds: [16] })
    await Promise.resolve()
    expect(api.post).toHaveBeenCalledTimes(1)
    first.resolve({ data: assignResponse() })
    await Promise.all([a, b])
    expect(api.post).toHaveBeenCalledTimes(2)
    expect(api.post.mock.calls[1][1].version).toBe(assignResponse().data.version)
    expect(store.pending).toBe(0)
  })

  it('a failed mutation does not stop the next one', async () => {
    api.post.mockRejectedValueOnce(rejection('forbidden_viewer')).mockResolvedValueOnce({ data: unassignResponse() })
    const a = store.unassign({ all: true }).catch(e => e)
    const b = store.unassign({ guestIds: [16] })
    expect((await a).response.status).toBe(403)
    await b
    expect(store.pending).toBe(0)
  })

  it('moves, reunites and unassigns with the current version', async () => {
    api.post.mockResolvedValue({ data: reuniteResponse() })
    const meta = await store.reunite(3, 1)
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/reunite', { party_id: 3, table_id: 1, version: 'a4416c6c5fcee5f2' })
    expect(meta.moved_guest_ids).toBeDefined()
    await store.reunite(3)
    expect(api.post.mock.calls[1][1]).not.toHaveProperty('table_id')
    await store.moveGuests([6], 4)
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/move', expect.objectContaining({ guest_ids: [6], to_table_id: 4 }))
    await store.unassign({ tableId: 3 })
    expect(api.post).toHaveBeenLastCalledWith('event/1/seating/unassign', expect.objectContaining({ table_id: 3 }))
  })

  it('a mutation whose answer has no board leaves the state alone', async () => {
    api.post.mockResolvedValue({ data: { success: true } })
    expect(await store.unassign({ all: true })).toEqual({})
    expect(store.summary.seated).toBe(32)
  })
})

describe('useSeatingStore: tables', () => {
  it('creates a table, takes the board of the answer and selects it', async () => {
    const answer = boardResponse().data
    api.post.mockResolvedValue({ data: { data: { id: 4, name: 'Mesa general' }, meta: { board: answer, can_edit: true } } })
    const table = await store.createTable({ name: 'Mesa general', capacity: 14 })
    expect(table.id).toBe(4)
    expect(store.selectedTableId).toBe(4)
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('reloads the board when an older server answers without it', async () => {
    api.post.mockResolvedValue({ data: { data: { id: 4 } } })
    await store.createTable({ name: 'x', capacity: 2 })
    expect(api.get).toHaveBeenCalledTimes(2)
    api.post.mockResolvedValue({ data: {} })
    await expect(store.createTable({})).rejects.toThrow('Failed to create table')
  })

  it('updates with the version', async () => {
    api.put.mockResolvedValue({ data: { meta: {} } })
    await store.updateTable(1, { name: 'x' })
    expect(api.put).toHaveBeenCalledWith('event/1/tables/1', expect.objectContaining({ version: 'a4416c6c5fcee5f2' }))
  })

  it('deletes a table: version only when it still has people, and tells how many went back', async () => {
    api.delete.mockResolvedValue({ data: { meta: { board: boardResponse().data, guests_unassigned: 3 } } })
    store.selectTable(store.tables.find(t => t.id === 1))
    expect(await store.deleteTable(1)).toBe(3)
    expect(api.delete).toHaveBeenLastCalledWith('event/1/tables/1', { params: { version: 'a4416c6c5fcee5f2' } })
    const empty = boardResponse().data
    empty.tables[3].occupied = 0
    store.setBoard(empty)
    api.delete.mockResolvedValue({ data: { meta: {} } })
    expect(await store.deleteTable(1)).toBe(0)
    expect(api.delete).toHaveBeenLastCalledWith('event/1/tables/1', { params: {} })
    expect(await store.deleteTable(999)).toBe(0)
  })
})
