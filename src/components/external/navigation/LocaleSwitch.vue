<script setup>
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { LOCALES, setLocale } from '@/locales/i18n'
import { routeTitle } from '@/router/authGuard'
import { cx } from '@/ui/utils'

const { locale, t } = useI18n()
const route = useRoute()

function change(code) {
  setLocale(code)
  document.title = routeTitle(route)
}
</script>

<template>
  <div
    class="inline-flex items-center rounded-full border border-line bg-white p-0.5 text-xs font-semibold"
    role="group"
    :aria-label="t('common.language')"
  >
    <button
      v-for="code in LOCALES"
      :key="code"
      type="button"
      :class="
        cx(
          'min-h-11 min-w-11 rounded-full px-3 uppercase transition-colors focus-visible:outline-2 focus-visible:outline-rose-400',
          locale === code ? 'bg-ink-900 text-white' : 'text-ink-500 hover:text-ink-900'
        )
      "
      :aria-pressed="locale === code"
      @click="change(code)"
    >
      {{ code }}
    </button>
  </div>
</template>
