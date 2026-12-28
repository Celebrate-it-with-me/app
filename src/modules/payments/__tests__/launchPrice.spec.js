import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import es from '@/locales/es'
import en from '@/locales/en'
import { cleanCode, storePendingCode, readPendingCode, clearPendingCode, PENDING_CODE_KEY, LAUNCH_CODE } from '../utils/pendingCode'

const memory = () => {
  const data = {}
  return {
    data,
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v) },
    removeItem: k => { delete data[k] }
  }
}
const broken = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') }, removeItem() { throw new Error('blocked') } }

describe('pending discount code', () => {
  it('cleans and upper-cases a code, ignoring anything odd', () => {
    expect(cleanCode(' lanzamiento79 ')).toBe(LAUNCH_CODE)
    expect(cleanCode(['LANZAMIENTO79', 'x'])).toBe(LAUNCH_CODE)
    expect(cleanCode('a b')).toBeNull()
    expect(cleanCode('<script>')).toBeNull()
    expect(cleanCode('ab')).toBeNull()
    expect(cleanCode(undefined)).toBeNull()
    expect(cleanCode(42)).toBeNull()
  })

  it('stores, reads and clears', () => {
    const s = memory()
    expect(storePendingCode('lanzamiento79', s)).toBe(true)
    expect(s.data[PENDING_CODE_KEY]).toBe(LAUNCH_CODE)
    expect(readPendingCode(s)).toBe(LAUNCH_CODE)
    clearPendingCode(s)
    expect(readPendingCode(s)).toBeNull()
  })

  it('does not store junk and survives blocked storage', () => {
    const s = memory()
    expect(storePendingCode('bad code!', s)).toBe(false)
    expect(s.data).toEqual({})
    expect(storePendingCode(LAUNCH_CODE, broken)).toBe(false)
    expect(readPendingCode(broken)).toBeNull()
    expect(() => clearPendingCode(broken)).not.toThrow()
  })
})

describe('landing price copy', () => {
  for (const [name, locale] of [['es', es], ['en', en]]) {
    it(`${name}: shows $99 big and $79 only with the code`, () => {
      const full = locale.pricing.plans.full
      expect(full.price).toBe('$99')
      expect(full.offer).toContain('$79')
      expect(full.offer).toContain(LAUNCH_CODE)
    })
    it(`${name}: keeps the list of what Full includes that the unlock screen and the template picker read`, () => {
      expect(locale.pricing.full.items.length).toBeGreaterThanOrEqual(4)
      expect(locale.pricing.full.items.join(' ').toLowerCase()).not.toMatch(/recordatorios|reminders/)
    })
    it(`${name}: no string mentions $79 without the code`, () => {
      const walk = (o, path = '') => Object.entries(o).flatMap(([k, v]) =>
        typeof v === 'string' ? [[`${path}.${k}`, v]] : v && typeof v === 'object' ? walk(v, `${path}.${k}`) : [])
      const bad = walk(locale).filter(([, v]) => v.includes('$79') && !v.includes(LAUNCH_CODE) && !v.includes('$79.50'))
      expect(bad.map(([k]) => k)).toEqual([])
    })
    it(`${name}: the landing makes no false promise (limited spots, animation, automatic WhatsApp as available)`, () => {
      const landing = JSON.stringify([locale.hero, locale.how, locale.features, locale.designs, locale.pricing, locale.faq, locale.cta]).toLowerCase()
      expect(landing).not.toMatch(/cupos|limited spots|limited slots|animaci|animation|jard[ií]n|garden/)
    })
  }

  it('every landing sign-up button carries the code', () => {
    const base = 'src/components/external/sections/landing/'
    for (const f of ['LandingHero', 'MobileCtaBar', 'LandingCta', 'LandingPricing']) {
      const src = readFileSync(`${base}${f}.vue`, 'utf8')
      expect(src).not.toMatch(/to="\/sign-up"/)
      expect(src).toContain(`/sign-up?code=${LAUNCH_CODE}`)
    }
  })
})
