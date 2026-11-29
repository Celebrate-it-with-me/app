import { initials } from '@/ui/utils'

/**
 * Pure helpers over the seating board the API sends (`GET seating`, see docs/plans/seating-v15-contract.md).
 * Nothing here knows about Vue, i18n or the network.
 */

/** Chairs at or below this many draw their initials; above it the ring turns into small dots. */
export const INITIALS_MAX_CHAIRS = 16
/** Geometry of the table drawing (a 200 x 200 viewBox that scales to 190 px on desktop and 118 px on phones). */
export const VIEW = 200
const RING = 78
const CHAIR_MAX = 15

/** Members of a table with the people of one party next to each other, parties in order of first appearance (D4). */
export function partyOrder(members) {
  const order = []
  const byParty = new Map()
  for (const member of members || []) {
    if (!byParty.has(member.party_id)) {
      byParty.set(member.party_id, [])
      order.push(member.party_id)
    }
    byParty.get(member.party_id).push(member)
  }
  return order.flatMap(id => byParty.get(id))
}

/** What a chair looks like: free, or the RSVP of who sits there. */
export function chairState(member) {
  if (!member) return 'free'
  if (member.rsvp === 'not-attending') return 'not-attending'
  if (member.rsvp === 'pending') return 'pending'
  return 'attending'
}

/** Radius of one chair: as big as the ring allows, never more than CHAIR_MAX. */
export function chairRadius(capacity) {
  if (capacity <= 2) return CHAIR_MAX
  const chord = 2 * RING * Math.sin(Math.PI / capacity)
  return Math.max(3.5, Math.min(CHAIR_MAX, (chord / 2) * 0.85))
}

/**
 * Chairs of a round table: `capacity` circles around the centre starting at twelve o'clock, going clockwise.
 * People fill them in party order; the rest are free. A table with more people than chairs (over capacity) draws
 * only `capacity` chairs: the surplus is told by the warning, never drawn outside the ring.
 */
export function chairLayout(table) {
  const capacity = Math.max(1, Number(table?.capacity) || 1)
  const people = partyOrder(table?.members)
  const r = chairRadius(capacity)
  const centre = VIEW / 2
  const chairs = []
  for (let i = 0; i < capacity; i++) {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / capacity
    const member = people[i] ?? null
    chairs.push({
      index: i,
      x: round(centre + RING * Math.cos(angle)),
      y: round(centre + RING * Math.sin(angle)),
      r: round(r),
      member,
      state: chairState(member),
      showInitials: capacity <= INITIALS_MAX_CHAIRS && r >= 11.5,
      initials: member ? initials(member.name) : ''
    })
  }
  return { chairs, radius: round(r), discRadius: round(RING - r - 6), overflow: Math.max(0, people.length - capacity) }
}

const round = n => Math.round(n * 100) / 100

/** Lugares libres, from what the server says (never recomputed from the member list). */
export const freeSeats = table => Math.max(0, Number(table?.free) || 0)
export const isFull = table => !!table && Number(table.capacity) > 0 && freeSeats(table) === 0

/** How many seats a party still needs, from the server's `size`. */
export const needOf = party => Math.max(0, Number(party?.size) || 0)

/** Does the party fit in the table, all together? */
export const fits = (table, party) => !!table && !!party && needOf(party) > 0 && freeSeats(table) >= needOf(party)

/** Every person the screen knows by guest id: `{ name, partyId, tableId, rsvp }`. */
export function guestIndex(board) {
  const map = new Map()
  for (const table of board?.tables || []) {
    for (const m of table.members || []) map.set(m.guest_id, { name: m.name, partyId: m.party_id, tableId: table.id, rsvp: m.rsvp })
  }
  for (const party of board?.unseated_parties || []) {
    for (const m of party.members || []) if (!map.has(m.guest_id)) map.set(m.guest_id, { name: m.name, partyId: m.party_id, tableId: null, rsvp: m.rsvp })
  }
  for (const n of board?.not_attending || []) if (!map.has(n.guest_id)) map.set(n.guest_id, { name: n.name, partyId: n.party_id, tableId: n.table_id ?? null, rsvp: 'not-attending' })
  return map
}

