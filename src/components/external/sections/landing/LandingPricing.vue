<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Check, ShieldCheck } from 'lucide-vue-next'
import { UiButton, UiBadge } from '@/ui'
import { mailtoLink } from '@/config/brand'

/**
 * The plan grid is driven by `planKeys`, each one a `pricing.plans.<key>` entry in the locale files.
 * Two plans today (free, full); a third drops in between them without touching this layout.
 * Only paid plans carry the refund guarantee, and only `full` is drawn as the featured card.
 */
const props = defineProps({
  planKeys: { type: Array, default: () => ['free', 'full'] }
})

const { t, tm, te } = useI18n()

/** `tm` answers with the key itself when a plan has no such list. */
const list = path => {
  const value = tm(path)
  return Array.isArray(value) ? value : []
}

const META = {
  free: { featured: false, paid: false },
  mid: { featured: false, paid: true },
  full: { featured: true, paid: true }
}

const plans = computed(() =>
  props.planKeys.map(key => {
    const base = `pricing.plans.${key}`
    return {
      key,
      base,
      ...(META[key] ?? META.free),
      items: list(`${base}.items`),
      soonItems: list(`${base}.soonItems`),
      hasOffer: te(`${base}.offer`),
      hasIntro: te(`${base}.intro`)
    }
  })
)

const gridClass = computed(() =>
  plans.value.length > 2 ? 'max-w-5xl md:grid-cols-2 lg:grid-cols-3' : 'max-w-3xl md:grid-cols-2'
)

const quoteLink = computed(() =>
  mailtoLink({ subject: t('pricing.custom.mailSubject'), body: t('pricing.custom.mailBody') })
)
</script>

<template>
  <section id="precios" class="scroll-mt-16 bg-white py-14 sm:py-20 lg:py-24">
    <div class="mx-auto max-w-6xl px-5 sm:px-8">
      <div class="mx-auto max-w-2xl text-center">
        <h2 class="font-heading text-[2.05rem] leading-[1.08] tracking-[-0.01em] text-ink-900 sm:text-5xl text-balance">
          {{ t('pricing.title') }}
        </h2>
        <p class="mt-4 text-lg text-ink-500 text-pretty">{{ t('pricing.subtitle') }}</p>
      </div>

      <div class="mx-auto mt-10 grid gap-5 sm:mt-12" :class="gridClass" data-testid="plan-grid">
        <article
          v-for="plan in plans"
          :key="plan.key"
          :aria-labelledby="`plan-${plan.key}`"
          class="flex flex-col rounded-3xl p-6 sm:p-7"
          :class="plan.featured ? 'border-2 border-rose-700 bg-rose-50' : 'border border-line-strong bg-white'"
          :data-plan="plan.key"
        >
          <h3 :id="`plan-${plan.key}`" class="font-heading text-[1.65rem] leading-tight text-ink-900">
            {{ t(`${plan.base}.name`) }}
          </h3>
          <p class="mt-1 text-base font-semibold text-ink-900">
            {{ t(`${plan.base}.limit`) }}
            <span class="font-normal text-ink-500">· {{ t(`${plan.base}.limitNote`) }}</span>
          </p>

          <p class="mt-4 font-heading text-[3.25rem] leading-none text-ink-900 tabular-nums">
            <span v-if="plan.hasOffer" class="sr-only">{{ t(`${plan.base}.listPriceLabel`) }}</span>{{ t(`${plan.base}.price`) }}
          </p>
          <p v-if="plan.hasOffer" class="mt-2 text-base font-semibold text-ink-900">{{ t(`${plan.base}.offer`) }}</p>
          <p class="text-base text-ink-500" :class="plan.hasOffer ? 'mt-0.5' : 'mt-2'">{{ t(`${plan.base}.priceNote`) }}</p>

          <div
            v-if="plan.paid"
            class="mt-4 flex items-start gap-3 rounded-2xl px-4 py-3.5"
            :class="plan.featured ? 'bg-white' : 'bg-rose-50'"
          >
            <ShieldCheck class="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
            <p class="text-base leading-snug text-ink-900">
              <strong class="font-semibold">{{ t('pricing.guarantee.title') }}</strong>
              {{ t('pricing.guarantee.text') }}
            </p>
          </div>

          <p v-if="plan.hasIntro" class="mt-5 text-sm font-semibold text-ink-900">{{ t(`${plan.base}.intro`) }}</p>
          <ul class="mb-6 flex flex-col" :class="plan.hasIntro ? 'mt-2' : 'mt-5'">
            <li v-for="(item, i) in plan.items" :key="i" class="flex items-start gap-3 py-1.5 text-base text-ink-700">
              <Check class="mt-1 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              <span>{{ item }}</span>
            </li>
            <li v-for="(item, i) in plan.soonItems" :key="`soon-${i}`" class="flex flex-wrap items-center gap-x-2.5 gap-y-1 pl-7 pt-2 text-base text-ink-700">
              <UiBadge tone="gold" size="sm">{{ t('pricing.soon') }}</UiBadge>
              <span>{{ item }}</span>
            </li>
          </ul>

          <div class="mt-auto">
            <UiButton
              :variant="plan.featured ? 'wine' : 'secondary'"
              size="lg"
              block
              to="/sign-up?code=LANZAMIENTO79"
              data-primary-cta
            >
              {{ t(`${plan.base}.cta`) }}
            </UiButton>
            <p class="mt-3 text-center text-sm text-ink-500">{{ t(`${plan.base}.helper`) }}</p>
          </div>
        </article>
      </div>

      <p class="mx-auto mt-8 max-w-xl text-center text-lg text-ink-900 text-pretty">
        <strong class="font-semibold">{{ t('pricing.forever.title') }}</strong>
        {{ t('pricing.forever.text') }}
      </p>
      <p class="mx-auto mt-3 max-w-xl text-center text-base text-ink-500 text-pretty">
        {{ t('pricing.custom.text') }}
        <a
          :href="quoteLink"
          class="inline-flex min-h-11 items-center font-semibold text-rose-700 underline underline-offset-4 hover:text-rose-800"
        >{{ t('pricing.custom.cta') }}</a>
      </p>
    </div>
  </section>
</template>
