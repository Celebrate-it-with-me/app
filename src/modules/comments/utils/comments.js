export const STATUS_TONE = { visible: 'success', pending_review: 'warning', hidden: 'danger' }
export const SORTS = ['newest', 'oldest']
export const MAX_LENGTH = 2000

/** The filter chips, in display order. `pending` is only shown when the API reports comments awaiting review. */
export const FILTERS = ['all', 'visible', 'hidden', 'pending', 'pinned', 'favorites']

/** Query params the list endpoint understands for each chip (the server filters; the panel never filters locally). */
const FILTER_PARAMS = {
  all: {},
  visible: { status: 'visible' },
  hidden: { status: 'hidden' },
  pending: { status: 'pending_review' },
  pinned: { pinned: 1 },
  favorites: { favorite: 1 }
}

export const filterParams = filter => FILTER_PARAMS[filter] ?? {}

/** Reads `meta.counts` of the list response into the shape the chips use (zeros when missing). */
export function normalizeCounts(counts) {
  const c = counts || {}
  return {
    all: c.total ?? 0,
    visible: c.visible ?? 0,
    hidden: c.hidden ?? 0,
    pending: c.pendingReview ?? 0,
    pinned: c.pinned ?? 0,
    favorites: c.favorites ?? 0
  }
}

/**
 * Pinned comments first, then the rest, each group in the order it came. The server already sends them this way (pinned
 * first, then the chosen order); this keeps the page right even over several pages and when the order is not the server's yet.
 */
export function groupByPinned(list) {
  const pinned = []
  const rest = []
  for (const comment of list) (comment.is_pinned ? pinned : rest).push(comment)
  return { pinned, rest }
}

export const statusKey = status => {
  const s = (status || '').toLowerCase()
  return s in STATUS_TONE ? s : 'unknown'
}

export const statusTone = status => STATUS_TONE[statusKey(status)] || 'neutral'

/** Validation for the new-comment form. Returns an i18n key or ''. */
export function commentError(text) {
  const value = (text || '').trim()
  if (!value) return 'app.comments.errors.empty'
  if (value.length > MAX_LENGTH) return 'app.comments.errors.tooLong'
  return ''
}
