import { describe, it, expect } from 'vitest'
import {
  INITIALS_MAX_CHAIRS,
  applyAssign,
  boardError,
  chairLayout,
  chairRadius,
  chairState,
  fits,
  freeSeats,
  guestIndex,
  isFull,
  needOf,
  partyNames,
  partyOrder,
  splitGuestIds,
  tableWarning
} from '../utils/board'
import { board } from './helpers'

const m = (id, party, rsvp = 'attending', extra = {}) => ({ guest_id: id, name: `P ${id}`, party_id: party, rsvp, ...extra })

describe('partyOrder', () => {
  it('keeps the people of a party together, parties in order of first appearance', () => {
    const order = partyOrder([m(1, 10), m(2, 20), m(3, 10), m(4, 30), m(5, 20)])
    expect(order.map(x => x.guest_id)).toEqual([1, 3, 2, 5, 4])
    expect(partyOrder(undefined)).toEqual([])
  })
})

describe('chairs', () => {
  it('maps an RSVP to a chair state', () => {
    expect(chairState(null)).toBe('free')
    expect(chairState(m(1, 1, 'not-attending'))).toBe('not-attending')
    expect(chairState(m(1, 1, 'pending'))).toBe('pending')
    expect(chairState(m(1, 1))).toBe('attending')
  })

  it('shrinks the chairs as the table grows, never below a dot and never above the cap', () => {
    expect(chairRadius(1)).toBe(15)
    expect(chairRadius(2)).toBe(15)
    expect(chairRadius(8)).toBe(15)
    expect(chairRadius(16)).toBeGreaterThan(11.5)
    expect(chairRadius(24)).toBeLessThan(10)
    expect(chairRadius(50)).toBeGreaterThanOrEqual(3.5)
    expect(chairRadius(50)).toBeLessThan(5)
  })

  it('lays the chairs on a ring starting at twelve o clock and fills them in party order', () => {
    const layout = chairLayout({ capacity: 4, members: [m(1, 1), m(2, 2), m(3, 1)] })
    expect(layout.chairs).toHaveLength(4)
    expect(layout.chairs[0]).toMatchObject({ x: 100, y: 22, state: 'attending' })
    expect(layout.chairs.map(c => c.member?.guest_id ?? null)).toEqual([1, 3, 2, null])
    expect(layout.chairs[3].state).toBe('free')
    expect(layout.chairs[0].initials).toBe('P1')
    expect(layout.overflow).toBe(0)
  })

  it('draws initials up to the limit and dots above it', () => {
    const big = chairLayout({ capacity: INITIALS_MAX_CHAIRS + 1, members: [m(1, 1)] })
    expect(big.chairs.every(c => !c.showInitials)).toBe(true)
    expect(chairLayout({ capacity: 10, members: [m(1, 1)] }).chairs[0].showInitials).toBe(true)
    expect(chairLayout({ capacity: 50, members: [] }).chairs).toHaveLength(50)
  })

  it('never draws outside the ring when over capacity; it reports the surplus', () => {
    const layout = chairLayout({ capacity: 2, members: [m(1, 1), m(2, 2), m(3, 3)] })
    expect(layout.chairs).toHaveLength(2)
    expect(layout.overflow).toBe(1)
  })

  it('copes with a table with nothing in it', () => {
    expect(chairLayout(null).chairs).toHaveLength(1)
    expect(chairLayout({ capacity: 'x' }).chairs).toHaveLength(1)
  })
})

describe('fit helpers', () => {
  it('reads free seats from the server and decides if a party fits', () => {
    const table = { capacity: 12, free: 2 }
    expect(freeSeats(table)).toBe(2)
    expect(freeSeats(null)).toBe(0)
    expect(isFull({ capacity: 4, free: 0 })).toBe(true)
    expect(isFull({ capacity: 0, free: 0 })).toBe(false)
    expect(isFull(null)).toBe(false)
    expect(needOf({ size: 2 })).toBe(2)
    expect(needOf(null)).toBe(0)
    expect(fits(table, { size: 2 })).toBe(true)
    expect(fits(table, { size: 3 })).toBe(false)
    expect(fits(table, { size: 0 })).toBe(false)
    expect(fits(null, { size: 1 })).toBe(false)
    expect(fits(table, null)).toBe(false)
  })
})

