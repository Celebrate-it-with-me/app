<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Ellipsis, Eraser, Pencil, Trash2, TriangleAlert } from 'lucide-vue-next'
import { UiBadge, UiButton, UiDropdown } from '@/ui'
import SeatingTableSvg from '@/modules/seating/components/SeatingTableSvg.vue'
import { tableWarning, isFull } from '@/modules/seating/utils/board'

const props = defineProps({
  table: { type: Object, required: true },
  selected: { type: Boolean, default: false },
  /** 'fits' | 'nofit' while a party is being seated, else null. */
  state: { type: String, default: null },
  /** The table under the dragged party. */
  over: { type: Boolean, default: false },
  canEdit: { type: Boolean, default: false },
  tabindex: { type: Number, default: 0 },
  dimmed: { type: Boolean, default: false },
  highlightIds: { type: Object, default: () => new Set() }
})
const emit = defineEmits(['activate', 'edit', 'clear', 'delete', 'focus'])
const { t } = useI18n()

const split = computed(() => tableWarning(props.table, 'party_split'))
const away = computed(() => tableWarning(props.table, 'not_attending'))
const excess = computed(() => tableWarning(props.table, 'over_capacity'))
const full = computed(() => isFull(props.table))
const menu = computed(() => [
  { label: t('app.seating.table.edit'), icon: Pencil, onSelect: () => emit('edit', props.table) },
  { label: t('app.seating.table.clear'), icon: Eraser, disabled: !props.table.occupied, onSelect: () => emit('clear', props.table) },
  { label: t('app.seating.table.delete'), icon: Trash2, danger: true, separator: true, onSelect: () => emit('delete', props.table) }
])
const frame = computed(() => {
  if (props.over && props.state === 'fits') return 'border-success-500 bg-success-50 ring-2 ring-success-500'
  if (props.over) return 'border-danger-500 ring-2 ring-danger-500'
  if (props.state === 'fits') return 'border-success-500 ring-1 ring-success-500'
  if (props.selected) return 'border-rose-600 ring-1 ring-rose-600'
  return 'border-line'
})
</script>

<template>
  <article
    class="relative flex flex-col rounded-xl border bg-white transition-[opacity,box-shadow] duration-150 ease-out"
    :class="[frame, (state === 'nofit' || dimmed) && 'opacity-55']"
    :data-drop-table="table.id"
    :data-drop="over ? 'over' : state"
  >
    <div v-if="canEdit" class="absolute right-1 top-1 z-10">
      <UiDropdown :items="menu">
        <template #trigger>
          <UiButton variant="ghost" size="sm" icon class="relative hit-44" :aria-label="t('app.seating.table.menu', { name: table.name })">
            <Ellipsis class="h-5 w-5" aria-hidden="true" />
          </UiButton>
        </template>
      </UiDropdown>
    </div>

    <button
      type="button"
      data-table-btn
      class="flex min-h-11 w-full flex-col items-center rounded-xl px-1.5 pb-3 text-center lg:px-2 outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
      :class="canEdit ? 'pt-10' : 'pt-3'"
      :tabindex="tabindex"
      :aria-pressed="selected"
      @click="emit('activate', $event)"
      @focus="emit('focus')"
    >
      <SeatingTableSvg :table="table" :highlight-ids="highlightIds" />
      <span class="mt-2 block w-full [overflow-wrap:normal] text-base font-medium leading-snug text-ink-900">{{ table.name }}</span>
      <span class="mt-1 flex flex-wrap items-center justify-center gap-1.5">
        <UiBadge size="sm" :tone="table.type === 'vip' ? 'gold' : 'neutral'">{{ t(`app.seating.type.${table.type || 'general'}`) }}</UiBadge>
        <UiBadge v-if="state === 'fits'" size="sm" tone="success">{{ t('app.seating.table.fitsHere') }}</UiBadge>
        <UiBadge v-else-if="state === 'nofit'" size="sm" tone="neutral">{{ t('app.seating.table.noFit') }}</UiBadge>
        <UiBadge v-else-if="full" size="sm" tone="success">{{ t('app.seating.table.full') }}</UiBadge>
      </span>
      <span v-if="split || away || excess" class="mt-2 flex flex-col items-center gap-0.5 text-sm text-warning-700">
        <span v-if="split" class="flex items-start gap-1"><TriangleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{{ t('app.seating.table.warnSplit', { count: split.guest_ids.length }, split.guest_ids.length) }}</span>
        <span v-if="away" class="flex items-start gap-1"><TriangleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{{ t('app.seating.table.warnNotAttending', { count: away.guest_ids.length }, away.guest_ids.length) }}</span>
        <span v-if="excess" class="flex items-start gap-1"><TriangleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{{ t('app.seating.table.warnOver', { count: excess.params?.over ?? 0 }, excess.params?.over ?? 0) }}</span>
      </span>
    </button>
  </article>
</template>
