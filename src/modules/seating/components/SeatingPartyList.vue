<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown, PartyPopper } from 'lucide-vue-next'
import { UiEmptyState, UiInput } from '@/ui'
import SeatingPartyCard from '@/modules/seating/components/SeatingPartyCard.vue'

const props = defineProps({
  parties: { type: Array, default: () => [] },
  /** People waiting for a table (`summary.unseated`). */
  unseated: { type: Number, default: 0 },
  /** Declined and without a table (the ones with a table are in the alerts). */
  declined: { type: Array, default: () => [] },
  selectedId: { type: [Number, String], default: null },
  mobile: { type: Boolean, default: false },
  canEdit: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  guests: { type: Object, default: () => new Map() },
  tableById: { type: Function, default: () => undefined },
  hasTables: { type: Boolean, default: true }
})
const emit = defineEmits(['toggle', 'seat', 'press', 'view-table', 'remove-guest', 'cancel'])
const { t } = useI18n()

const SEARCH_FROM = 6
const search = ref('')
const showDeclined = ref(false)
const unseatedDeclined = computed(() => props.declined.filter(p => !p.seated))
const visible = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return props.parties
  return props.parties.filter(p => p.label.toLowerCase().includes(q) || p.members.some(m => m.name.toLowerCase().includes(q)))
})
</script>

<template>
  <div data-testid="party-list">
    <h2 class="font-heading text-xl text-ink-900">{{ t('app.seating.panel.toSeat', { count: unseated }, unseated) }}</h2>
    <p v-if="canEdit && parties.length && !mobile" class="mt-1 text-sm text-ink-500">{{ t('app.seating.panel.help') }}</p>

    <UiInput
      v-if="parties.length >= SEARCH_FROM"
      v-model="search"
      class="mt-3"
      type="search"
      :aria-label="t('app.seating.panel.searchLabel')"
      :placeholder="t('app.seating.panel.search')"
    />

    <UiEmptyState
      v-if="!parties.length"
      compact
      class="mt-3"
      :title="t('app.seating.panel.doneTitle')"
      :description="hasTables ? t('app.seating.panel.doneText') : t('app.seating.panel.noTablesText')"
    >
      <template #icon><PartyPopper class="h-6 w-6" aria-hidden="true" /></template>
    </UiEmptyState>

    <ul v-else class="mt-3 space-y-3">
      <li v-for="party in visible" :key="party.party_id">
        <SeatingPartyCard
          :party="party"
          :selected="selectedId === party.party_id"
          :mobile="mobile"
          :can-edit="canEdit && hasTables"
          :busy="busy"
          :guests="guests"
          :table-by-id="tableById"
          @toggle="emit('toggle', $event)"
          @seat="emit('seat', $event)"
          @press="(e, p) => emit('press', e, p)"
          @view-table="emit('view-table', $event)"
          @remove-guest="emit('remove-guest', $event)"
          @cancel="emit('cancel')"
        />
      </li>
      <li v-if="!visible.length" class="text-sm text-ink-500">{{ t('app.seating.panel.noMatch') }}</li>
    </ul>

    <div v-if="unseatedDeclined.length" class="mt-4 border-t border-line pt-3">
      <button
        type="button"
        class="relative hit-44 flex w-full items-center justify-between gap-2 rounded text-left text-sm font-medium text-ink-700 outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
        :aria-expanded="showDeclined"
        @click="showDeclined = !showDeclined"
      >
        {{ t('app.seating.panel.declined', { count: unseatedDeclined.length }) }}
        <ChevronDown class="h-4 w-4 transition-transform duration-150 ease-out" :class="showDeclined && 'rotate-180'" aria-hidden="true" />
      </button>
      <ul v-if="showDeclined" class="mt-1 space-y-1 text-sm text-ink-700">
        <li v-for="p in unseatedDeclined" :key="p.guest_id" class="[overflow-wrap:normal]">{{ p.name }}</li>
      </ul>
      <p class="mt-1 text-xs text-ink-500">{{ t('app.seating.panel.declinedNote') }}</p>
    </div>
  </div>
</template>
