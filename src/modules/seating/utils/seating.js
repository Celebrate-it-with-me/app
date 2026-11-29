export const TABLE_TYPES = ['vip', 'family', 'friends', 'general']
export const TABLE_LOCATIONS = ['front', 'center', 'back', 'side', 'entrance']
export const RSVP_FILTERS = ['all', 'attending', 'pending', 'not-attending']
/** UiSelect cannot hold an empty-string option, so "no location" travels as this sentinel. */
export const NO_LOCATION = 'none'

export const DEFAULT_PRIORITY = 5

/** Same limits as the API (StoreTableRequest / UpdateTableRequest). */
export const LIMITS = {
  nameMax: 50,
  reservedMax: 100,
  capacityMin: 1,
  capacityMax: 50,
  priorityMin: 1,
  priorityMax: 10
}

export function emptyTableForm() {
  return {
    name: '',
    capacity: '',
    type: 'general',
    priority: DEFAULT_PRIORITY,
    reserved_for: '',
    location: NO_LOCATION
  }
}

export function tableToForm(table) {
  return {
    name: table?.name ?? '',
    capacity: table?.capacity ?? '',
    type: table?.type || 'general',
    priority: Number(table?.priority) || DEFAULT_PRIORITY,
    reserved_for: table?.reserved_for ?? '',
    location: table?.location || NO_LOCATION
  }
}

/** Returns the API payload for a table form. */
export function formToPayload(form) {
  return {
    name: String(form.name ?? '').trim(),
    capacity: parseInt(form.capacity, 10),
    type: form.type,
    priority: Number(form.priority) || DEFAULT_PRIORITY,
    reserved_for: String(form.reserved_for ?? '').trim() || null,
    location: !form.location || form.location === NO_LOCATION ? null : form.location
  }
}

/**
 * Returns an object of error codes (empty when the form is valid), with the same rules as the API:
 * name 1-50, reserved_for up to 100, capacity an integer 1-50, priority an integer 1-10.
 */
export function validateTableForm(form) {
  const errors = {}
  const name = String(form?.name ?? '').trim()
  if (!name) errors.name = 'required'
  else if (name.length > LIMITS.nameMax) errors.name = 'tooLong'

  const raw = form?.capacity
  const capacity = Number(raw)
  if (raw === '' || raw == null || !Number.isInteger(capacity) || capacity < LIMITS.capacityMin) {
    errors.capacity = 'invalid'
  } else if (capacity > LIMITS.capacityMax) {
    errors.capacity = 'tooBig'
  }

  if (!TABLE_TYPES.includes(form?.type)) errors.type = 'invalid'

  const priority = Number(form?.priority)
  if (!Number.isInteger(priority) || priority < LIMITS.priorityMin || priority > LIMITS.priorityMax) {
    errors.priority = 'invalid'
  }

  if (String(form?.reserved_for ?? '').trim().length > LIMITS.reservedMax) errors.reserved_for = 'tooLong'
  return errors
}

/** i18n key suffix for a field error: `name` + `tooLong` -> `nameTooLong`; the common codes use the field name. */
export function errorMessageKey(field, code) {
  if (code === 'required' || code === 'invalid') return field
  return field + code.charAt(0).toUpperCase() + code.slice(1)
}

export function rsvpTone(status) {
  if (status === 'attending') return 'success'
  if (status === 'not-attending') return 'danger'
  return 'warning'
}

/** Higher priority first, then name. Does not mutate the input. */
export function sortTables(tables) {
  return [...(tables || [])].sort((a, b) => {
    const byPriority = (Number(b.priority) || 0) - (Number(a.priority) || 0)
    if (byPriority !== 0) return byPriority
    return String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' })
  })
}

/** Plain-text summary of names: "Ana, Luis y 2 más". */
export function namesPreview(names, max = 3, more = (n) => `+${n}`) {
  const list = (names || []).filter(Boolean)
  if (list.length <= max) return list.join(', ')
  return `${list.slice(0, max).join(', ')} ${more(list.length - max)}`
}

/** i18n key suffix for a failed export: 'tooMany' | 'forbidden' | 'missing' | 'invalid' | 'generic'. */
export function exportErrorKey(error) {
  const status = error?.response?.status
  if (status === 429) return 'tooMany'
  if (status === 403 || status === 401) return 'forbidden'
  if (status === 404) return 'missing'
  if (status === 422) return 'invalid'
  return 'generic'
}
