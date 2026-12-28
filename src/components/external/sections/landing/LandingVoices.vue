<script setup>
import { useI18n } from 'vue-i18n'

/**
 * Testimonials. Built and tested but NOT rendered today (see config/landing.js): it only draws real quotes it is given,
 * so an empty list renders nothing and there is never a placeholder or invented quote on the page.
 */
defineProps({
  /** @type {import('vue').PropType<{ quote: string, name: string, place?: string }[]>} */
  items: { type: Array, default: () => [] }
})

const { t } = useI18n()
</script>

<template>
  <section v-if="items.length" class="bg-cream-100 py-12 sm:py-16" aria-labelledby="voices-title">
    <div class="mx-auto max-w-6xl px-5 sm:px-8">
      <h2 id="voices-title" class="font-heading text-[1.9rem] leading-[1.1] text-ink-900 sm:text-4xl">{{ t('voices.title') }}</h2>
      <ul class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="(item, i) in items" :key="i" class="rounded-3xl border border-line-strong bg-white p-6">
          <blockquote class="font-heading text-xl leading-snug text-ink-900">“{{ item.quote }}”</blockquote>
          <p class="mt-4 font-semibold text-ink-900">{{ item.name }}</p>
          <p v-if="item.place" class="text-sm text-ink-500">{{ item.place }}</p>
        </li>
      </ul>
    </div>
  </section>
</template>
