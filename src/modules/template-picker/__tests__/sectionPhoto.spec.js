import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import i18n from '@/locales/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn(), patch: vi.fn() }))
vi.mock('@/services/axios', () => ({ CWM_API: http }))
vi.mock('../utils/templatePicker', async importOriginal => ({ ...(await importOriginal()), readImageSize: vi.fn(async () => ({ width: 1600, height: 900 })) }))

import TemplatePickerService from '../services/TemplatePickerService'
import CoverPhotoField from '../components/CoverPhotoField.vue'
import { COVER_FIELD_ID, ZONE_LIMIT, countSectionPhotos, isCoverField, isSectionPhotoField, photoUrls, rightsAccepted, waitForPhoto } from '../utils/sectionPhoto'

const apiError = (status, data) => Object.assign(new Error('x'), { response: { status, data } })
const VALUE = { url: 'https://x.test/f.webp', thumbUrl: 'https://x.test/t.webp', focus: '50% 50%', width: 1440, height: 720 }
const field = (value = null, extra = {}) => ({ id: 'closing_image', type: 'image', label: { es: 'Foto del cierre', en: 'Closing photo' }, aspect: '21:9', minWidth: 960, value, ...extra })
const text = () => document.body.textContent.replace(/\s+/g, ' ')
const button = label => [...document.body.querySelectorAll('button')].find(b => b.textContent.replace(/\s+/g, ' ').trim().includes(label))

describe('section photo helpers', () => {
  it('tells the cover from a section photo', () => {
    expect(COVER_FIELD_ID).toBe('cover_photo')
    expect(isCoverField({ id: 'cover_photo' })).toBe(true)
    expect(isCoverField(null)).toBe(false)
    expect(isSectionPhotoField({ id: 'closing_image', type: 'image' })).toBe(true)
    expect(isSectionPhotoField({ id: 'cover_photo', type: 'image' })).toBe(false)
    expect(isSectionPhotoField({ id: 'x', type: 'text' })).toBe(false)
  })

  it('counts the section photos that have a value', () => {
    const fields = [{ id: 'cover_photo', type: 'image', value: VALUE }, { id: 'a', type: 'image', value: VALUE }, { id: 'b', type: 'image', value: null }, { id: 'c', type: 'text', value: 'x' }]
    expect(countSectionPhotos(fields)).toBe(1)
    expect(countSectionPhotos(undefined)).toBe(0)
    expect(ZONE_LIMIT).toBe(4)
  })

  it('reads the urls of a value, with a url or with a srcset', () => {
    expect(photoUrls(null)).toEqual({ url: null, thumbUrl: null })
    expect(photoUrls({ url: 'u' })).toEqual({ url: 'u', thumbUrl: 'u' })
    expect(photoUrls(VALUE)).toEqual({ url: VALUE.url, thumbUrl: VALUE.thumbUrl })
    expect(photoUrls({ srcset: [{ url: 'big', w: 1440 }, { url: 'small', w: 480 }, null] })).toEqual({ url: 'big', thumbUrl: 'small' })
    expect(photoUrls({ srcset: [] })).toEqual({ url: null, thumbUrl: null })
    expect(photoUrls({})).toEqual({ url: null, thumbUrl: null })
  })
})

