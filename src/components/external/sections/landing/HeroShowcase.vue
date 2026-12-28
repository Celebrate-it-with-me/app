<script setup>
import { useI18n } from 'vue-i18n'
import PhoneFrame from './PhoneFrame.vue'
import portrait640 from '@/assets/images/brand/quince-garden-portrait-640.webp'
import portrait1400 from '@/assets/images/brand/quince-garden-portrait.webp'
import tiara480 from '@/assets/images/brand/tiara-blush-roses-480.webp'

/**
 * The hero's picture side: a full-bleed photo that fills its box (any photo works, the crop is set with object-position),
 * and from lg up a sample invitation in a phone and the "next step" card overlapping it. Phones keep the photo only;
 * the next-step card is repeated under the copy there (see LandingHero).
 */
const { t } = useI18n()
</script>

<template>
  <div class="relative h-full min-h-[19rem] w-full lg:min-h-[49rem]">
    <img
      :srcset="`${portrait640} 640w, ${portrait1400} 933w`"
      sizes="(min-width: 1024px) 52vw, 100vw"
      :src="portrait640"
      width="640"
      height="960"
      fetchpriority="high"
      decoding="async"
      :alt="t('hero.photoAlt')"
      class="absolute inset-0 h-full w-full object-cover object-[50%_0%] lg:object-[50%_8%]"
    />

    <PhoneFrame
      :label="t('hero.phoneLabel')"
      class="absolute bottom-11 left-[-7rem] z-10 hidden w-[14.75rem] lg:block"
    >
      <img :src="tiara480" alt="" width="480" height="600" decoding="async" loading="lazy" class="block h-[9.4rem] w-full object-cover object-[30%_60%]" />
      <div class="px-3.5 pb-5 pt-4 text-center">
        <p class="text-xs font-semibold uppercase tracking-[0.2em] text-rose-700">{{ t('mock.eyebrow') }}</p>
        <p class="font-heading text-[2.35rem] leading-[1.1] text-ink-900">{{ t('mock.name') }}</p>
        <span class="mx-auto my-3 block h-px w-10 bg-gold-500" />
        <p class="text-[0.8rem] leading-normal text-ink-700">{{ t('mock.date') }}<br />{{ t('mock.place') }}</p>
        <p class="mt-4 font-heading text-[1.05rem] text-ink-900">{{ t('mock.question') }}</p>
        <p class="mt-2.5 rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white">{{ t('mock.yes') }}</p>
        <p class="mt-2 rounded-xl border border-line-strong py-2 text-sm font-semibold text-ink-700">{{ t('mock.no') }}</p>
      </div>
    </PhoneFrame>

    <div class="absolute bottom-11 right-10 z-10 hidden w-[16.75rem] rounded-[1.1rem] bg-white px-5 py-[1.1rem] shadow-[0_18px_40px_rgba(43,20,24,0.28)] lg:block">
      <p class="text-[0.8rem] font-semibold text-gold-700">{{ t('hero.next.label') }}</p>
      <p class="mt-1 font-heading text-[1.3rem] leading-tight text-ink-900">{{ t('hero.next.task') }}</p>
      <p class="mt-2 text-sm text-ink-500">{{ t('hero.next.progress') }}</p>
      <div class="mt-2.5 h-1.5 rounded-full bg-gold-100" aria-hidden="true">
        <div class="h-1.5 w-[40%] rounded-full bg-rose-600" />
      </div>
    </div>
  </div>
</template>
