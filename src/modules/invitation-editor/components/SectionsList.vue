<script setup>
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowDown, ArrowUp, GripVertical, Lock } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { UiButton, UiSwitch } from '@/ui'
import { canMove, isClosingPinned, isFixedSection, moveRange, orderedSections, pick } from '../utils/editorFields'

const props = defineProps({
  sections: { type: Array, required: true },
  readOnly: { type: Boolean, default: false },
  busy: { type: Boolean, default: false }
})
// `move` is one step (arrows); `reorder` is a drop at a position (drag handle).
const emit = defineEmits(['toggle', 'move', 'reorder'])
const { t, locale } = useI18n()
const router = useRouter()

const name = section => pick(section.title, locale.value) || t(`invitationEditor.sections.types.${section.type}`)
const moduleLocked = section => section.moduleState === 'locked'
const unlock = () => router.push({ name: 'unlock', params: { module: 'full' } })
const toggleDisabled = section => props.readOnly || section.required || (moduleLocked(section) && !section.enabled)
const dragDisabled = computed(() => props.readOnly || props.busy)

const rows = ref({})
const handles = ref({})
const announcement = ref('')

// ---- Drag by the handle (pointer events: mouse and touch). Only transform moves while dragging; the drop saves once. ----
const drag = ref(null) // { type, from, to, dy, rowH, startY, min, max }

function onPointerDown(section, event) {
  if (dragDisabled.value || (event.button != null && event.button > 0)) return
  const range = moveRange(props.sections, section.type)
  const el = rows.value[section.type]
  if (!range || !el) return
  const from = orderedSections(props.sections).findIndex(s => s.type === section.type)
  event.currentTarget?.setPointerCapture?.(event.pointerId)
  drag.value = { type: section.type, from, to: from, dy: 0, rowH: el.getBoundingClientRect().height || 1, startY: event.clientY, min: range.min, max: range.max }
}

function onPointerMove(event) {
  const d = drag.value
  if (!d) return
  const lo = (d.min - d.from) * d.rowH
  const hi = (d.max - d.from) * d.rowH
  const dy = Math.min(hi, Math.max(lo, event.clientY - d.startY))
  drag.value = { ...d, dy, to: Math.min(d.max, Math.max(d.min, d.from + Math.round(dy / d.rowH))) }
}

function endDrag(commit) {
  const d = drag.value
  drag.value = null
  if (!d || !commit || d.to === d.from) return
  const section = props.sections.find(s => s.type === d.type)
  emit('reorder', d.type, d.to)
  announce(section, d.to + 1)
}

function onPointerUp() {
  endDrag(true)
}

function announce(section, position) {
  announcement.value = t('invitationEditor.sections.moved', { name: name(section), position, total: props.sections.length })
}

// ---- Keyboard on the handle: arrows move one place, Escape cancels a drag. The handle keeps focus afterwards. ----
function onHandleKey(section, event) {
  if (event.key === 'Escape' && drag.value) {
    event.preventDefault()
    endDrag(false)
    return
  }
  const direction = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
  if (!direction) return
  event.preventDefault()
  if (dragDisabled.value || !canMove(props.sections, section.type, direction)) return
  emit('move', section.type, direction)
  nextTick(() => {
    handles.value[section.type]?.focus()
    const position = orderedSections(props.sections).findIndex(s => s.type === section.type) + 1
    announce(section, position)
  })
}

function rowStyle(section, index) {
  const d = drag.value
  if (!d) return undefined
  if (section.type === d.type) return { transform: `translateY(${d.dy}px)` }
  // The rows between the start and the target slide one place to make room.
  if (d.from < d.to && index > d.from && index <= d.to) return { transform: `translateY(-${d.rowH}px)` }
  if (d.from > d.to && index >= d.to && index < d.from) return { transform: `translateY(${d.rowH}px)` }
  return undefined
}
const dragging = section => drag.value?.type === section.type
</script>

