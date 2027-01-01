import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { INVITATION_KEY } from '../../composables/useInvitation'
import { MUSIC_START_EVENT } from '../../composables/audioBus'
import PackageSection from '../PackageSection'
import { ENTRANCE_NAMES, ENTRANCE_ROLES, ENTRANCE_ROLE_TAGS, cleanAttr } from '../policy'
import { ENGINE } from '../usePackageTheme'
import { visitKey } from '../entrance'
import { SYSTEM_UI_SELECTOR } from '../integrity'
import { el, q, renderToDom, text, tt } from './helpers'

const coverCtx = { ctx: { section: { type: 'cover', data: {} } } }
const dom = (ast, ctx = coverCtx) => renderToDom({ v: 1, kind: 'section', nodes: [ast] }, ctx)
const has = (root, selector) => root.querySelector(selector) !== null

describe('contract: the engine version', () => {
  it('is 2 (entrance packages ship engineMin 2)', () => expect(ENGINE).toBe(2))
  it('treats the gate as system UI', () => expect(SYSTEM_UI_SELECTOR).toContain('.inv-e-gate'))
})

describe('policy: data-entrance and data-entrance-role', () => {
  it('only knows the "jardin" and "video" entrances and the nine roles, on div, span, img, p, h1, h2 and picture', () => {
    expect(ENTRANCE_NAMES).toEqual(['jardin', 'video'])
    expect(ENTRANCE_ROLES).toEqual(['stage', 'title', 'phrase', 'eyebrow', 'accent', 'ambient', 'bits', 'curtain-left', 'curtain-right'])
    expect([...ENTRANCE_ROLE_TAGS].sort()).toEqual(['div', 'h1', 'h2', 'img', 'p', 'picture', 'span'])
    expect(cleanAttr('div', 'data-entrance', 'jardin')).toBe('jardin')
    expect(cleanAttr('div', 'data-entrance', 'revelado')).toBeUndefined()
    expect(cleanAttr('div', 'data-entrance-role', 'stage')).toBe('stage')
    expect(cleanAttr('div', 'data-entrance-role', 'veil')).toBeUndefined()
    expect(cleanAttr('section', 'data-entrance-role', 'stage')).toBeUndefined()
    expect(cleanAttr('h3', 'data-entrance-role', 'title')).toBeUndefined()
    expect(cleanAttr('img', 'data-entrance-role', 'curtain-left')).toBe('curtain-left')
  })
})

describe('renderer: where an entrance may live', () => {
  const entrance = (...kids) => el('div', { 'data-entrance': 'jardin' }, ...kids)

  it('keeps an entrance and its roles inside the cover', () => {
    const { root, warnings } = dom(entrance(el('div', { 'data-entrance-role': 'stage' }), el('h1', { 'data-entrance-role': 'title' }, text('X')), el('div', { 'data-entrance-role': 'accent' }), el('div', { 'data-entrance-role': 'accent' })))
    expect(has(root, '[data-entrance="jardin"] [data-entrance-role="stage"]')).toBe(true)
    expect(root.querySelectorAll('[data-entrance-role="accent"]')).toHaveLength(2)
    expect(warnings).toEqual([])
  })

  it('drops data-entrance outside the cover, and a second one in the cover', () => {
    const other = dom(entrance(el('div', { 'data-entrance-role': 'stage' })), { ctx: { section: { type: 'itinerary', data: {} } } })
    expect(has(other.root, '[data-entrance]')).toBe(false)
    expect(has(other.root, '[data-entrance-role]')).toBe(false)
    const twice = dom(el('div', {}, entrance(), entrance()))
    expect(twice.root.querySelectorAll('[data-entrance]')).toHaveLength(1)
  })

  it('drops a role without an entrance above it (not on the same element, not outside)', () => {
    expect(has(dom(el('div', { 'data-entrance-role': 'title' })).root, '[data-entrance-role]')).toBe(false)
    expect(has(dom(el('div', { 'data-entrance': 'jardin', 'data-entrance-role': 'stage' })).root, '[data-entrance-role]')).toBe(false)
    const after = dom(el('div', {}, entrance(), el('div', { 'data-entrance-role': 'phrase' })))
    expect(has(after.root, '[data-entrance-role]')).toBe(false)
  })

  it('allows one stage, title, curtain-left and curtain-right; the other roles may repeat', () => {
    const { root, warnings } = dom(entrance(...['stage', 'stage', 'title', 'title', 'curtain-left', 'curtain-left', 'curtain-right', 'curtain-right', 'bits', 'bits'].map(role => el('div', { 'data-entrance-role': role }))))
    for (const role of ['stage', 'title', 'curtain-left', 'curtain-right']) expect(root.querySelectorAll(`[data-entrance-role="${role}"]`)).toHaveLength(1)
    expect(root.querySelectorAll('[data-entrance-role="bits"]')).toHaveLength(2)
    expect(warnings.filter(w => w.includes('already used'))).toHaveLength(4)
  })

  it('never lets a system block carry the markers', () => {
    const { root, warnings } = dom(entrance(q('cta', { action: 'confirm' })), { ctx: { section: { type: 'cover', data: {} } } })
    expect(has(root, '[data-q="cta"]')).toBe(true)
    const withMarkers = { t: 'q', name: 'cta', props: {}, attrs: { 'data-entrance-role': 'stage', 'data-entrance': 'jardin' }, children: [] }
    const result = dom(entrance(withMarkers))
    expect(has(result.root, '[data-q="cta"][data-entrance-role]')).toBe(false)
    expect(result.root.querySelectorAll('[data-entrance]')).toHaveLength(1)
    expect(result.warnings.some(w => w.includes('on block'))).toBe(true)
    expect(warnings).toBeDefined()
  })
})

