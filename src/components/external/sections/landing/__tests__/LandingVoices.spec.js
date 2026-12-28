import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import i18n, { setLocale } from '@/locales/i18n'
import { SHOW_VOICES, VOICES } from '@/config/landing'
import LandingVoices from '../LandingVoices.vue'

const render = props => mount(LandingVoices, { props, global: { plugins: [i18n] } })

describe('LandingVoices', () => {
  beforeEach(() => setLocale('es'))

  it('is switched off and has no quotes in the shipped config', () => {
    expect(SHOW_VOICES).toBe(false)
    expect(VOICES).toEqual([])
  })

  it('renders nothing without real quotes (no placeholders)', () => {
    expect(render().html()).toBe('<!--v-if-->')
  })

  it('renders the quotes it is given, with name and place', () => {
    const wrapper = render({ items: [{ quote: 'Fue facilísimo', name: 'Marta', place: 'Miami' }, { quote: 'Me encantó', name: 'Elena' }] })
    expect(wrapper.get('h2').text()).toBe('Lo que cuentan las familias')
    expect(wrapper.findAll('li')).toHaveLength(2)
    expect(wrapper.text()).toContain('“Fue facilísimo”')
    expect(wrapper.text()).toContain('Miami')
  })
})
