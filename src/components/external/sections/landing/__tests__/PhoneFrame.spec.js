import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PhoneFrame from '../PhoneFrame.vue'

describe('PhoneFrame', () => {
  it('wraps its slot and names itself as an image when given a label', () => {
    const wrapper = mount(PhoneFrame, { props: { label: 'Una plantilla' }, slots: { default: '<p>hola</p>' } })
    expect(wrapper.text()).toBe('hola')
    expect(wrapper.attributes('role')).toBe('img')
    expect(wrapper.attributes('aria-label')).toBe('Una plantilla')
  })

  it('stays a plain wrapper without a label', () => {
    const wrapper = mount(PhoneFrame)
    expect(wrapper.attributes('role')).toBeUndefined()
    expect(wrapper.attributes('aria-label')).toBeUndefined()
  })
})
