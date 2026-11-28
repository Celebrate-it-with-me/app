<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import {
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectPortal,
  SelectContent,
  SelectViewport,
  SelectItem,
  SelectItemText,
  SelectItemIndicator
} from 'reka-ui'
import { ChevronDown, Check } from 'lucide-vue-next'
import { cx } from './utils'
import { uiText } from './i18n'

const props = defineProps({
  modelValue: { type: [String, Number], default: undefined },
  /** [{ value, label, disabled? }] */
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: () => uiText('common.selectOption') },
  /** sm | md | lg */
  size: { type: String, default: 'md' },
  invalid: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  /** The accessible name of the trigger when no UiField labels it (a `<label for>` also works). Reka's renderless root drops attrs, so they are props. */
  ariaLabel: { type: String, default: undefined },
  ariaLabelledby: { type: String, default: undefined },
  id: { type: String, default: '' },
  /**
   * For long lists of selects (one per row): draws a plain button that looks the same and mounts the real select, already
   * open, on the first click or arrow key. Hundreds of idle Reka selects make a page slow to render and to type in.
   */
  lazy: { type: Boolean, default: false },
  /** A long value (a time zone, an address) wraps onto more lines instead of ending in "…"; the box grows. */
  wrap: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue'])
const field = inject('ui-field', null)
const activated = ref(!props.lazy)
const currentLabel = computed(() => props.options.find(o => String(o.value) === String(props.modelValue))?.label ?? props.placeholder)

const triggerId = computed(() => props.id || field?.id.value)
const isInvalid = computed(() => props.invalid || field?.invalid.value)

// A select with no name is announced as just "button" (axe `button-name`). Say so while developing instead of shipping it.
onMounted(() => {
  if (!import.meta.env.DEV || field || props.ariaLabel || props.ariaLabelledby) return
  const el = triggerId.value ? document.getElementById(triggerId.value) : null
  if (!el?.labels?.length) console.warn('[UiSelect] No accessible name: pass aria-label or aria-labelledby, or put it inside a UiField / a <label for>.')
})

const SIZES = { sm: 'h-9 text-sm', md: 'h-11 text-base', lg: 'h-13 text-lg' }

const triggerClasses = computed(() =>
  cx(
    'flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-3.5 text-left',
    'text-ink-900 transition-colors duration-150 data-[placeholder]:text-ink-500',
    'focus:outline-none focus:ring-2 focus:ring-rose-200 focus:border-rose-400',
    'disabled:bg-cream-200 disabled:text-ink-400 disabled:cursor-not-allowed',
    isInvalid.value ? 'border-danger-500' : 'border-line-strong',
    props.wrap ? 'min-h-11 py-2 text-base' : SIZES[props.size]
  )
)
const valueClasses = computed(() => (props.wrap ? 'min-w-0 break-words text-left' : 'truncate'))

/** Reka works with string values; keep the original type when emitting. */
const byKey = computed(() => new Map(props.options.map(o => [String(o.value), o.value])))
const selected = computed(() => (props.modelValue == null ? undefined : String(props.modelValue)))

function onUpdate(value) {
  emit('update:modelValue', byKey.value.get(value))
}
</script>

<template>
  <button
    v-if="!activated"
    :id="triggerId"
    type="button"
    role="combobox"
    aria-haspopup="listbox"
    aria-expanded="false"
    :disabled="disabled"
    :class="triggerClasses"
    :aria-label="ariaLabel"
    :aria-labelledby="ariaLabelledby"
    :aria-invalid="isInvalid || undefined"
    :aria-describedby="field?.describedBy.value"
    :aria-required="field?.required.value || undefined"
    @click="activated = true"
    @keydown.down.prevent="activated = true"
  >
    <span :class="valueClasses" :title="currentLabel">{{ currentLabel }}</span>
    <ChevronDown class="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
  </button>
  <SelectRoot v-else :model-value="selected" :disabled="disabled" :default-open="lazy" @update:model-value="onUpdate">
    <SelectTrigger
      :id="triggerId"
      :class="triggerClasses"
      :aria-label="ariaLabel"
      :aria-labelledby="ariaLabelledby"
      :aria-invalid="isInvalid || undefined"
      :aria-describedby="field?.describedBy.value"
      :aria-required="field?.required.value || undefined"
    >
      <SelectValue :placeholder="placeholder" :class="valueClasses" :title="currentLabel" />
      <ChevronDown class="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
    </SelectTrigger>
    <SelectPortal>
      <SelectContent
        position="popper"
        :side-offset="6"
        class="z-50 min-w-(--reka-select-trigger-width) overflow-hidden rounded-lg border border-line bg-white shadow-pop"
      >
        <SelectViewport class="max-h-72 p-1">
          <SelectItem
            v-for="option in options"
            :key="String(option.value)"
            :value="String(option.value)"
            :disabled="option.disabled"
            class="relative flex cursor-pointer select-none items-center rounded-md py-2.5 pl-9 pr-3 text-base text-ink-900 outline-none data-[highlighted]:bg-cream-200 data-[disabled]:text-ink-300 data-[disabled]:cursor-not-allowed"
          >
            <SelectItemIndicator class="absolute left-3 inline-flex items-center text-rose-600">
              <Check class="h-4 w-4" aria-hidden="true" />
            </SelectItemIndicator>
            <SelectItemText>{{ option.label }}</SelectItemText>
          </SelectItem>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>
