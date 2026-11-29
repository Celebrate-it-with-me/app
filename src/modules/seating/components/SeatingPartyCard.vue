<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Lightbulb, X } from 'lucide-vue-next'
import { UiAvatar, UiBadge, UiButton } from '@/ui'
import { partyNames } from '@/modules/seating/utils/board'

const props = defineProps({
  party: { type: Object, required: true },
  selected: { type: Boolean, default: false },
  /** Phones: no selecting or dragging; a "Sentar" button opens the table list. */
  mobile: { type: Boolean, default: false },
  canEdit: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  /** Map guest_id -> { name }, to name the people the hints talk about. */
  guests: { type: Object, default: () => new Map() },
  /** (tableId) => table | undefined */
  tableById: { type: Function, default: () => undefined }
})
const emit = defineEmits(['toggle', 'seat', 'press', 'view-table', 'remove-guest', 'cancel'])
const { t } = useI18n()

const names = computed(() => partyNames(props.party))
const avatars = computed(() => (props.party.members || []).filter(m => m.rsvp !== 'not-attending').slice(0, 3))
const summary = computed(() => props.party.rsvp_summary || {})
const label = computed(() => names.value.shown.join(' + ') + (names.value.more ? ` + ${names.value.more}` : ''))
const nameOf = id => props.guests.get(id)?.name || ''
const tableName = id => props.tableById(id)?.name || ''
const tableIsFull = id => (props.tableById(id)?.free ?? 1) === 0

const hints = computed(() =>
  (props.party.hints || []).map(h => ({
    ...h,
    text:
      h.code === 'party_member_seated_table_full'
        ? t('app.seating.party.hintSeatedFull', { name: nameOf(h.guest_id), table: tableName(h.table_id) }) +
          (tableIsFull(h.table_id) ? ' ' + t('app.seating.party.tableIsFull') : '')
        : t('app.seating.party.hintFreeByRemoving', { name: nameOf(h.guest_id), table: tableName(h.table_id) })
  }))
)
</script>

<template>
  <article
    class="rounded-xl border bg-white transition-colors"
    :class="selected ? 'border-rose-600 ring-1 ring-rose-600' : 'border-line'"
    data-party-card
    :data-party-id="party.party_id"
  >
    <component
      :is="mobile ? 'div' : 'button'"
      :type="mobile ? undefined : 'button'"
      class="flex w-full select-none items-start gap-3 rounded-xl p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
      :class="!mobile && canEdit && 'cursor-grab active:cursor-grabbing'"
      :aria-pressed="mobile ? undefined : selected"
      :disabled="!mobile && (!canEdit || busy) ? true : undefined"
      data-party-btn
      @click="!mobile && emit('toggle', party)"
      @pointerdown="!mobile && emit('press', $event, party)"
    >
      <span class="flex -space-x-2" aria-hidden="true">
        <UiAvatar v-for="m in avatars" :key="m.guest_id" :name="m.name" size="sm" class="ring-2 ring-white" />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block [overflow-wrap:normal] text-base font-medium text-ink-900" :title="names.all.join(', ')">{{ label }}</span>
        <span class="mt-1 flex flex-wrap items-center gap-1.5">
          <UiBadge size="sm" tone="neutral">{{ t('app.seating.party.together', { count: party.size }, party.size) }}</UiBadge>
          <UiBadge v-if="summary.attending" size="sm" tone="success">{{ t('app.seating.party.attending', { count: summary.attending }, summary.attending) }}</UiBadge>
          <UiBadge v-if="summary.pending" size="sm" tone="warning">{{ t('app.seating.party.pending', { count: summary.pending }, summary.pending) }}</UiBadge>
        </span>
      </span>
    </component>

    <p v-if="selected && !mobile" class="mx-3 mb-3 flex items-center justify-between gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800" role="status">
      <span>{{ t('app.seating.party.pickTable') }}</span>
      <UiButton size="sm" variant="ghost" icon class="relative hit-44" :aria-label="t('app.seating.cancel')" @click="emit('cancel')">
        <X class="h-4 w-4" aria-hidden="true" />
      </UiButton>
    </p>

    <ul v-if="hints.length" class="mx-3 mb-3 space-y-2">
      <li v-for="h in hints" :key="h.code + h.guest_id" class="flex items-start gap-2 rounded-lg bg-gold-100 px-3 py-2 text-sm text-ink-900">
        <Lightbulb class="mt-0.5 h-4 w-4 shrink-0 text-gold-700" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="block [overflow-wrap:normal]">{{ h.text }}</span>
          <button
            v-if="h.code === 'party_member_seated_table_full'"
            type="button"
            class="relative hit-44 mt-1 font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
            @click="emit('view-table', h.table_id)"
          >{{ t('app.seating.party.viewTable') }}</button>
          <button
            v-else-if="canEdit"
            type="button"
            class="relative hit-44 mt-1 font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
            @click="emit('remove-guest', h.guest_id)"
          >{{ t('app.seating.alerts.removeFromTable') }}</button>
        </span>
      </li>
    </ul>

    <div v-if="mobile && canEdit" class="px-3 pb-3">
      <UiButton block variant="secondary" :disabled="busy" @click="emit('seat', party)">{{ t('app.seating.party.seat') }}</UiButton>
    </div>
  </article>
</template>
