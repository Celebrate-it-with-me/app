import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import es from '@/locales/es'
import en from '@/locales/en'
import TermsView from '../TermsView.vue'

function render(locale) {
  const i18n = createI18n({ legacy: false, locale, messages: { es, en } })
  return mount(TermsView, { global: { plugins: [i18n] } })
}

describe.each([
  ['es', /se renuevan|servicios de suscripci[oó]n|cancelar tu suscripci[oó]n/i, /Tel[eé]fono|Celebration Ave|567-8901/i, /sin descontar/i],
  ['en', /subscription services|automatically renew|cancel your\s+subscription/i, /Phone|Celebration Ave|567-8901/i, /without\s+deducting/i]
])('Terms (%s)', (locale, subscription, placeholder, refundRule) => {
  const wrapper = render(locale)
  const text = wrapper.text()

  it('has no subscription or auto-renew language', () => {
    expect(text).not.toMatch(subscription)
    expect(text).not.toMatch(/non-refundable unless|no son reembolsables, salvo/i)
  })

  it('has a #refunds anchor with the refund rule', () => {
    const anchor = wrapper.get('#refunds')
    expect(anchor.element.nextElementSibling.parentElement.textContent.replace(/\s+/g, ' ')).toMatch(refundRule)
  })

  it('has no placeholder phone or address and a single update date', () => {
    expect(text).not.toMatch(placeholder)
    expect(text).toContain('hola@quinvite.com')
    expect(text).toContain('2026-12-28')
    expect(text).not.toMatch(/2025/)
  })
})

describe.each([['es', es], ['en', en]])('Help and checkout texts (%s)', (_, messages) => {
  it('does not promise automatic WhatsApp as available today', () => {
    const help = JSON.stringify(messages.help)
    expect(help).not.toMatch(/automáticamente a todos|automatically with one button|WhatsApp autom|automatic WhatsApp,/i)
    expect(messages.help.items[2].a).toMatch(/muy pronto|very soon/)
  })

  it('says padrinos are free and plus-ones count', () => {
    expect(messages.help.items[4].a).toMatch(/gratis|free/i)
    expect(messages.help.items[5].a).toMatch(/acompañantes|plus-ones/)
  })

  it('has no Stripe-fee non-refund sentence', () => {
    expect(messages.payments.stripeFee).toBeUndefined()
    expect(messages.payments.refundNote).toMatch(/Stripe/)
    expect(messages.payments.refundNote).not.toMatch(/no se reembolsa|is not refunded/)
  })
})