<template>
  <div>
    <span id="ie-reorder-hint" class="sr-only">{{ t('invitationEditor.sections.reorderHint') }}</span>
    <ol class="flex flex-col divide-y divide-line rounded-xl border border-line bg-white" data-testid="sections">
      <li
        v-for="(section, index) in orderedSections(sections)"
        :key="section.type"
        :ref="el => (rows[section.type] = el)"
        class="relative flex flex-col gap-2 py-1 pl-1 md:py-3 md:pl-4 lg:pr-4 fab-safe motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out"
        :class="dragging(section) ? 'z-10 rounded-xl bg-white shadow-card motion-safe:transition-none' : ''"
        :style="rowStyle(section, index)"
        :data-section="section.type"
        :data-dragging="dragging(section) || undefined"
      >
        <div class="grid min-h-14 grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2 md:flex md:gap-2">
          <!-- Phones: a grip to drag, or a padlock when the section never moves (cover, closing). -->
          <span
            v-if="isFixedSection(section)"
            class="flex h-6 w-6 items-center justify-center md:hidden"
            role="img"
            :aria-label="t('invitationEditor.sections.fixedAria', { name: name(section) })"
            data-testid="section-fixed"
          >
            <Lock class="h-4 w-4 text-gold-700" aria-hidden="true" />
          </span>
          <button
            v-else
            :ref="el => (handles[section.type] = el)"
            type="button"
            class="hit-44 relative flex h-6 w-6 touch-none items-center justify-center rounded text-ink-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 md:hidden"
            :class="dragDisabled ? 'cursor-not-allowed opacity-50' : dragging(section) ? 'cursor-grabbing' : 'cursor-grab'"
            :disabled="dragDisabled"
            :aria-label="t('invitationEditor.sections.reorder', { name: name(section) })"
            aria-describedby="ie-reorder-hint"
            data-testid="drag-handle"
            @pointerdown="onPointerDown(section, $event)"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="endDrag(false)"
            @keydown="onHandleKey(section, $event)"
          >
            <GripVertical class="h-5 w-5" aria-hidden="true" />
          </button>

          <div class="min-w-0 md:flex-1" :class="moduleLocked(section) ? '' : 'col-span-2'">
            <UiSwitch
              class="min-h-12"
              :model-value="section.enabled"
              :disabled="toggleDisabled(section)"
              :description="section.required ? t('invitationEditor.sections.required') : ''"
              @update:model-value="emit('toggle', section.type)"
            >
              <span class="line-clamp-2 break-words" :title="name(section)">{{ name(section) }}</span>
            </UiSwitch>
          </div>

          <div class="shrink-0 items-center max-[360px]:gap-0.5" :class="moduleLocked(section) ? 'flex' : 'hidden md:flex'" data-testid="section-controls">
            <UiButton
              v-if="moduleLocked(section)"
              variant="ghost"
              size="sm"
              icon
              :aria-label="t('invitationEditor.field.lockedAria', { name: name(section) })"
              data-testid="section-locked"
              class="h-11 w-11 max-[360px]:h-10 max-[360px]:w-10"
              @click="unlock"
            >
              <Lock class="h-4 w-4 text-gold-700" aria-hidden="true" />
            </UiButton>
            <!-- From 768 px the arrows stay as the visible alternative to dragging. -->
            <div class="hidden md:flex">
              <UiButton
                variant="ghost"
                size="md"
                icon
                :disabled="readOnly || busy || !canMove(sections, section.type, -1)"
                :aria-label="t('invitationEditor.sections.moveUp', { name: name(section) })"
                data-testid="move-up"
                @click="emit('move', section.type, -1)"
              >
                <ArrowUp class="h-4 w-4" aria-hidden="true" />
              </UiButton>
              <UiButton
                variant="ghost"
                size="md"
                icon
                :disabled="readOnly || busy || !canMove(sections, section.type, 1)"
                :aria-label="t('invitationEditor.sections.moveDown', { name: name(section) })"
                data-testid="move-down"
                @click="emit('move', section.type, 1)"
              >
                <ArrowDown class="h-4 w-4" aria-hidden="true" />
              </UiButton>
            </div>
          </div>
        </div>
        <p v-if="isClosingPinned(section)" class="flex items-center gap-2 pb-2 text-sm text-ink-600" data-testid="closing-pinned">
          <Lock class="h-3.5 w-3.5 text-gold-700" aria-hidden="true" />
          {{ t('invitationEditor.sections.closingLast') }}
        </p>
      </li>
    </ol>
    <p class="sr-only" role="status" aria-live="polite" data-testid="reorder-live">{{ announcement }}</p>
  </div>
</template>
