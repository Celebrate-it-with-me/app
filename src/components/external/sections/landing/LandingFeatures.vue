<script setup>
import { useI18n } from 'vue-i18n'
import { Circle, CircleCheck } from 'lucide-vue-next'
import { UiBadge } from '@/ui'
import { useReveal } from '@/composables/useReveal'

/**
 * What makes Quinvite different, shown instead of described: the month plan, RSVPs by name, padrinos, budget,
 * menu with allergies and tables, with small example panels. Speaks to mom. Every example is labelled as such.
 * Tiers are honest: padrinos and budget are free; menu, tables and collaborators are the Full plan;
 * automatic WhatsApp is "coming soon".
 */
const { t, tm } = useI18n()
const { root } = useReveal()

const TONE = {
  yes: 'text-success-700',
  no: 'text-rose-700',
  pending: 'text-gold-700',
  plain: 'text-ink-700'
}

/** Four smaller columns; `desktopOnly` panels are left out on phones to keep the page short. */
const COLUMNS = [
  { key: 'padrinos', tier: 'tierFree', desktopOnly: false },
  { key: 'budget', tier: 'tierFree', desktopOnly: true },
  { key: 'menu', tier: 'tierFull', desktopOnly: true },
  { key: 'tables', tier: 'tierFull', desktopOnly: true }
]
// Table plan: round tables seen from above, drawn once as data.
const TABLES = [
  { x: 40, y: 38, full: true },
  { x: 100, y: 38, full: true },
  { x: 160, y: 38, full: false },
  { x: 70, y: 92, full: true },
  { x: 130, y: 92, full: false }
]
</script>

<template>
  <section id="fiesta" ref="root" class="scroll-mt-16 bg-white py-14 sm:py-20 lg:py-24">
    <div class="mx-auto max-w-6xl px-5 sm:px-8">
      <h2 class="max-w-[15em] font-heading text-[2.05rem] leading-[1.08] tracking-[-0.01em] text-ink-900 sm:text-5xl lg:text-[2.75rem] text-balance">
        {{ t('features.title') }}
      </h2>
      <p class="mt-4 max-w-[36em] text-lg text-ink-500 text-pretty">{{ t('features.subtitle') }}</p>

      <div class="mt-9 grid gap-4 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-6">
        <!-- The plan: wine field, the mom's side -->
        <article data-reveal class="rounded-3xl bg-wine-900 px-6 py-7 text-white sm:px-8">
          <h3 class="font-heading text-[1.75rem] leading-[1.15]">{{ t('features.plan.title') }}</h3>
          <ol class="mt-4">
            <li v-for="(step, i) in tm('features.plan.items')" :key="i" class="flex items-start gap-3.5 py-2.5" :class="step.state === 'later' ? 'opacity-80' : ''">
              <CircleCheck v-if="step.state !== 'later'" class="mt-0.5 h-6 w-6 shrink-0" :class="step.state === 'next' ? 'text-gold-300' : 'text-rose-200'" aria-hidden="true" />
              <Circle v-else class="mt-0.5 h-6 w-6 shrink-0 text-rose-200" aria-hidden="true" />
              <div>
                <p :class="step.state === 'next' ? 'font-semibold' : ''">{{ step.task }}</p>
                <p class="text-[0.95rem] text-rose-100">{{ step.month }}</p>
              </div>
            </li>
          </ol>
          <p class="mt-3 text-[0.8rem] text-rose-100">{{ t('features.example') }}</p>
        </article>

        <!-- RSVPs by name -->
        <article data-reveal :style="{ '--i': 1 }" class="flex flex-col rounded-3xl bg-rose-50 px-6 py-7 sm:px-8">
          <h3 class="font-heading text-[1.75rem] leading-[1.15] text-ink-900">{{ t('features.rsvp.title') }}</h3>
          <p class="mb-4 mt-2 text-base text-ink-500">{{ t('features.rsvp.text') }}</p>
          <div class="rounded-2xl bg-white px-[1.125rem] pb-2 pt-3.5">
            <p class="flex items-baseline justify-between pb-1 font-semibold text-ink-900">
              {{ t('features.rsvp.family') }}
              <span class="text-[0.8rem] font-normal text-ink-500">{{ t('features.example') }}</span>
            </p>
            <ul>
              <li
                v-for="(guest, i) in tm('features.rsvp.guests')"
                :key="i"
                class="flex items-baseline justify-between gap-3 border-b border-line py-2.5 text-base last:border-b-0"
              >
                <span>{{ guest.name }}</span>
                <span class="text-right font-semibold" :class="TONE[guest.tone]">{{ guest.status }}</span>
              </li>
            </ul>
          </div>
          <div class="mt-4 border-t border-rose-200 pt-4 text-base text-ink-900">
            <strong class="font-semibold">{{ t('features.rsvp.today') }}</strong> {{ t('features.rsvp.todayText') }}
            <p class="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <UiBadge tone="gold" size="sm">{{ t('features.soon') }}</UiBadge>
              <span>{{ t('features.rsvp.soonText') }}</span>
            </p>
          </div>
        </article>
      </div>

      <div class="mt-10 grid gap-7 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4 lg:gap-8">
        <article
          v-for="(col, i) in COLUMNS"
          :key="col.key"
          data-reveal
          :style="{ '--i': i }"
          class="border-t-2 border-ink-900 pt-4"
        >
          <h3 class="font-heading text-2xl leading-tight text-ink-900">{{ t(`features.${col.key}.title`) }}</h3>
          <p class="mb-3.5 mt-1.5 text-base text-ink-500 text-pretty">{{ t(`features.${col.key}.text`) }}</p>
          <ul v-if="col.key !== 'tables'" :class="col.desktopOnly ? 'hidden lg:block' : ''">
            <li
              v-for="(row, r) in tm(`features.${col.key}.rows`)"
              :key="r"
              class="flex items-baseline justify-between gap-3 border-b border-line py-2.5 text-base last:border-b-0"
            >
              <span>{{ row.label }}</span>
              <span class="text-right font-semibold" :class="TONE[row.tone]">{{ row.value }}</span>
            </li>
          </ul>
          <svg v-else class="hidden w-full lg:block" viewBox="0 0 200 130" role="img" :aria-label="t('features.tables.label')">
            <rect x="1" y="1" width="198" height="128" rx="10" fill="none" class="stroke-line-strong" />
            <g v-for="(tb, k) in TABLES" :key="k">
              <circle :cx="tb.x" :cy="tb.y" r="20" :class="tb.full ? 'fill-rose-200 stroke-rose-600' : 'fill-white stroke-ink-400'" stroke-width="1.5" />
              <circle v-for="s in 6" :key="s" :cx="tb.x + 27 * Math.cos((s * Math.PI) / 3)" :cy="tb.y + 27 * Math.sin((s * Math.PI) / 3)" r="3.2" :class="tb.full || s < 4 ? 'fill-rose-600' : 'fill-ink-300'" />
            </g>
          </svg>
          <p class="mt-3 text-sm font-semibold text-gold-700">{{ t(`features.${col.tier}`) }}</p>
        </article>
      </div>

      <p data-reveal class="mt-8 rounded-2xl bg-cream-100 px-5 py-4 text-[1.0625rem] text-pretty">
        <strong class="font-semibold">{{ t('features.collab.lead') }}</strong>
        {{ t('features.collab.text') }}
        <span class="font-semibold text-gold-700">{{ t('features.tierFull') }}</span>
      </p>
    </div>
  </section>
</template>
