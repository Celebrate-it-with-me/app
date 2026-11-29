<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { LayoutGrid, Plus, TriangleAlert } from 'lucide-vue-next'
import { UiButton, UiEmptyState, UiSkeleton } from '@/ui'
import SeatingTableCard from '@/modules/seating/components/SeatingTableCard.vue'

defineProps({
  tables: { type: Array, default: () => [] },
  selectedId: { type: [Number, String], default: null },
  /** (table) => 'fits' | 'nofit' | null */
  stateOf: { type: Function, default: () => null },
  overId: { type: [Number, String], default: null },
  canEdit: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  failed: { type: Boolean, default: false },
  highlightIds: { type: Object, default: () => new Set() },
  /** (table) => bool: tables with nothing to review are dimmed while the review is open. */
  dimmedOf: { type: Function, default: () => false }
})
const emit = defineEmits(['activate', 'edit', 'clear', 'delete', 'create', 'retry'])
const { t } = useI18n()

const active = ref(0)
const root = ref(null)

/** Arrows, Home and End move the focus between tables (one tab stop for the whole plan). */
function onKeydown(event) {
  const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
  const buttons = [...root.value.querySelectorAll('[data-table-btn]')]
  if (!buttons.length) return
  let next = null
  if (event.key in keys) next = Math.min(buttons.length - 1, Math.max(0, active.value + keys[event.key]))
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = buttons.length - 1
  if (next === null) return
  event.preventDefault()
  active.value = next
  buttons[next].focus()
}
</script>

<template>
  <div v-if="loading" class="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] lg:grid-cols-[repeat(auto-fill,minmax(160px,1fr))] xl:grid-cols-[repeat(auto-fill,minmax(220px,1fr))]" aria-busy="true">
    <UiSkeleton v-for="n in 4" :key="n" height="15rem" />
  </div>

  <UiEmptyState v-else-if="failed" :title="t('app.seating.plan.errorTitle')" :description="t('app.seating.plan.errorText')">
    <template #icon><TriangleAlert class="h-6 w-6" aria-hidden="true" /></template>
    <UiButton variant="secondary" @click="emit('retry')">{{ t('app.seating.retry') }}</UiButton>
  </UiEmptyState>

  <UiEmptyState v-else-if="tables.length === 0" :title="t('app.seating.plan.emptyTitle')" :description="t('app.seating.plan.emptyText')">
    <template #icon><LayoutGrid class="h-6 w-6" aria-hidden="true" /></template>
    <UiButton v-if="canEdit" @click="emit('create')">
      <Plus class="h-4 w-4" aria-hidden="true" />
      {{ t('app.seating.newTable') }}
    </UiButton>
  </UiEmptyState>

  <ul
    v-else
    ref="root"
    class="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] lg:grid-cols-[repeat(auto-fill,minmax(160px,1fr))] xl:grid-cols-[repeat(auto-fill,minmax(220px,1fr))]"
    :aria-label="t('app.seating.plan.label')"
    data-testid="seating-plan"
    @keydown="onKeydown"
  >
    <li v-for="(table, index) in tables" :key="table.id" class="flex">
      <SeatingTableCard
        class="w-full"
        :table="table"
        :selected="selectedId === table.id"
        :state="stateOf(table)"
        :over="overId === table.id"
        :can-edit="canEdit"
        :tabindex="index === active ? 0 : -1"
        :dimmed="dimmedOf(table)"
        :highlight-ids="highlightIds"
        @activate="emit('activate', table, $event)"
        @focus="active = index"
        @edit="emit('edit', $event)"
        @clear="emit('clear', $event)"
        @delete="emit('delete', $event)"
      />
    </li>
    <li v-if="canEdit" class="flex">
      <button
        type="button"
        class="flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong bg-cream-100 p-4 text-base font-medium text-ink-700 outline-none transition-colors hover:bg-cream-200 focus-visible:ring-2 focus-visible:ring-rose-600"
        @click="emit('create')"
      >
        <Plus class="h-6 w-6" aria-hidden="true" />
        {{ t('app.seating.newTable') }}
      </button>
    </li>
  </ul>
</template>