describe('waitForPhoto', () => {
  const sleep = vi.fn(async () => {})
  beforeEach(() => sleep.mockClear())

  it('returns the value once the photo is ready, polling meanwhile', async () => {
    const fetchStatus = vi.fn().mockResolvedValueOnce({ status: 'processing' }).mockResolvedValueOnce({ status: 'ready', value: VALUE })
    expect(await waitForPhoto(fetchStatus, { sleep })).toEqual({ status: 'ready', value: VALUE })
    expect(fetchStatus).toHaveBeenCalledTimes(2)
    expect(sleep).toHaveBeenCalledWith(1500)
  })

  it('reports a failed job with its code, or null', async () => {
    expect(await waitForPhoto(async () => ({ status: 'failed', code: 'corrupt' }), { sleep })).toEqual({ status: 'failed', code: 'corrupt' })
    expect(await waitForPhoto(async () => ({ status: 'failed' }), { sleep })).toEqual({ status: 'failed', code: null })
  })

  it('keeps waiting through failed requests and times out after the attempts', async () => {
    const fetchStatus = vi.fn().mockRejectedValue(new Error('offline'))
    expect(await waitForPhoto(fetchStatus, { sleep, attempts: 3 })).toEqual({ status: 'timeout' })
    expect(fetchStatus).toHaveBeenCalledTimes(3)
    expect(await waitForPhoto(async () => ({ status: 'ready' }), { sleep, attempts: 2 })).toEqual({ status: 'timeout' })
  })

  it('stops when cancelled, before or after a request', async () => {
    expect(await waitForPhoto(vi.fn(), { sleep, cancelled: () => true })).toEqual({ status: 'cancelled' })
    let calls = 0
    expect(await waitForPhoto(async () => ({ status: 'processing' }), { sleep, cancelled: () => ++calls > 1 })).toEqual({ status: 'cancelled' })
  })

  it('works with the real timer by default', async () => {
    vi.useFakeTimers()
    const done = waitForPhoto(async () => ({ status: 'ready', value: VALUE }))
    await vi.advanceTimersByTimeAsync(1500)
    expect(await done).toMatchObject({ status: 'ready' })
    vi.useRealTimers()
  })
})

describe('TemplatePickerService by field id', () => {
  beforeEach(() => Object.values(http).forEach(fn => fn.mockReset()))

  it('uploads to the field endpoint with focus and rights', async () => {
    http.post.mockResolvedValue({ data: { data: { status: 'processing' } } })
    const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' })
    expect(await TemplatePickerService.uploadFieldImage(5, 'closing_image', file, { focus: '30% 40%', rights: true })).toEqual({ status: 'processing' })
    const [url, body, config] = http.post.mock.calls[0]
    expect(url).toBe('/event/5/invitation/fields/closing_image/image')
    expect(body.get('focus')).toBe('30% 40%')
    expect(body.get('rights_accepted')).toBe('1')
    expect(config.headers['Content-Type']).toBe('multipart/form-data')
    await TemplatePickerService.uploadFieldImage(5, 'a b', file)
    expect(http.post.mock.calls[1][0]).toBe('/event/5/invitation/fields/a%20b/image')
    expect(http.post.mock.calls[1][1].has('focus')).toBe(false)
    expect(http.post.mock.calls[1][1].has('rights_accepted')).toBe(false)
  })

  it('asks the status, removes and saves the focus by field id', async () => {
    http.get.mockResolvedValue({ data: { data: { status: 'ready', value: VALUE } } })
    expect(await TemplatePickerService.fieldImageStatus(5, 'closing_image')).toMatchObject({ status: 'ready' })
    expect(http.get).toHaveBeenCalledWith('/event/5/invitation/fields/closing_image/image')
    http.delete.mockResolvedValue({})
    await TemplatePickerService.removeFieldImage(5, 'closing_image')
    expect(http.delete).toHaveBeenCalledWith('/event/5/invitation/fields/closing_image/image')
    http.patch.mockResolvedValue({ data: { data: { status: 'ready' } } })
    expect(await TemplatePickerService.saveFieldImage(5, 'closing_image', { focus: '10% 90%' })).toEqual({ status: 'ready' })
    expect(http.patch).toHaveBeenCalledWith('/event/5/invitation/fields/closing_image/image', { focus: '10% 90%' })
    await TemplatePickerService.saveFieldImage(5, 'closing_image', { veil: null })
    expect(http.patch).toHaveBeenLastCalledWith('/event/5/invitation/fields/closing_image/image', { veil: null })
    await TemplatePickerService.saveFieldImage(5, 'closing_image')
    expect(http.patch).toHaveBeenLastCalledWith('/event/5/invitation/fields/closing_image/image', {})
    await TemplatePickerService.removeSectionImage(5, 'dress_code')
    expect(http.delete).toHaveBeenLastCalledWith('/event/5/invitation/images/dress_code')
  })
})

