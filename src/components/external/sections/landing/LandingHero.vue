<script setup>
import { useI18n } from 'vue-i18n'
import { UiButton } from '@/ui'
import { DEMO_INVITATION_PATH } from '@/config/brand'
import HeroShowcase from './HeroShowcase.vue'

/**
 * Hero. Phones: photo first (full-bleed, 19 rem), then the promise and the one primary button.
 * lg+: copy left, full-bleed photo right with the phone and the next-step card overlapping it.
 * Speaks to both of them: she picks the design, mom keeps the party in order.
 */
const { t } = useI18n()
</script>

<template>
  <section class="bg-cream-100">
    <div class="grid lg:min-h-[49rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)]">
      <div class="order-2 px-5 pb-9 pt-7 sm:px-8 lg:order-1 lg:self-center lg:py-20 lg:pl-[max(2rem,calc((100%-35rem)/2))] lg:pr-[9.5rem]">
        <h1 class="font-heading text-[2.45rem] leading-[1.04] tracking-[-0.015em] text-ink-900 sm:text-[3rem] lg:text-[3.6rem] text-balance">
          {{ t('hero.title') }}
        </h1>
        <p class="mt-4 max-w-[32em] text-lg text-ink-500 text-pretty">{{ t('hero.subtitle') }}</p>
        <div class="mt-6 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
          <UiButton size="lg" to="/sign-up?code=LANZAMIENTO79" class="w-full sm:w-auto" data-primary-cta>
            {{ t('hero.cta') }}
          </UiButton>
          <UiButton variant="link" :to="DEMO_INVITATION_PATH" class="min-h-11 justify-center font-semibold text-rose-700">
            {{ t('hero.secondary') }}
          </UiButton>
        </div>
        <p class="mt-2.5 text-[0.95rem] text-ink-500">{{ t('hero.trust') }}</p>

        <!-- Phones: the next step lives here, under the copy; lg+ draws it over the photo. -->
        <div class="mt-6 border-t border-line pt-4 lg:hidden">
          <p class="text-sm font-semibold text-gold-700">{{ t('hero.next.label') }}</p>
          <p class="mt-0.5 font-heading text-[1.4rem] leading-tight text-ink-900">{{ t('hero.next.task') }}</p>
          <p class="mt-1 text-[0.95rem] text-ink-500">{{ t('hero.next.progress') }}</p>
        </div>
      </div>

      <div class="relative order-1 h-[19rem] lg:order-2 lg:h-auto">
        <HeroShowcase />
      </div>
    </div>
  </section>
</template>
