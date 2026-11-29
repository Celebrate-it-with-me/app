<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { TriangleAlert } from 'lucide-vue-next'

const props = defineProps({
  /** `warnings_summary` of the board. */
  warnings: { type: Object, default: () => ({}) },
  /** `not_attending` of the board: people who declined (`seated` says who still holds a chair). */
  notAttending: { type: Array, default: () => [] },
  canEdit: { type: Boolean, default: false }
})
const emit = defineEmits(['review', 'remove'])
const { t } = useI18n()

const seatedDeclined = computed(() => props.notAttending.filter(p => p.seated))
const splitCount = computed(() => Number(props.warnings?.party_split) || 0)
const overCount = computed(() => Number(props.warnings?.over_capacity) || 0)
const chips = computed(() => seatedDeclined.value.length || splitCount.value || overCount.value)

const CHIP = 'flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-warning-50 px-3 py-2 text-sm text-warning-700'
const ACTION = 'relative hit-44 rounded px-1 font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-warning-700'
</script>

<template>
  <ul v-if="chips" class="flex flex-col gap-2" :aria-label="t('app.seating.alerts.label')" data-testid="seating-alerts">
    <li v-if="splitCount" :class="CHIP" data-alert="split">
      <TriangleAlert class="h-4 w-4 shrink-0" aria-hidden="true" />
      <span class="font-medium">{{ t('app.seating.alerts.split', { count: splitCount }, splitCount) }}</span>
      <button type="button" :class="ACTION" @click="emit('review')">{{ t('app.seating.alerts.review') }}</button>
    </li>
    <li v-if="seatedDeclined.length === 1" :class="CHIP" data-alert="declined">
      <TriangleAlert class="h-4 w-4 shrink-0" aria-hidden="true" />
      <span class="font-medium">{{ t('app.seating.alerts.declinedOne', { name: seatedDeclined[0].name }) }}</span>
      <button v-if="canEdit" type="button" :class="ACTION" @click="emit('remove', seatedDeclined[0])">{{ t('app.seating.alerts.removeFromTable') }}</button>
    </li>
    <li v-else-if="seatedDeclined.length > 1" :class="CHIP" data-alert="declined">
      <TriangleAlert class="h-4 w-4 shrink-0" aria-hidden="true" />
      <span class="font-medium">{{ t('app.seating.alerts.declinedMany', { count: seatedDeclined.length }, seatedDeclined.length) }}</span>
      <button type="button" :class="ACTION" @click="emit('review')">{{ t('app.seating.alerts.review') }}</button>
    </li>
    <li v-if="overCount" :class="CHIP" data-alert="over">
      <TriangleAlert class="h-4 w-4 shrink-0" aria-hidden="true" />
      <span class="font-medium">{{ t('app.seating.alerts.over', { count: overCount }, overCount) }}</span>
    </li>
  </ul>
</template>
