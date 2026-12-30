import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'

const check = vi.hoisted(() => vi.fn())
vi.mock('../integrity', () => ({ BLOCK_SELECTOR: '[data-q]', checkIntegrity: check }))

import { ENTRANCE_RETRY, useIntegrityGuard } from '../useIntegrityGuard'
import { ENTRANCE_ATTR, entranceActive } from '../entranceState'

const mounted = []
function setup(state) {
  const root = ref(document.createElement('div'))
  if (state) root.value.setAttribute(ENTRANCE_ATTR, state)
  const onViolation = vi.fn()
  const app = createApp({
    setup() {
      useIntegrityGuard({ root, active: ref(true), onViolation })
      return () => h('div')
    }
  })
  app.mount(document.createElement('div'))
  mounted.push(app)
  return { root: root.value, onViolation }
}

beforeEach(() => {
  vi.useFakeTimers()
  check.mockReset().mockReturnValue({ ok: true, problems: [] })
  vi.stubGlobal('requestAnimationFrame', cb => setTimeout(cb, 0))
})
afterEach(() => {
  mounted.splice(0).forEach(app => app.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('entranceActive', () => {
  it('is true only while the gate is up or the choreography runs', () => {
    const el = document.createElement('div')
    expect(entranceActive(el)).toBe(false)
    expect(entranceActive(null)).toBe(false)
    for (const [state, expected] of [['gate', true], ['running', true], ['other', false]]) {
      el.setAttribute(ENTRANCE_ATTR, state)
      expect(entranceActive(el)).toBe(expected)
    }
  })
})

describe('R-H25: the guard waits for the cover entrance', () => {
  it('measures nothing while the gate is up or the entrance runs, even at the late safety passes', async () => {
    const { root } = setup('gate')
    await nextTick()
    await vi.advanceTimersByTimeAsync(10000)
    expect(check).not.toHaveBeenCalled()
    root.setAttribute(ENTRANCE_ATTR, 'running')
    window.dispatchEvent(new Event('resize'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(check).not.toHaveBeenCalled()
  })

  it('runs its pass 200 ms after the entrance has finished', async () => {
    const { root } = setup('running')
    await nextTick()
    await vi.advanceTimersByTimeAsync(2000)
    root.removeAttribute(ENTRANCE_ATTR)
    await vi.advanceTimersByTimeAsync(ENTRANCE_RETRY - 20)
    expect(check).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(40)
    expect(check).toHaveBeenCalledTimes(1)
  })

  it('a change that leaves the page staged keeps waiting', async () => {
    const { root } = setup('gate')
    await nextTick()
    await vi.advanceTimersByTimeAsync(2000)
    root.setAttribute(ENTRANCE_ATTR, 'running')
    await vi.advanceTimersByTimeAsync(1000)
    expect(check).not.toHaveBeenCalled()
  })

  it('still reports a real violation once the page is at rest', async () => {
    check.mockReturnValue({ ok: false, problems: [{ block: 'rsvp', reason: 'covered' }] })
    const { root, onViolation } = setup('running')
    await nextTick()
    await vi.advanceTimersByTimeAsync(2000)
    expect(onViolation).not.toHaveBeenCalled()
    root.removeAttribute(ENTRANCE_ATTR)
    await vi.advanceTimersByTimeAsync(ENTRANCE_RETRY + 20)
    expect(onViolation).toHaveBeenCalledTimes(1)
  })

  it('without MutationObserver it simply retries later', async () => {
    vi.stubGlobal('MutationObserver', undefined)
    const { root } = setup('running')
    await nextTick()
    await vi.advanceTimersByTimeAsync(10)
    root.removeAttribute(ENTRANCE_ATTR)
    await vi.advanceTimersByTimeAsync(ENTRANCE_RETRY + 10)
    expect(check).toHaveBeenCalled()
  })

  it('stops watching when the guard stops', async () => {
    const { root } = setup('running')
    await nextTick()
    await vi.advanceTimersByTimeAsync(10)
    mounted.splice(0).forEach(app => app.unmount())
    root.removeAttribute(ENTRANCE_ATTR)
    await vi.advanceTimersByTimeAsync(1000)
    expect(check).not.toHaveBeenCalled()
  })
})