describe('PackageSection wires the entrance of the cover', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
    delete Element.prototype.animate
    localStorage.clear()
  })

  function mountCover({ type = 'cover', preview, search = '' } = {}) {
    Element.prototype.animate = vi.fn(() => ({ finished: new Promise(() => {}), cancel() {}, updatePlaybackRate() {}, finish() {} }))
    Element.prototype.getClientRects = () => [{}]
    window.history.replaceState({}, '', `/${search}`)
    const shell = document.createElement('div')
    shell.className = 'inv-root'
    shell.setAttribute('data-inv-pkg', 'ready')
    document.body.appendChild(shell)
    const section = { type, title: 'Hola', data: { eventName: 'X' } }
    const invitation = ref({ event: { name: 'X', startsAt: '2026-12-28T19:00:00', typeSlug: 'wedding' }, guest: { name: 'G' }, sections: [section] })
    const ast = { v: 1, kind: 'section', nodes: [el('div', { 'data-entrance': 'jardin' }, el('h1', { 'data-entrance-role': 'title' }, text('X')))] }
    return mount(PackageSection, {
      attachTo: shell,
      props: { ast, section, position: 1, count: 1, base: 'https://a.test/p/' },
      global: { provide: { [INVITATION_KEY]: { invitation, locale: ref('es'), tt, slug: () => 'xv', code: () => 'VAL001', preview } } }
    })
  }

  it('stages the cover, shows the gate and, on the tap, asks the music to start', async () => {
    const heard = vi.fn()
    window.addEventListener(MUSIC_START_EVENT, heard)
    const wrapper = mountCover()
    expect(document.querySelector('.inv-root').getAttribute('data-inv-entrance')).toBe('gate')
    await vi.waitFor(() => expect(document.querySelector('.inv-e-gate')).not.toBeNull())
    expect(document.querySelector('.inv-e-gate__open').textContent).toBe('Toca para abrir')
    document.querySelector('.inv-e-gate__open').click()
    expect(heard).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(visitKey('xv', 'VAL001'))).not.toBeNull()
    window.removeEventListener(MUSIC_START_EVENT, heard)
    wrapper.unmount()
    expect(document.querySelector('.inv-root').hasAttribute('data-inv-entrance')).toBe(false)
  })

  it('does not stage any other section', () => {
    const wrapper = mountCover({ type: 'itinerary' })
    expect(document.querySelector('.inv-root').hasAttribute('data-inv-entrance')).toBe(false)
    wrapper.unmount()
  })

  it.each([[{ preview: true }], [{ search: '?entrance=replay' }]])('plays again every time with %j (the visit is not marked)', async options => {
    localStorage.setItem(visitKey('xv', 'VAL001'), String(Date.now()))
    const wrapper = mountCover(options)
    await vi.waitFor(() => expect(document.querySelector('.inv-e-gate')).not.toBeNull())
    wrapper.unmount()
  })
})
