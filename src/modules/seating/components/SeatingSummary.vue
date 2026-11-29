<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  /** `summary` of the board. */
  summary: { type: Object, default: null }
})
const { t } = useI18n()

const total = computed(() => Number(props.summary?.total_people) || 0)
const seated = computed(() => Number(props.summary?.seated) || 0)
const percent = computed(() => (total.value ? Math.min(100, Math.round((seated.value / total.value) * 100)) : 0))
</script>

<template>
  <div v-if="summary" data-testid="seating-summary">
    <p v-if="total === 0" class="text-base text-ink-700">{{ t('app.seating.summary.empty') }}</p>
    <p v-else class="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-base sm:gap-x-2 text-ink-700">
      <span class="font-semibold text-ink-900">{{ t('app.seating.summary.seated', { count: seated, total }, seated) }}</span>
      <template v-if="summary.free_seats >= 0">
        <span class="max-sm:hidden" aria-hidden="true">·</span>
        <span>{{ t('app.seating.summary.free', { count: summary.free_seats }, summary.free_seats) }}</span>
      </template>
      <span class="max-sm:hidden" aria-hidden="true">·</span>
      <span v-if="summary.unseated > 0" class="font-medium text-ink-900">{{ t('app.seating.summary.toSeat', { count: summary.unseated }, summary.unseated) }}</span>
      <span v-else class="font-medium text-success-700">{{ t('app.seating.summary.allSeated') }}</span>
      <template v-if="summary.not_attending > 0">
        <span class="max-sm:hidden" aria-hidden="true">·</span>
        <span>{{ t('app.seating.summary.notAttending', { count: summary.not_attending }, summary.not_attending) }}</span>
      </template>
    </p>
    <div
      v-if="total > 0"
      class="mt-2 h-2 overflow-hidden rounded-full bg-cream-200"
      role="progressbar"
      :aria-valuenow="percent"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="t('app.seating.summary.progress')"
    >
      <span class="block h-full rounded-full bg-rose-600 transition-[width] duration-300 ease-out" :style="{ width: percent + '%' }"></span>
    </div>
  </div>
</template>
