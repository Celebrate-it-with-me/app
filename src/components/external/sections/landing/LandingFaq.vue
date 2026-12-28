<script setup>
import { useI18n } from 'vue-i18n'
import { ChevronDown } from 'lucide-vue-next'
import { SUPPORT_EMAIL } from '@/config/brand'

/** The first four answers (people per plan, refund, validity, date change) are what stops a mom from paying: open by default. */
const OPEN_BY_DEFAULT = 4

const { t, tm } = useI18n()
</script>

<template>
  <section id="preguntas" class="scroll-mt-16 bg-cream-100 py-14 sm:py-20 lg:py-24">
    <div class="mx-auto grid max-w-6xl gap-8 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] lg:gap-16">
      <div>
        <h2 class="font-heading text-[2.05rem] leading-[1.08] tracking-[-0.01em] text-ink-900 sm:text-[2.5rem] text-balance">
          {{ t('faq.title') }}
        </h2>
        <i18n-t keypath="faq.contact" tag="p" class="mt-4 text-base text-ink-500 text-pretty">
          <template #email>
            <a
              :href="`mailto:${SUPPORT_EMAIL}`"
              class="inline-flex min-h-11 items-center font-semibold text-rose-700 underline underline-offset-4 hover:text-rose-800"
            >{{ SUPPORT_EMAIL }}</a>
          </template>
        </i18n-t>
      </div>

      <div class="border-t border-line-strong">
        <details
          v-for="(item, i) in tm('faq.items')"
          :key="i"
          class="group border-b border-line-strong"
          :open="i < OPEN_BY_DEFAULT"
        >
          <summary
            class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold leading-snug text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 [&::-webkit-details-marker]:hidden"
          >
            {{ item.q }}
            <ChevronDown class="h-5 w-5 shrink-0 text-ink-500 transition-transform duration-200 ease-out group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
          </summary>
          <p class="ui-details-body max-w-[40em] pb-5 text-base text-ink-500 text-pretty">{{ item.a }}</p>
        </details>
      </div>
    </div>
  </section>
</template>
