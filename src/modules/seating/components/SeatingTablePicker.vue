<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiBadge, UiEmptyState } from '@/ui'
import SeatingTableSvg from '@/modules/seating/components/SeatingTableSvg.vue'
import { freeSeats } from '@/modules/seating/utils/board'

const props = defineProps({
  tables: { type: Array, default: () => [] },
  /** Seats the people need together. */
  need: { type: Number, default: 1 },
  /** The table the server suggests (`suggested_table_id`), marked "Sugerida". */
  suggestedId: { type: [Number, String], default: null },
  excludeId: { type: [Number, String], default: null },
  busy: { type: Boolean, default: false }
})
const emit = defineEmits(['pick'])
const { t } = useI18n()

const rows = computed(() =>
  props.tables
    .filter(table => table.id !== props.excludeId)
    .map(table => ({ table, free: freeSeats(table), fits: freeSeats(table) >= props.need }))
    .sort((a, b) => {
      if (a.table.id === props.suggestedId && a.fits) return -1
      if (b.table.id === props.suggestedId && b.fits) return 1
      return Number(b.fits) - Number(a.fits)
    })
)
</script>

<template>
  <UiEmptyState v-if="!rows.length" compact :title="t('app.seating.sheet.noTablesTitle')" :description="t('app.seating.sheet.noTablesText')" />
  <ul v-else class="space-y-2" :aria-label="t('app.seating.sheet.listLabel')">
    <li v-for="{ table, free, fits } in rows" :key="table.id">
      <button
        type="button"
        class="flex min-h-16 w-full items-center gap-3 rounded-xl border bg-white px-3 py-2 text-left outline-none transition-colors hover:bg-cream-100 focus-visible:ring-2 focus-visible:ring-rose-600 disabled:cursor-not-allowed disabled:bg-cream-100 disabled:text-ink-500"
        :class="table.id === suggestedId && fits ? 'border-rose-600 ring-1 ring-rose-600' : 'border-line'"
        :disabled="!fits || busy"
        :data-picker-table="table.id"
        @click="emit('pick', table)"
      >
        <SeatingTableSvg :table="table" size="sm" />
        <span class="min-w-0 flex-1">
          <span class="block [overflow-wrap:normal] text-base font-medium text-ink-900">{{ table.name }}</span>
          <span class="block text-sm text-ink-700">
            <template v-if="free === 0">{{ t('app.seating.sheet.full') }}</template>
            <template v-else-if="fits">{{ t('app.seating.sheet.fits', { count: free }, free) }}</template>
            <template v-else>{{ t('app.seating.sheet.noFit', { count: free }, free) }}</template>
          </span>
        </span>
        <UiBadge v-if="table.id === suggestedId && fits" size="sm" tone="rose">{{ t('app.seating.sheet.suggested') }}</UiBadge>
      </button>
    </li>
  </ul>
</template>
