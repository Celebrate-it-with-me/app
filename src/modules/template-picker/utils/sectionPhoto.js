/**
 * Photo fields of a section (a background photo; plan: docs/plans/section-photo-backgrounds-plan.md). The cover is the
 * field `cover_photo`; every other `image` field is a section photo with its own endpoints, keyed by field id.
 */
import { ref } from 'vue'

export const COVER_FIELD_ID = 'cover_photo'
/** Photos of section backgrounds per event (the API enforces it too: 422 `zone_limit`). */
export const ZONE_LIMIT = 4

export const isCoverField = field => field?.id === COVER_FIELD_ID
/** An `image` field of the editor that is not the cover. */
export const isSectionPhotoField = field => field?.type === 'image' && !isCoverField(field)

/** How many section photos the event has now (fields with a value). */
export const countSectionPhotos = fields => (Array.isArray(fields) ? fields.filter(f => isSectionPhotoField(f) && f.value).length : 0)

/** "I have the right to use these photos": accepted once per session, so the second photo does not ask again. */
export const rightsAccepted = ref(false)

/**
 * `{ url, thumbUrl }` of a saved photo. Today `value` is `{ url, thumbUrl, ... }`; if the API describes it with a `srcset`
 * (`[{ url, w }]`) the smallest file is the thumbnail and the largest the full picture.
 */
export function photoUrls(value) {
  if (!value) return { url: null, thumbUrl: null }
  if (value.url) return { url: value.url, thumbUrl: value.thumbUrl || value.url }
  const list = Array.isArray(value.srcset) ? [...value.srcset].filter(c => c?.url).sort((a, b) => a.w - b.w) : []
  return list.length ? { url: list.at(-1).url, thumbUrl: list[0].url } : { url: null, thumbUrl: null }
}

/**
 * Polls `fetchStatus()` (`{ status: 'processing' | 'ready' | 'failed', value?, code? }`) until the photo is ready.
 * Short polling: 1.5 s, up to 20 times (30 s). Never throws: a failing request counts as one more wait, and a status request
 * that keeps failing ends as `timeout`.
 * @returns {Promise<{ status: 'ready', value: object } | { status: 'failed', code: string | null } | { status: 'timeout' } | { status: 'cancelled' }>}
 */
export async function waitForPhoto(fetchStatus, { interval = 1500, attempts = 20, sleep = ms => new Promise(r => setTimeout(r, ms)), cancelled = () => false } = {}) {
  for (let i = 0; i < attempts; i++) {
    await sleep(interval)
    if (cancelled()) return { status: 'cancelled' }
    try {
      const answer = await fetchStatus()
      if (cancelled()) return { status: 'cancelled' }
      if (answer?.status === 'ready' && answer.value) return { status: 'ready', value: answer.value }
      if (answer?.status === 'failed') return { status: 'failed', code: answer.code ?? null }
    } catch {
      // A hiccup of the connection: keep waiting until the attempts run out.
    }
  }
  return { status: 'timeout' }
}
