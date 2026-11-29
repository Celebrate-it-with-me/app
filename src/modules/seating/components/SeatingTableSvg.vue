<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { VIEW, chairLayout, isFull, freeSeats } from '@/modules/seating/utils/board'

const props = defineProps({
  table: { type: Object, required: true },
  /** md: 118 px on phones, 190 px from 1024 (the plan). sm: a 56 px thumbnail for lists (no text inside, decorative). */
  size: { type: String, default: 'md' },
  /** guest_id values drawn with the strong halo (the "Revisar" review). */
  highlightIds: { type: Object, default: () => new Set() }
})
const { t } = useI18n()

const layout = computed(() => chairLayout(props.table))
const thumb = computed(() => props.size === 'sm')
const taken = computed(() => Number(props.table.occupied) || 0)
const full = computed(() => isFull(props.table))
const label = computed(() => {
  const warnings = props.table.warnings || []
  const count = type => warnings.find(w => w.type === type)?.guest_ids?.length || 0
  const parts = [
    t('app.seating.table.svgLabel', { name: props.table.name, taken: taken.value, capacity: props.table.capacity }),
    full.value ? t('app.seating.table.full') : t('app.seating.table.freeCount', { count: freeSeats(props.table) }, freeSeats(props.table))
  ]
  if (count('party_split')) parts.push(t('app.seating.table.warnSplit', { count: count('party_split') }, count('party_split')))
  if (count('not_attending')) parts.push(t('app.seating.table.warnNotAttending', { count: count('not_attending') }, count('not_attending')))
  return parts.join('. ')
})

const CHAIR = {
  free: 'fill-white stroke-ink-400',
  attending: 'fill-rose-600 stroke-rose-600',
  pending: 'fill-rose-100 stroke-rose-600',
  'not-attending': 'fill-danger-50 stroke-danger-500'
}
const TEXT = { attending: 'fill-white', pending: 'fill-rose-800', 'not-attending': 'fill-danger-700' }

/** The tooltip of a chair (mouse only; the accessible list of people is the table detail). */
function chairTitle(chair) {
  const m = chair.member
  if (!m) return t('app.seating.chair.free')
  const parts = [m.name]
  if (m.rsvp === 'pending') parts.push(t('app.seating.chair.pending'))
  if (m.rsvp === 'not-attending') parts.push(t('app.seating.chair.notAttending'))
  if (m.party_split?.other_tables?.length) {
    parts.push(t('app.seating.chair.split', { tables: m.party_split.other_tables.map(o => o.name).join(', ') }))
  }
  return parts.join(' · ')
}
const isLit = chair => !!chair.member && props.highlightIds.has(chair.member.guest_id)
</script>

<template>
  <svg
    :viewBox="`0 0 ${VIEW} ${VIEW}`"
    :role="thumb ? undefined : 'img'"
    :aria-label="thumb ? undefined : label"
    :aria-hidden="thumb ? 'true' : undefined"
    class="block h-auto"
    :class="thumb ? 'w-14' : 'w-full max-w-[118px] lg:max-w-[190px]'"
    data-testid="table-svg"
  >
    <circle :cx="VIEW / 2" :cy="VIEW / 2" :r="layout.discRadius" class="fill-cream-100 stroke-line" stroke-width="1.5" />
    <g v-for="chair in layout.chairs" :key="chair.index" :data-chair="chair.state" :data-split="chair.member?.party_split ? 'true' : undefined">
      <title v-if="!thumb">{{ chairTitle(chair) }}</title>
      <circle
        v-if="chair.member?.party_split"
        :cx="chair.x"
        :cy="chair.y"
        :r="chair.r + (isLit(chair) ? 4 : 3)"
        fill="none"
        :stroke-width="isLit(chair) ? 4 : 2.5"
        :class="isLit(chair) ? 'stroke-warning-700' : 'stroke-warning-500'"
        data-testid="split-ring"
      />
      <circle
        :cx="chair.x"
        :cy="chair.y"
        :r="chair.r"
        :class="CHAIR[chair.state]"
        :stroke-width="chair.state === 'free' ? 1.5 : 1"
        :stroke-dasharray="chair.state === 'free' ? '3 3' : undefined"
      />
      <text
        v-if="chair.showInitials && chair.member && !thumb"
        :x="chair.x"
        :y="chair.y"
        text-anchor="middle"
        dominant-baseline="central"
        font-size="12"
        font-weight="600"
        :class="[TEXT[chair.state], 'max-lg:hidden']"
        aria-hidden="true"
      >{{ chair.initials }}</text>
    </g>
    <template v-if="!thumb">
      <text :x="VIEW / 2" :y="VIEW / 2 - 4" text-anchor="middle" dominant-baseline="central" font-size="30" class="fill-ink-900 font-heading" aria-hidden="true">{{ taken }}/{{ table.capacity }}</text>
      <text :x="VIEW / 2" :y="VIEW / 2 + 22" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="600" :class="full ? 'fill-success-700' : 'fill-ink-500'" aria-hidden="true">
        {{ full ? t('app.seating.table.full') : t('app.seating.table.freeCount', { count: freeSeats(table) }, freeSeats(table)) }}
      </text>
    </template>
  </svg>
</template>