describe('board lookups', () => {
  it('indexes everybody the screen knows', () => {
    const index = guestIndex(board())
    expect(index.get(4)).toMatchObject({ name: 'Elena Marrero', tableId: 4 })
    expect(index.get(20)).toMatchObject({ name: 'Fernando Vidal', tableId: null })
    expect(index.get(17)).toMatchObject({ name: 'Paula Castillo', rsvp: 'not-attending' })
    expect(index.get(16).tableId).toBe(3)
    expect(guestIndex(null).size).toBe(0)
  })

  it('names a party: all of them when few, the first ones and a count when many', () => {
    const party = { members: [m(1, 1), m(2, 1), m(3, 1), m(4, 1), m(5, 1, 'not-attending')] }
    expect(partyNames(party)).toMatchObject({ shown: ['P 1', 'P 2', 'P 3'], more: 1 })
    expect(partyNames(party).all).toHaveLength(4)
    expect(partyNames(null).shown).toEqual([])
  })

  it('collects the guests wearing the amber ring and the warnings of a table', () => {
    const b = board()
    expect(splitGuestIds(b).size).toBe(16)
    expect(splitGuestIds(null).size).toBe(0)
    expect(tableWarning(b.tables[0], 'party_split').guest_ids).toEqual([4, 18, 27, 32])
    expect(tableWarning(b.tables[0], 'over_capacity')).toBeNull()
    expect(tableWarning(null, 'x')).toBeNull()
  })
})

describe('applyAssign (the optimistic answer)', () => {
  const ricardo = b => b.unseated_parties.find(p => p.party_id === 29)

  it('seats the party at the table and moves every counter', () => {
    const before = board()
    const next = applyAssign(before, ricardo(before), 4)
    const table = next.tables.find(t => t.id === 4)
    expect(table.occupied).toBe(11)
    expect(table.free).toBe(3)
    expect(table.members.slice(-2).map(x => x.guest_id)).toEqual([29, 30])
    expect(table.members.at(-1).seat).toBe(11)
    expect(next.unseated_parties.find(p => p.party_id === 29)).toBeUndefined()
    expect(next.summary).toMatchObject({ seated: 34, seated_pending: 4, unseated: 3, free_seats: 14, seated_confirmed: 29 })
    expect(before.summary.seated).toBe(32)
  })

  it('counts confirmed people and declined people apart, and leaves a party with people still to seat', () => {
    const before = board()
    const party = ricardo(before)
    party.size = 3
    party.members[0].rsvp = 'attending'
    party.members.push({ guest_id: 99, name: 'Zoe', party_id: 29, rsvp: 'not-attending', seat: null })
    const next = applyAssign(before, party, 4, [29, 99])
    expect(next.summary).toMatchObject({ seated_confirmed: 30, seated_not_attending: 2, unseated: 4 })
    expect(next.unseated_parties.find(p => p.party_id === 29).members.map(x => x.guest_id)).toEqual([30])
    expect(next.tables.find(t => t.id === 4).members.at(-1).not_attending_seated).toBe(true)
  })

  it('does nothing when the table or the party is unknown', () => {
    const before = board()
    expect(applyAssign(before, ricardo(before), 999).summary.seated).toBe(32)
    expect(applyAssign(before, { party_id: 12345 }, 4).summary.seated).toBe(32)
  })
})

describe('boardError', () => {
  const err = (status, data) => ({ response: { status, data } })
  it('classifies every code of the contract', () => {
    expect(boardError(err(409, { code: 'capacity_exceeded', context: { free: 1 } }))).toMatchObject({ kind: 'capacity', context: { free: 1 } })
    expect(boardError(err(409, { code: 'version_conflict', data: { version: 'x' } })).board).toEqual({ version: 'x' })
    expect(boardError(err(409, { code: 'guest_already_seated' })).kind).toBe('already')
    expect(boardError(err(409, { code: 'no_table_fits' })).kind).toBe('noFit')
    expect(boardError(err(422, { code: 'nothing_to_seat' })).kind).toBe('nothing')
    expect(boardError(err(403, { code: 'module_locked' })).kind).toBe('locked')
    expect(boardError(err(403, { code: 'forbidden' })).kind).toBe('forbidden')
    expect(boardError(err(404, {})).kind).toBe('missing')
    expect(boardError(err(422, { code: 'version_required' })).kind).toBe('validation')
    expect(boardError(err(500, {})).kind).toBe('generic')
    expect(boardError(null).kind).toBe('generic')
  })
})
