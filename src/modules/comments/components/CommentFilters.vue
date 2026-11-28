<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowDown, ArrowUp, Search } from 'lucide-vue-next'
import { FILTERS } from '../utils/comments'

const props = defineProps({
  search: { type: String, default: '' },
  filter: { type: String, default: 'all' },
  sort: { type: String, default: 'newest' },
  /** { all, visible, hidden, pending, pinned, favorites } totals of the whole event. */
  counts: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:search', 'update:filter', 'update:sort'])
const { t } = useI18n()

// "Pending" only appears while something awaits review (or while it is the active filter, so it can be left).
const chips = computed(() => FILTERS.filter(id => id !== 'pending' || props.counts.pending > 0 || props.filter === 'pending'))

const newestFirst = computed(() => props.sort === 'newest')
const sortLabel = computed(() => t(newestFirst.value ? 'app.comments.sortNewest' : 'app.comments.sortOldest'))

// The fade on the right edge says "there is more to slide"; it goes away once the end is reached.
const scroller = ref(null)
const chipRefs = ref({})
const atEnd = ref(true)
const updateEnd = () => {
  const el = scroller.value
  if (!el) return
  atEnd.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2
}

function pick(id) {
  emit('update:filter', id)
  nextTick(() => chipRefs.value[id]?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' }))
}

let observer = null
onMounted(() => {
  updateEnd()
  window.addEventListener('resize', updateEnd)
  if (typeof ResizeObserver !== 'undefined' && scroller.value) {
    observer = new ResizeObserver(updateEnd)
    observer.observe(scroller.value)
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', updateEnd)
  observer?.disconnect()
})
// Counters change the chips' width.
watch(() => [props.counts, chips.value.length], () => nextTick(updateEnd), { deep: true })
</script>

<template>
  <div class="mt-5 flex flex-col gap-2.5 xl:flex-row xl:items-center">
    <div class="relative xl:basis-[320px] xl:shrink-0">
      <Search class="pointer-events-none absolute left-[13px] top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden="true" />
      <input
        :value="search"
        type="search"
        autocomplete="off"
        :aria-label="t('app.comments.search')"
        :placeholder="t('app.comments.search')"
        class="h-11 w-full rounded-full border border-cream-300 bg-white pl-[38px] pr-4 text-base text-ink-900 placeholder:text-ink-500 focus-visible:outline-2 focus-visible:outline-rose-600 sm:h-10"
        @input="emit('update:search', $event.target.value)"
      />
    </div>

    <div class="flex min-w-0 items-center gap-1.5 xl:flex-1">
      <div
        ref="scroller"
        class="comment-chips no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-0.5 pr-6"
        :class="{ 'is-end': atEnd }"
        role="group"
        :aria-label="t('app.comments.filtersLabel')"
        @scroll.passive="updateEnd"
      >
        <button
          v-for="id in chips"
          :key="id"
          :ref="el => (chipRefs[id] = el)"
          type="button"
          :data-testid="`chip-${id}`"
          :aria-pressed="filter === id"
          class="touch-target relative inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-rose-600"
          :class="filter === id ? 'border-ink-900 bg-ink-900 text-white' : 'border-cream-300 bg-white text-ink-900 hover:bg-cream-100'"
          @click="pick(id)"
        >
          {{ t(`app.comments.filters.${id}`) }}
          <span class="text-xs font-semibold" :class="filter === id ? 'text-cream-300' : 'text-ink-500'" :data-testid="`count-${id}`">{{ counts[id] ?? 0 }}</span>
        </button>
      </div>
      <button
        type="button"
        data-testid="sort"
        class="touch-target relative inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border border-cream-300 bg-white text-ink-700 hover:bg-cream-100 focus-visible:outline-2 focus-visible:outline-rose-600"
        :aria-label="sortLabel"
        :title="sortLabel"
        @click="emit('update:sort', newestFirst ? 'oldest' : 'newest')"
      >
        <component :is="newestFirst ? ArrowDown : ArrowUp" class="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.comment-chips {
  -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent);
  mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent);
}
.comment-chips.is-end {
  -webkit-mask-image: none;
  mask-image: none;
}
</style>
