/**
 * The photo a section carries (`section.image`, API contract: docs/plans/section-photo-backgrounds-plan.md, 4.3):
 *   { srcset: [{ url, w }], thumbhash, tone, focus, veil, width, height }
 * Everything is validated here before it reaches the DOM: the server already checked it, this is the second wall.
 * A photo that fails any check is simply "no photo": the section keeps the template's own background.
 */
import { thumbHashToDataURL } from 'thumbhash'

const URL_TAIL = '[^\\s"\'<>()\\\\]{1,500}$'
const URL_PROD = new RegExp(`^(\\/(?!\\/)|https:\\/\\/)${URL_TAIL}`)
/** Local development serves the API over plain http (http://dev.api.cwm.com): only there it is accepted. */
const URL_DEV = new RegExp(`^(\\/(?!\\/)|https?:\\/\\/)${URL_TAIL}`)
const urlOk = url => (import.meta.env?.DEV ? URL_DEV : URL_PROD).test(url)
const FOCUS = /^\d{1,3}% \d{1,3}%$/
const HASH = /^[A-Za-z0-9+/]{8,64}={0,2}$/
const TONES = ['light', 'dark']
const VEILS = ['soft', 'medium', 'strong']

/** The widths the API produces are 480, 960 and 1440; anything between 100 and 4096 is accepted. */
const MAX_CANDIDATES = 6

const dimension = v => (Number.isInteger(+v) && +v >= 1 && +v <= 8000 ? +v : undefined)

/** `'light' | 'dark'` from a string or a `{ tone }` object; anything else is undefined. */
export function photoTone(tone) {
  const value = typeof tone === 'object' && tone !== null ? (tone.tone ?? tone.label) : tone
  return TONES.includes(value) ? value : undefined
}

/**
 * The usable shape of `section.image`, or null.
 * @returns {{ srcset: string, srcsetAvif?: string, luminance?: number, src: string, thumbhash?: string, tone?: string, focus: string, veil?: string, width?: number, height?: number } | null}
 */
function candidatesOf(list) {
  if (!Array.isArray(list)) return []
  return list
    .slice(0, MAX_CANDIDATES)
    .filter(c => c && typeof c.url === 'string' && urlOk(c.url) && Number.isInteger(+c.w) && +c.w >= 100 && +c.w <= 4096)
    .sort((a, b) => a.w - b.w)
}

const toSrcset = list => list.map(c => `${c.url} ${+c.w}w`).join(', ')

export function cleanSectionImage(image) {
  if (!image || typeof image !== 'object') return null
  const candidates = candidatesOf(image.srcset)
  if (!candidates.length) {
    if (import.meta.env?.DEV && !import.meta.env?.VITEST && Array.isArray(image.srcset) && image.srcset.length) {
      console.warn('[invitation] section photo dropped: no usable url (only relative paths and https are accepted; http only in development)')
    }
    return null
  }
  const avif = candidatesOf(image.srcsetAvif)
  const luminance = Number(image.luminance)
  return {
    srcset: toSrcset(candidates),
    // Only when the server could encode AVIF; the WebP `srcset` stays as the fallback.
    srcsetAvif: avif.length ? toSrcset(avif) : undefined,
    luminance: image.luminance !== null && image.luminance !== undefined && image.luminance !== '' && luminance >= 0 && luminance <= 100 ? luminance : undefined,
    // The smallest candidate is the fallback for browsers that ignore `srcset`.
    src: candidates[0].url,
    thumbhash: typeof image.thumbhash === 'string' && HASH.test(image.thumbhash) ? image.thumbhash : undefined,
    tone: photoTone(image.tone),
    focus: typeof image.focus === 'string' && FOCUS.test(image.focus) ? image.focus : '50% 50%',
    veil: VEILS.includes(image.veil) ? image.veil : undefined,
    width: dimension(image.width),
    height: dimension(image.height)
  }
}

const cache = new Map()

/** `data:image/png` of a ThumbHash (about 25 bytes of base64 in the payload); memoised, null when it cannot be decoded. */
export function thumbDataUrl(hash) {
  if (!hash) return null
  if (cache.has(hash)) return cache.get(hash)
  let url
  try {
    const bytes = Uint8Array.from(atob(hash), c => c.charCodeAt(0))
    url = thumbHashToDataURL(bytes)
  } catch {
    url = null
  }
  if (cache.size > 16) cache.clear()
  cache.set(hash, url)
  return url
}

/**
 * Facts for the section wrapper (see facts.js): `data-inv-has-image` always, `data-inv-photo-tone` and
 * `data-inv-photo-veil` only while a photo is drawn.
 */
export function imageAttrs(section, failed = false) {
  const image = failed ? null : cleanSectionImage(section?.image)
  return {
    'data-inv-has-image': image ? 'true' : 'false',
    'data-inv-photo-tone': image?.tone,
    'data-inv-photo-veil': image?.veil
  }
}
