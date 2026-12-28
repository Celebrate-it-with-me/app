<script setup>
import { useI18n } from 'vue-i18n'
import { useReveal } from '@/composables/useReveal'
import { UiBadge } from '@/ui'
import family480 from '@/assets/images/brand/quince-family-golden-hour-480.webp'
import family800 from '@/assets/images/brand/quince-family-golden-hour-800.webp'
import family1120 from '@/assets/images/brand/quince-family-golden-hour.webp'

/**
 * Three steps, done together: a full-bleed family photo and the steps by person (she / you). Step 3 is honest: today
 * the organizer shares each link from her own WhatsApp; Quinvite sending it is "coming soon".
 */
const { t, tm } = useI18n()
const { root } = useReveal()
</script>

<template>
  <section id="como-funciona" ref="root" class="scroll-mt-16 bg-cream-100">
    <div class="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <img
        :srcset="`${family480} 480w, ${family800} 640w, ${family1120} 1120w`"
        sizes="(min-width: 1024px) 48vw, 100vw"
        :src="family800"
        width="640"
        height="800"
        loading="lazy"
        decoding="async"
        :alt="t('how.photoAlt')"
        class="block h-[16.9rem] w-full object-cover object-[50%_22%] lg:h-full lg:min-h-[45rem]"
      />
      <div class="px-5 pb-11 pt-10 sm:px-8 lg:py-[4.75rem] lg:pl-[4.5rem] lg:pr-[max(2rem,calc((100vw-71.25rem)/2))]">
        <h2 class="font-heading text-[2.05rem] leading-[1.08] tracking-[-0.01em] text-ink-900 sm:text-5xl lg:text-[2.75rem] text-balance">
          {{ t('how.title') }}
        </h2>
        <ol class="mt-6">
          <li
            v-for="(step, i) in tm('how.steps')"
            :key="i"
            data-reveal
            :style="{ '--i': i }"
            class="grid grid-cols-[2.9rem_minmax(0,1fr)] border-t border-line-strong py-5"
          >
            <span class="font-heading text-[2.5rem] leading-none text-gold-700 tabular-nums" aria-hidden="true">{{ i + 1 }}</span>
            <div>
              <h3 class="text-xl font-semibold leading-snug text-ink-900">{{ step.title }}</h3>
              <p class="mt-1 text-base text-ink-500 text-pretty">{{ step.text }}</p>
              <template v-if="i === 2">
                <p class="mt-3.5 max-w-[24em] rounded-[1rem_1rem_1rem_0.25rem] bg-success-50 px-4 py-3 text-base leading-snug text-ink-900">
                  {{ t('how.message') }}
                  <span class="text-info-700 underline">{{ t('how.messageLink') }}</span>
                </p>
                <p class="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-base text-ink-700">
                  <UiBadge tone="gold" size="sm">{{ t('how.soon') }}</UiBadge>
                  <span>{{ t('how.soonText') }}</span>
                </p>
              </template>
            </div>
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>