/** Names of a party for display: all of them when they are few ("Ricardo Peña + Marta Peña"), else the first ones and a count. */
export function partyNames(party, max = 3) {
  const names = (party?.members || []).filter(m => m.rsvp !== 'not-attending').map(m => m.name)
  const shown = names.slice(0, max)
  return { shown, more: Math.max(0, names.length - shown.length), all: names }
}

/** Ids of everybody who wears the amber ring: members of a split party, wherever they sit. */
export function splitGuestIds(board) {
  const ids = new Set()
  for (const table of board?.tables || []) for (const m of table.members || []) if (m.party_split) ids.add(m.guest_id)
  return ids
}

/** Guests of a table that carry a given warning type. */
export function tableWarning(table, type) {
  return (table?.warnings || []).find(w => w.type === type) || null
}

/**
 * Applies "seat this party here" to a copy of the board so the screen answers before the server does. The server's
 * answer replaces it; if the server refuses, the caller puts the old board back. Warnings and suggestions are
 * left for the server (they are never recomputed in the browser).
 */
export function applyAssign(board, party, tableId, guestIds = null) {
  const next = JSON.parse(JSON.stringify(board))
  const table = next.tables.find(t => t.id === tableId)
  const source = next.unseated_parties.find(p => p.party_id === party.party_id)
  if (!table || !source) return next
  const seating = source.members.filter(m => (guestIds ? guestIds.includes(m.guest_id) : m.rsvp !== 'not-attending'))
  let seat = table.members.reduce((max, m) => Math.max(max, Number(m.seat) || 0), 0)
  let confirmed = 0
  let pending = 0
  let people = 0
  for (const m of seating) {
    seat += 1
    table.members.push({ ...m, seat, party_split: null, not_attending_seated: m.rsvp === 'not-attending' })
    if (m.rsvp === 'attending') confirmed += 1
    else if (m.rsvp === 'pending') pending += 1
    if (m.rsvp !== 'not-attending') people += 1
  }
  const moved = new Set(seating.map(m => m.guest_id))
  source.members = source.members.filter(m => !moved.has(m.guest_id))
  source.size = Math.max(0, source.size - people)
  if (source.size === 0) next.unseated_parties = next.unseated_parties.filter(p => p !== source)
  table.occupied += seating.length
  table.free = Math.max(0, table.capacity - table.occupied)
  const s = next.summary
  s.seated += seating.length
  s.seated_confirmed += confirmed
  s.seated_pending += pending
  s.seated_not_attending += seating.length - confirmed - pending
  s.unseated = Math.max(0, s.unseated - people)
  s.free_seats = Math.max(0, s.free_seats - seating.length)
  return next
}

/**
 * Classifies an API error of the board endpoints. `kind`: capacity | version | already | noFit | nothing | forbidden |
 * locked | validation | missing | generic. `context` is what the API sent; `board` the fresh board of a version conflict.
 */
export function boardError(error) {
  const status = error?.response?.status
  const data = error?.response?.data || {}
  const code = data.code
  const base = { context: data.context || {}, board: data.data || null, message: data.message || '' }
  if (code === 'capacity_exceeded') return { kind: 'capacity', ...base }
  if (code === 'version_conflict') return { kind: 'version', ...base }
  if (code === 'guest_already_seated') return { kind: 'already', ...base }
  if (code === 'no_table_fits') return { kind: 'noFit', ...base }
  if (code === 'nothing_to_seat') return { kind: 'nothing', ...base }
  if (code === 'module_locked') return { kind: 'locked', ...base }
  if (status === 403) return { kind: 'forbidden', ...base }
  if (status === 404) return { kind: 'missing', ...base }
  if (status === 422) return { kind: 'validation', ...base }
  return { kind: 'generic', ...base }
}
