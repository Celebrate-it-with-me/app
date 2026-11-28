import { describe, it, expect } from 'vitest'
import { commentError, filterParams, normalizeCounts, statusKey, statusTone } from '../utils/comments'

describe('filter chips', () => {
  it('maps each chip to the query params the API understands', () => {
    expect(filterParams('all')).toEqual({})
    expect(filterParams('visible')).toEqual({ status: 'visible' })
    expect(filterParams('hidden')).toEqual({ status: 'hidden' })
    expect(filterParams('pending')).toEqual({ status: 'pending_review' })
    expect(filterParams('pinned')).toEqual({ pinned: 1 })
    expect(filterParams('favorites')).toEqual({ favorite: 1 })
    expect(filterParams('nope')).toEqual({})
  })

  it('reads meta.counts for the chips, with zeros when missing', () => {
    expect(normalizeCounts({ total: 9, visible: 5, hidden: 3, pendingReview: 1, pinned: 2, favorites: 4 })).toEqual({
      all: 9,
      visible: 5,
      hidden: 3,
      pending: 1,
      pinned: 2,
      favorites: 4
    })
    expect(normalizeCounts(null)).toEqual({ all: 0, visible: 0, hidden: 0, pending: 0, pinned: 0, favorites: 0 })
  })
})

describe('status and formatting', () => {
  it('maps statuses to tones', () => {
    expect(statusTone('Visible')).toBe('success')
    expect(statusTone('pending_review')).toBe('warning')
    expect(statusTone('hidden')).toBe('danger')
    expect(statusTone('x')).toBe('neutral')
    expect(statusKey(null)).toBe('unknown')
  })
})

describe('commentError', () => {
  it('validates the text', () => {
    expect(commentError('  ')).toBe('app.comments.errors.empty')
    expect(commentError('a'.repeat(2001))).toBe('app.comments.errors.tooLong')
    expect(commentError('Hola')).toBe('')
  })
})
