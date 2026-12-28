<script setup>
import { useI18n } from 'vue-i18n'
import PhoneFrame from './PhoneFrame.vue'
import { useReveal } from '@/composables/useReveal'
import clasica from '@/assets/images/landing/template-clasica.webp'
import miami from '@/assets/images/landing/template-miami-nights.webp'

/**
 * Designs: the quinceañera's moment. A full-bleed rose field, spoken to her in "tu", with the two real templates
 * (screenshots of the actual invitation) inside phones. Phones: a swipeable row; lg+: copy left, phones right.
 */
const { t, tm } = useI18n()
const { root } = useReveal()
const SHOTS = { clasica, miami }
</script>

<template>
  <section id="disenos" ref="root" class="scroll-mt-16 bg-rose-100 py-14 text-ink-900 sm:py-20 lg:py-24">
    <div class="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[minmax(0,1fr)_36.25rem] lg:gap-[4.5rem] lg:px-8">
      <div class="px-5 sm:px-8 lg:px-0">
        <h2 class="font-heading text-[2.05rem] leading-[1.08] tracking-[-0.01em] sm:text-5xl lg:text-[2.75rem] text-balance">
          {{ t('designs.title') }}
        </h2>
        <p class="mt-4 max-w-[30em] text-lg text-rose-900 text-pretty">{{ t('designs.subtitle') }}</p>
        <ul class="mt-6 border-t border-rose-200">
          <li v-for="(point, i) in tm('designs.points')" :key="i" class="border-b border-rose-200 py-3 text-base">
            <strong class="font-semibold">{{ point.lead }}</strong>{{ point.rest }}
          </li>
        </ul>
      </div>

      <ul
        class="flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-5 [scrollbar-width:none] sm:px-8 lg:gap-11 lg:overflow-visible lg:px-0 lg:pb-0"
        tabindex="0"
        role="group"
        :aria-label="t('designs.groupLabel')"
      >
        <li
          v-for="(item, i) in tm('designs.items')"
          :key="item.key"
          data-reveal
          :style="{ '--i': i }"
          class="w-[16.75rem] shrink-0 snap-center"
          :class="i === 1 ? 'lg:mt-14' : ''"
        >
          <PhoneFrame :label="item.alt">
            <img :src="SHOTS[item.key]" alt="" width="720" height="1280" loading="lazy" decoding="async" class="block aspect-[9/16] w-full object-cover object-top" />
          </PhoneFrame>
          <div class="mt-4 flex items-baseline justify-between gap-3">
            <h3 class="font-heading text-2xl">{{ item.name }}</h3>
            <span class="text-[0.95rem] font-semibold text-rose-800">{{ item.plan }}</span>
          </div>
          <p class="mt-0.5 text-[0.95rem] text-rose-900">{{ item.text }}</p>
        </li>
      </ul>
    </div>
  </section>
</template>