describe('CoverPhotoField as a section photo', () => {
  let wrapper
  const mountField = (f = field(), props = {}) => {
    wrapper = mount(CoverPhotoField, { props: { eventId: 5, field: f, ...props }, global: { plugins: [i18n] }, attachTo: document.body })
    return flushPromises()
  }
  async function pick(file = new File([new Uint8Array(2000)], 'a.jpg', { type: 'image/jpeg' })) {
    const input = wrapper.find('input[type=file]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()
  }

  beforeEach(() => {
    i18n.global.locale.value = 'es'
    rightsAccepted.value = false
    Object.values(http).forEach(fn => fn.mockReset())
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })
  afterEach(() => {
    vi.useRealTimers()
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  const advance = async ms => {
    await vi.advanceTimersByTimeAsync(ms)
    await flushPromises()
  }

  it('speaks of a background photo, shows the counter and starts without a photo', async () => {
    await mountField(field(), { zoneCount: 2 })
    expect(text()).toContain('Foto del cierre')
    expect(text()).toContain('2 de 4 fotos de fondo')
    expect(text()).toContain('esta sección usa el fondo de tu plantilla')
    expect(button('Poner una foto de fondo')).toBeTruthy()
  })

  it('asks for the rights box before choosing a file, and remembers it', async () => {
    await mountField()
    button('Poner una foto de fondo').click()
    await flushPromises()
    expect(text()).toContain('Marca que tienes derecho')
    const box = document.body.querySelector('[data-testid="zone-rights"] [role=checkbox]')
    box.click()
    await flushPromises()
    expect(rightsAccepted.value).toBe(true)
    button('Poner una foto de fondo').click()
    await flushPromises()
    expect(text()).not.toContain('Marca que tienes derecho')
  })

  it('uploads, shows "Procesando tu foto…", polls and opens the focus picker when ready', async () => {
    rightsAccepted.value = true
    http.post.mockResolvedValue({ data: { data: { status: 'processing' } } })
    http.get.mockResolvedValueOnce({ data: { data: { status: 'processing' } } }).mockResolvedValueOnce({ data: { data: { status: 'ready', value: VALUE } } })
    await mountField(field(), { zoneCount: 1 })
    await pick()
    expect(http.post.mock.calls[0][0]).toContain('/fields/closing_image/image')
    expect(http.post.mock.calls[0][1].get('rights_accepted')).toBe('1')
    expect(text()).toContain('Procesando tu foto…')
    await advance(1500)
    expect(text()).toContain('Procesando tu foto…')
    await advance(1500)
    expect(text()).not.toContain('Procesando tu foto…')
    expect(wrapper.emitted('changed')[0][0]).toEqual(VALUE)
    expect(text()).toContain('Elige qué se ve')
  })

  it('accepts a synchronous answer too', async () => {
    rightsAccepted.value = true
    http.post.mockResolvedValue({ data: { data: { status: 'ready', value: VALUE } } })
    await mountField()
    await pick()
    expect(wrapper.emitted('changed')[0][0]).toEqual(VALUE)
    http.post.mockResolvedValue({ data: { data: VALUE } })
    await pick()
    expect(wrapper.emitted('changed')).toHaveLength(2)
  })

  it('says why a processing job failed and what to do when it takes too long', async () => {
    rightsAccepted.value = true
    http.post.mockResolvedValue({ data: { data: { status: 'processing' } } })
    http.get.mockResolvedValue({ data: { data: { status: 'failed', code: 'corrupt' } } })
    await mountField()
    await pick()
    await advance(1500)
    expect(text()).toContain('No pudimos leer la foto')
    http.get.mockResolvedValue({ data: { data: { status: 'failed' } } })
    await pick()
    await advance(1500)
    expect(text()).toContain('No pudimos procesar la foto')
    http.get.mockResolvedValue({ data: { data: { status: 'processing' } } })
    await pick()
    await advance(1500 * 20)
    expect(text()).toContain('tarda más de lo normal')
  })

  it('stops polling when the field goes away', async () => {
    rightsAccepted.value = true
    http.post.mockResolvedValue({ data: { data: { status: 'processing' } } })
    http.get.mockResolvedValue({ data: { data: { status: 'processing' } } })
    await mountField()
    await pick()
    wrapper.unmount()
    wrapper = null
    await advance(1500 * 3)
    expect(http.get.mock.calls.length).toBeLessThanOrEqual(1)
  })

  it('zone_limit and plan_required are explained; the second offers the upgrade', async () => {
    rightsAccepted.value = true
    await mountField()
    http.post.mockRejectedValue(apiError(422, { errors: { photo: ['zone_limit'] } }))
    await pick()
    expect(text()).toContain('Ya usas las 4 fotos de fondo')
    expect(document.body.querySelector('[data-testid="zone-upgrade"]')).toBeNull()
    http.post.mockRejectedValue(apiError(403, { code: 'plan_required' }))
    await pick()
    expect(text()).toContain('parte del plan de pago')
    document.body.querySelector('[data-testid="zone-upgrade"]').click()
    expect(wrapper.emitted('unlock')).toHaveLength(1)
  })

  it('rights_required from the API puts the box back, required, even if the field already has a photo', async () => {
    rightsAccepted.value = true
    await mountField(field(VALUE))
    expect(document.body.querySelector('[data-testid="zone-rights"]')).toBeNull()
    http.post.mockRejectedValue(apiError(422, { errors: { photo: ['rights_required'] } }))
    await pick()
    expect(rightsAccepted.value).toBe(false)
    expect(text()).toContain('Marca que tienes derecho')
    expect(document.body.querySelector('[data-testid="zone-rights"]')).not.toBeNull()
    expect(text()).toContain('Obligatorio para subir tu primera foto')
  })

  it('blocks a fifth photo up front (the counter is full) but not changing an existing one', async () => {
    await mountField(field(), { zoneCount: 4 })
    expect(document.body.querySelector('[data-testid="zone-full"]')).not.toBeNull()
    expect(button('Poner una foto de fondo').disabled).toBe(true)
    wrapper.unmount()
    await mountField(field(VALUE), { zoneCount: 4 })
    expect(document.body.querySelector('[data-testid="zone-full"]')).toBeNull()
    expect(button('Cambiar foto').disabled).toBe(false)
  })

  it('on the free plan it offers the upgrade instead of the upload', async () => {
    await mountField(field(null, { locked: true }))
    expect(document.body.querySelector('[data-testid="zone-upsell"]')).not.toBeNull()
    expect(button('Poner una foto de fondo')).toBeUndefined()
    button('Mejorar mi plan').click()
    expect(wrapper.emitted('unlock')).toHaveLength(1)
  })

  it('"Volver al fondo de la plantilla" removes the photo by field id', async () => {
    http.delete.mockResolvedValue({})
    await mountField(field(VALUE))
    button('Volver al fondo de la plantilla').click()
    await flushPromises()
    expect(document.body.textContent).toContain('¿Volver al fondo de la plantilla?')
    button('Quitar foto').click()
    await flushPromises()
    expect(http.delete).toHaveBeenCalledWith('/event/5/invitation/fields/closing_image/image')
    expect(wrapper.emitted('changed')[0]).toEqual([null])
    expect(http.delete).not.toHaveBeenCalledWith('/event/5/invitation/cover-photo')
  })

  it('saves the focus on its own field, not on the cover', async () => {
    http.patch.mockResolvedValue({ data: { data: {} } })
    await mountField(field(VALUE))
    button('Elegir qué se ve').click()
    await flushPromises()
    expect(text()).toContain('lo que se verá en la sección')
    wrapper.findComponent({ name: 'CoverFocusPicker' }).vm.$emit('update:modelValue', '10% 20%')
    await flushPromises()
    button('Listo').click()
    await flushPromises()
    expect(http.patch).toHaveBeenCalledWith('/event/5/invitation/fields/closing_image/image', { focus: '10% 20%' })
  })

  it('picks the veil intensity of the photo (and "Plantilla" goes back to null)', async () => {
    http.patch.mockResolvedValue({ data: { data: { status: 'ready' } } })
    await mountField(field({ ...VALUE, veil: null }))
    button('Fuerte').click()
    await flushPromises()
    expect(http.patch).toHaveBeenLastCalledWith('/event/5/invitation/fields/closing_image/image', { veil: 'strong' })
    expect(wrapper.emitted('changed').at(-1)[0]).toMatchObject({ veil: 'strong' })
    button('Fuerte').click()
    await flushPromises()
    expect(http.patch).toHaveBeenCalledTimes(1)
    button('Plantilla').click()
    await flushPromises()
    expect(http.patch).toHaveBeenLastCalledWith('/event/5/invitation/fields/closing_image/image', { veil: null })
  })

  it('says why a veil could not be saved', async () => {
    http.patch.mockRejectedValue(apiError(422, { code: 'invalid_veil' }))
    await mountField(field({ ...VALUE, veil: 'soft' }))
    button('Media').click()
    await flushPromises()
    expect(text()).toContain('Ese velo no es válido')
  })

  it('a photo being processed when the editor opens shows "Procesando…" and ends up drawn, keeping the old one meanwhile', async () => {
    http.get.mockResolvedValue({ data: { data: { field: 'closing_image', status: 'ready', value: { ...VALUE, url: 'https://x.test/new.webp', thumbUrl: 'https://x.test/new-t.webp', status: 'ready' } } } })
    await mountField(field({ ...VALUE, status: 'processing' }))
    expect(text()).toContain('Procesando tu foto…')
    expect(wrapper.find('img').attributes('src')).toBe(VALUE.thumbUrl)
    await advance(1500)
    expect(text()).not.toContain('Procesando tu foto…')
    expect(wrapper.find('img').attributes('src')).toBe('https://x.test/new-t.webp')
  })

  it('a first photo still processing (url null) is not drawn yet; the page can reload it as a value later', async () => {
    http.get.mockResolvedValue({ data: { data: { status: 'processing' } } })
    await mountField(field({ status: 'processing', url: null, thumbUrl: null, width: null, height: null }))
    expect(text()).toContain('Procesando tu foto…')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(button('Poner una foto de fondo')).toBeTruthy()
    await wrapper.setProps({ field: field({ ...VALUE, status: 'ready' }) })
    expect(wrapper.find('img').attributes('src')).toBe(VALUE.thumbUrl)
  })

  it('a failed photo tells why (code or object), keeping the previous one', async () => {
    await mountField(field({ ...VALUE, status: 'failed', error: 'config_too_large' }))
    expect(text()).toContain('Quita una foto para seguir')
    wrapper.unmount()
    await mountField(field({ ...VALUE, status: 'failed', error: { code: 'processing_failed' } }))
    expect(text()).toContain('No pudimos procesar la foto')
    wrapper.unmount()
    await mountField(field({ status: 'failed', url: null }))
    expect(text()).toContain('No pudimos procesar la foto')
  })

  it('uses the maximum the API sends in the counter', async () => {
    await mountField(field(), { zoneCount: 5, zoneMax: 6 })
    expect(text()).toContain('5 de 6 fotos de fondo')
    expect(document.body.querySelector('[data-testid="zone-full"]')).toBeNull()
  })

  it('shows the photo of a value described by a srcset', async () => {
    await mountField(field({ srcset: [{ url: 'https://x.test/s.webp', w: 480 }, { url: 'https://x.test/b.webp', w: 1440 }], focus: '50% 50%' }))
    expect(wrapper.find('img').attributes('src')).toBe('https://x.test/s.webp')
  })

  it('the English texts exist', async () => {
    i18n.global.locale.value = 'en'
    await mountField(field(VALUE), { zoneCount: 3 })
    expect(text()).toContain('3 of 4 background photos')
    expect(button("Back to the template's background")).toBeTruthy()
  })
})
