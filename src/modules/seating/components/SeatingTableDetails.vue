<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowRightLeft, MapPin, TriangleAlert, Users, X } from 'lucide-vue-next'
import { UiAvatar, UiBadge, UiButton, UiEmptyState } from '@/ui'
import { isFull, freeSeats, partyOrder } from '@/modules/seating/utils/board'
import { rsvpTone } from '@/modules/seating/utils/seating'

const props = defineProps({
  table: { type: Object, default: null },
  canEdit: { type: Boolean, default: false },
  busy: { type: Boolean, default: false }
})
const emit = defineEmits(['remove-guest', 'move-guest'])
const { t } = useI18n()

const members = computed(() => partyOrder(props.table?.members))
const over = computed(() => props.table?.warnings?.find(w => w.type === 'over_capacity')?.params?.over || 0)
const splitText = member => member.party_split?.other_tables?.map(o => o.name).join(', ') || ''
</script>

<template>
  <UiEmptyState v-if="!table" compact :title="t('app.seating.details.noneTitle')" :description="t('app.seating.details.noneText')">
    <template #icon><Users class="h-6 w-6" aria-hidden="true" /></template>
  </UiEmptyState>

  <div v-else data-testid="table-details">
    <div class="flex flex-wrap items-center gap-2">
      <UiBadge size="sm" :tone="table.type === 'vip' ? 'gold' : 'neutral'">{{ t(`app.seating.type.${table.type || 'general'}`) }}</UiBadge>
      <UiBadge v-if="isFull(table)" size="sm" tone="success">{{ t('app.seating.table.full') }}</UiBadge>
      <span v-if="table.location" class="flex items-center gap-1 text-sm text-ink-500">
        <MapPin class="h-3.5 w-3.5" aria-hidden="true" />{{ t(`app.seating.location.${table.location}`) }}
      </span>
    </div>
    <p v-if="table.reserved_for" class="mt-2 text-sm text-ink-700">{{ t('app.seating.details.reservedFor', { who: table.reserved_for }) }}</p>
    <p class="mt-2 text-sm text-ink-500">
      {{ t('app.seating.details.seated', { taken: table.occupied, capacity: table.capacity }) }}
      <template v-if="freeSeats(table) > 0"> · {{ t('app.seating.details.left', { count: freeSeats(table) }, freeSeats(table)) }}</template>
    </p>
    <p v-if="over" class="mt-2 flex items-start gap-2 rounded-lg bg-warning-50 p-3 text-sm text-warning-700">
      <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{{ t('app.seating.table.warnOver', { count: over }, over) }}
    </p>

    <UiEmptyState v-if="!members.length" compact class="mt-3" :title="t('app.seating.details.emptyTitle')" :description="t('app.seating.details.emptyText')">
      <template #icon><Users class="h-6 w-6" aria-hidden="true" /></template>
    </UiEmptyState>

    <ul v-else class="mt-3 divide-y divide-line rounded-lg border border-line" :aria-label="t('app.seating.details.people')">
      <li v-for="m in members" :key="m.guest_id" class="flex items-center gap-2 p-3" :data-guest="m.guest_id">
        <UiAvatar :name="m.name" size="sm" />
        <div class="min-w-0 flex-1">
          <p class="[overflow-wrap:normal] text-base font-medium text-ink-900">{{ m.name }}</p>
          <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <UiBadge size="sm" :tone="rsvpTone(m.rsvp)">{{ t(`app.seating.rsvp.${m.rsvp || 'pending'}`) }}</UiBadge>
            <span v-if="m.is_companion" class="text-xs text-ink-500">{{ t('app.seating.guest.companion') }}</span>
          </div>
          <p v-if="m.party_split" class="mt-1 flex items-start gap-1 text-sm text-warning-700">
            <TriangleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{{ t('app.seating.chair.split', { tables: splitText(m) }) }}
          </p>
          <p v-if="m.rsvp === 'not-attending'" class="mt-1 text-sm text-danger-700">{{ t('app.seating.details.declinedNote') }}</p>
        </div>
        <template v-if="canEdit">
          <UiButton variant="ghost" size="sm" icon class="relative hit-44" :disabled="busy" :aria-label="t('app.seating.details.move', { name: m.name })" :title="t('app.seating.details.moveShort')" @click="emit('move-guest', m)">
            <ArrowRightLeft class="h-4 w-4" aria-hidden="true" />
          </UiButton>
          <UiButton variant="ghost" size="sm" icon class="relative hit-44" :disabled="busy" :aria-label="t('app.seating.details.remove', { name: m.name })" :title="t('app.seating.details.removeShort')" @click="emit('remove-guest', m)">
            <X class="h-4 w-4" aria-hidden="true" />
          </UiButton>
        </template>
      </li>
    </ul>
  </div>
</template>
