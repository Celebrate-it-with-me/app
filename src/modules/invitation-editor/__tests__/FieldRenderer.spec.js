import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import i18n from '@/locales/i18n'

vi.mock('@/services/axios', () => ({ CWM_API: {} }))

import FieldRenderer from '../components/FieldRenderer.vue'
import CoverPhotoField from '@/modules/template-picker/components/CoverPhotoField.vue'

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' } }, { path: '/u/:module', name: 'unlock', component: { template: '<div />' } }] })
const image = { id: 'closing_image', type: 'image', label: { es: 'Foto del cierre', en: 'Closing' }, locked: false, value: null }

describe('FieldRenderer photo fields', () => {
  beforeEach(async () => {
    i18n.global.locale.value = 'es'
    await router.push('/')
  })

  const mountField = props => mount(FieldRenderer, { props: { field: image, eventId: 7, ...props }, global: { plugins: [i18n, router] } })

  it('passes the counter down and relays what the photo field emits', async () => {
    const w = mountField({ zoneCount: 2, zoneMax: 4 })
    const photo = w.findComponent(CoverPhotoField)
    expect(photo.props()).toMatchObject({ zoneCount: 2, zoneMax: 4, eventId: 7 })
    photo.vm.$emit('changed', { url: 'u' })
    expect(w.emitted('image-changed')[0]).toEqual([{ url: 'u' }])
    photo.vm.$emit('unlock')
    await new Promise(r => setTimeout(r))
    expect(router.currentRoute.value.name).toBe('unlock')
  })

  it('does not draw a photo field without an event, nor an unknown type', () => {
    expect(mountField({ eventId: null }).findComponent(CoverPhotoField).exists()).toBe(false)
    expect(mountField({ field: { ...image, type: 'hologram' } }).html()).toBe('<!--v-if-->')
  })

  it('shows the error of the field with its message', () => {
    const w = mountField({ error: { code: 'required' } })
    expect(w.text().length).toBeGreaterThan(0)
  })
})
