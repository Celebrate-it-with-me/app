import { CWM_API } from '@/services/axios'

const base = eventId => `/event/${eventId}/invitation`

/**
 * `VITE_INVITATION_PICKER_MOCK` swaps the API for an in-memory copy of the contract (see templatePickerMock.js). Dev only:
 * `import.meta.env.DEV` is a build-time constant, so production bundles drop the dynamic import and the mock chunk.
 */
const getMock = async () => (import.meta.env.DEV && import.meta.env.VITE_INVITATION_PICKER_MOCK ? await import('./templatePickerMock') : null)

/** Organizer side of the template selector and cover photo (docs/plans/template-stage5-contract-draft.md, section 4). */
class TemplatePickerService {
  /** `Template[]` the event may see: `{ id, slug, name, description, tier, locked, current, previewImage, eventTypes, hasPresets, missingModules }` (`missingModules`: slugs of modules the template has no block for; API since feat/module-template-compat-api). */
  async templates(eventId) {
    const mock = await getMock()
    if (mock) return mock.templates(eventId)
    return (await CWM_API.get(`${base(eventId)}/templates`)).data.data
  }

  /** What changing to the template keeps and resets: `{ templateId, tier, locked, willPin, keeps, resets, restoresFromStash, changesPublishedLook }`. */
  async impact(eventId, templateId) {
    const mock = await getMock()
    if (mock) return mock.impact(eventId, templateId)
    return (await CWM_API.get(`${base(eventId)}/templates/${templateId}/impact`)).data.data
  }

  /**
   * Applies the template. Answers the editor state (like GET invitation) with `undo: { until, templateId }`.
   * `undo: true` marks the call as the "Deshacer" of the last change (the API only logs it differently).
   * `preset` (a palette key of the target template, or null to clear it) is saved in the same call; left out, the palette is not touched.
   * A published invitation answers 409 `template_locked` (D-1): there is no "confirm" way around it, only support.
   */
  async apply(eventId, templateId, { undo = false, preset } = {}) {
    const body = { template_id: templateId }
    if (undo) body.undo = true
    if (preset !== undefined) body.preset = preset
    const mock = await getMock()
    if (mock) return mock.apply(eventId, body)
    return (await CWM_API.put(`${base(eventId)}/template`, body)).data.data
  }

  /**
   * The invitation payload (same shape as the public one) with the real event data and the changes applied in memory.
   * `fields` is `{ <fieldId>: value }` (unsaved edits of the editor).
   */
  async preview(eventId, { templateId, locale, state, preset, fields } = {}) {
    const body = {}
    if (templateId != null) body.template_id = templateId
    if (fields && Object.keys(fields).length) body.fields = fields
    if (locale) body.locale = locale
    if (state) body.state = state
    if (preset) body.preset = preset
    const mock = await getMock()
    if (mock) return mock.preview(eventId, body)
    return (await CWM_API.post(`${base(eventId)}/preview`, body)).data.data
  }

  /** Uploads the cover photo (multipart): `{ url, thumbUrl, width, height, focus, bytes }`. */
  async uploadCover(eventId, file, focus) {
    const body = new FormData()
    body.append('photo', file)
    if (focus) body.append('focus', focus)
    const mock = await getMock()
    if (mock) return mock.uploadCover(eventId, file, focus)
    return (await CWM_API.post(`${base(eventId)}/cover-photo`, body, { headers: { 'Content-Type': 'multipart/form-data' } })).data.data
  }

  /** Removes the cover photo (idempotent). */
  async removeCover(eventId) {
    const mock = await getMock()
    if (mock) return mock.removeCover(eventId)
    await CWM_API.delete(`${base(eventId)}/cover-photo`)
  }

  /**
   * Uploads the photo of a section field (multipart, by field id). The API answers 202 `{ status: 'processing' }` while a job
   * makes the variants; `{ status: 'ready', value }` is accepted too (a synchronous answer). `rights` is the "I have the right to
   * use these photos" box.
   */
  async uploadFieldImage(eventId, fieldId, file, { focus, rights } = {}) {
    const body = new FormData()
    body.append('photo', file)
    if (focus) body.append('focus', focus)
    if (rights) body.append('rights_accepted', '1')
    return (await CWM_API.post(`${base(eventId)}/fields/${encodeURIComponent(fieldId)}/image`, body, { headers: { 'Content-Type': 'multipart/form-data' } })).data.data
  }

  /** State of the photo of a field: `{ status: 'processing' | 'ready' | 'failed', value?, code? }` (`value` as in GET invitation `fields[]`; `status` also `none`; `code` only when failed: `processing_failed` | `config_too_large`). */
  async fieldImageStatus(eventId, fieldId) {
    return (await CWM_API.get(`${base(eventId)}/fields/${encodeURIComponent(fieldId)}/image`)).data.data
  }

  /** Removes the photo of a field: the section goes back to the template's own background (idempotent). */
  async removeFieldImage(eventId, fieldId) {
    await CWM_API.delete(`${base(eventId)}/fields/${encodeURIComponent(fieldId)}/image`)
  }

  /** Saves the focus (`"40% 25%"`) and/or the veil (`soft|medium|strong|null`) of the photo of a field; what is not sent does not change. Answers like the status. */
  async saveFieldImage(eventId, fieldId, { focus, veil } = {}) {
    const body = {}
    if (focus !== undefined) body.focus = focus
    if (veil !== undefined) body.veil = veil
    return (await CWM_API.patch(`${base(eventId)}/fields/${encodeURIComponent(fieldId)}/image`, body)).data.data
  }

  /** Removes the photo of a section whatever the template (orphan photos of a section the current template does not use). */
  async removeSectionImage(eventId, section) {
    await CWM_API.delete(`${base(eventId)}/images/${encodeURIComponent(section)}`)
  }

  /** Saves where the cover photo is centred (`"40% 25%"`): the only thing PATCH accepts for `cover_photo`. */
  async saveFocus(eventId, focus) {
    const mock = await getMock()
    if (mock) return mock.saveFocus(eventId, focus)
    return (await CWM_API.patch(base(eventId), { fields: { cover_photo: { focus } } })).data.data
  }
}

export default new TemplatePickerService()
