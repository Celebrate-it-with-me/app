<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { CheckCircle2, Link2 } from 'lucide-vue-next'
import { UiButton, UiEmptyState } from '@/ui'

const props = defineProps({
  splitParties: { type: Array, default: () => [] },
  /** `not_attending` entries that still hold a chair. */
  declinedSeated: { type: Array, default: () => [] },
  guests: { type: Object, default: () => new Map() },
  tableById: { type: Function, default: () => undefined },
  canEdit: { type: Boolean, default: false },
  busy: { type: Boolean, default: false }
})
const emit = defineEmits(['reunite', 'remove', 'highlight'])
const { t } = useI18n()

const nameOf = id => props.guests.get(id)?.name || ''
const tableName = id => props.tableById(id)?.name || ''
const rows = computed(() =>
  props.splitParties.map(p => ({
    ...p,
    where: p.tables.map(x => ({ id: x.table_id, table: tableName(x.table_id), names: x.guest_ids.map(nameOf).join(', ') })),
    others: (p.reunite_options || []).filter(o => o.fits && o.table_id !== p.suggested_table_id)
  }))
)
</script>

<template>
  <div data-testid="seating-review">
    <section aria-labelledby="review-split">
      <h3 id="review-split" class="font-heading text-lg text-ink-900">{{ t('app.seating.review.splitTitle') }}</h3>
      <p class="mt-1 text-sm text-ink-500">{{ t('app.seating.review.splitText') }}</p>
      <UiEmptyState v-if="!rows.length" compact class="mt-2" :title="t('app.seating.review.noneTitle')" :description="t('app.seating.review.noneText')">
        <template #icon><CheckCircle2 class="h-6 w-6" aria-hidden="true" /></template>
      </UiEmptyState>
      <ul v-else class="mt-3 space-y-3">
        <li
          v-for="row in rows"
          :key="row.party_id"
          class="rounded-xl border border-line bg-white p-3"
          data-split-party
          @mouseenter="emit('highlight', row)"
          @mouseleave="emit('highlight', null)"
          @focusin="emit('highlight', row)"
          @focusout="emit('highlight', null)"
        >
          <p class="[overflow-wrap:normal] text-base font-medium text-ink-900">{{ t('app.seating.review.party', { name: row.label }) }}</p>
          <ul class="mt-1 space-y-0.5 text-sm text-ink-700">
            <li v-for="w in row.where" :key="w.id" class="[overflow-wrap:normal]"><span class="font-medium">{{ w.table }}:</span> {{ w.names }}</li>
          </ul>
          <template v-if="canEdit">
            <UiButton
              v-if="row.suggested_table_id"
              class="mt-3"
              block
              variant="secondary"
              :disabled="busy"
              @click="emit('reunite', row, row.suggested_table_id)"
            >
              <Link2 class="h-4 w-4" aria-hidden="true" />
              {{ t('app.seating.review.reuniteIn', { table: tableName(row.suggested_table_id) }) }}
            </UiButton>
            <p v-else class="mt-2 rounded-lg bg-cream-100 p-2 text-sm text-ink-700" data-testid="no-fit">{{ t('app.seating.review.noneFits', { count: row.guest_ids.length }, row.guest_ids.length) }}</p>
            <div v-if="row.others.length" class="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-700">
              <span>{{ t('app.seating.review.orIn') }}</span>
              <button
                v-for="o in row.others"
                :key="o.table_id"
                type="button"
                class="relative hit-44 rounded-full border border-line-strong px-3 py-1 font-medium outline-none hover:bg-cream-100 focus-visible:ring-2 focus-visible:ring-rose-600 disabled:opacity-50"
                :disabled="busy"
                @click="emit('reunite', row, o.table_id)"
              >{{ tableName(o.table_id) }}</button>
            </div>
          </template>
        </li>
      </ul>
    </section>

    <section v-if="declinedSeated.length" class="mt-6" aria-labelledby="review-declined">
      <h3 id="review-declined" class="font-heading text-lg text-ink-900">{{ t('app.seating.review.declinedTitle') }}</h3>
      <ul class="mt-2 divide-y divide-line rounded-xl border border-line bg-white">
        <li v-for="p in declinedSeated" :key="p.guest_id" class="flex items-center gap-2 p-3">
          <span class="min-w-0 flex-1 [overflow-wrap:normal] text-base text-ink-900">
            {{ p.name }}
            <span class="block text-sm text-ink-500">{{ tableName(p.table_id) }}</span>
          </span>
          <UiButton v-if="canEdit" size="sm" variant="secondary" :disabled="busy" @click="emit('remove', p)">{{ t('app.seating.alerts.removeFromTable') }}</UiButton>
        </li>
      </ul>
    </section>
  </div>
</template>
