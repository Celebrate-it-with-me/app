<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Pin, Star, Trash2 } from 'lucide-vue-next'
import { UiAvatar, UiBadge, UiButton } from '@/ui'
import { statusKey, statusTone } from '../utils/comments'
import { useEventDateTime } from '@/composables/useEventDateTime'

const props = defineProps({
  comment: { type: Object, required: true },
  authorLabel: { type: String, default: '' }
})
const emit = defineEmits(['update-status', 'toggle-pin', 'toggle-favorite', 'delete'])
const { t } = useI18n()
const { format } = useEventDateTime()

const when = computed(() => format(props.comment.created_at, 'dateTime') || props.comment.created_label || '')

const STATUSES = ['visible', 'hidden']
const isCurrent = status => statusKey(props.comment.status) === status

// The root is the container (`@container`): the highlight buttons go side by side only when the panel itself is wide
// enough, not by the window's width (the panel is a side column on desktop and a sheet on phones).
const TOGGLE = 'flex items-center gap-2 rounded-xl border bg-white px-3 py-2.5 text-left text-[13px] text-ink-900 focus-visible:outline-2 focus-visible:outline-rose-600'
</script>

<template>
  <div class="@container">
    <div class="flex items-start gap-3">
      <UiAvatar :name="comment.authorName" size="lg" class="shrink-0" />
      <div class="min-w-0 flex-1">
        <h3 class="break-words font-heading text-xl text-ink-900">{{ comment.authorName }}</h3>
        <div class="mt-1 flex flex-wrap items-center gap-2">
          <UiBadge size="sm">{{ authorLabel }}</UiBadge>
          <UiBadge :tone="statusTone(comment.status)" size="sm" dot>{{ t(`app.comments.status.${statusKey(comment.status)}`) }}</UiBadge>
          <time v-if="when" class="text-sm text-ink-500" :datetime="comment.created_at || undefined">{{ when }}</time>
        </div>
      </div>
    </div>

    <p class="mt-5 whitespace-pre-wrap break-words rounded-xl bg-cream-100 p-4 text-base leading-relaxed text-ink-900">{{ comment.comment }}</p>

    <p class="mb-2 mt-4 text-sm text-ink-500">{{ t('app.comments.highlight') }}</p>
    <div class="mb-4 grid grid-cols-1 gap-2 @min-[380px]:grid-cols-2" data-testid="highlight-toggles">
      <button
        type="button"
        data-testid="toggle-pin"
        :class="[TOGGLE, comment.is_pinned ? 'border-rose-600 bg-rose-50/60' : 'border-cream-300']"
        :aria-pressed="!!comment.is_pinned"
        @click="emit('toggle-pin', comment)"
      >
        <Pin class="h-4 w-4 shrink-0" :class="comment.is_pinned ? 'fill-warning-500 text-warning-700' : 'text-ink-500'" aria-hidden="true" />
        <span class="min-w-0">
          <span class="block font-semibold">{{ t(comment.is_pinned ? 'app.comments.pinned' : 'app.comments.pin') }}</span>
          <small class="block text-[11px] text-ink-500">{{ t('app.comments.pinHint') }}</small>
        </span>
      </button>
      <button
        type="button"
        data-testid="toggle-favorite"
        :class="[TOGGLE, comment.is_favorite ? 'border-rose-600 bg-rose-50/60' : 'border-cream-300']"
        :aria-pressed="!!comment.is_favorite"
        @click="emit('toggle-favorite', comment)"
      >
        <Star class="h-4 w-4 shrink-0" :class="comment.is_favorite ? 'fill-rose-600 text-rose-600' : 'text-ink-500'" aria-hidden="true" />
        <span class="min-w-0">
          <span class="block font-semibold">{{ t(comment.is_favorite ? 'app.comments.favorited' : 'app.comments.favorite') }}</span>
          <small class="block text-[11px] text-ink-500">{{ t('app.comments.favoriteHint') }}</small>
        </span>
      </button>
    </div>

    <div>
      <p class="mb-2 text-sm font-medium text-ink-700">{{ t('app.comments.visibility') }}</p>
      <div class="grid grid-cols-2 gap-2">
        <UiButton
          v-for="status in STATUSES"
          :key="status"
          :variant="isCurrent(status) ? 'primary' : 'secondary'"
          :aria-pressed="isCurrent(status)"
          @click="emit('update-status', { id: comment.id, status })"
        >
          {{ t(`app.comments.status.${status}`) }}
        </UiButton>
      </div>
    </div>

    <div class="mt-5 border-t border-cream-200 pt-4">
      <button
        type="button"
        data-testid="delete"
        class="relative -my-2 inline-flex min-h-11 items-center gap-1.5 rounded-md pl-0 text-sm font-semibold text-danger-700 hover:underline focus-visible:outline-2 focus-visible:outline-rose-600"
        @click="emit('delete', comment)"
      >
        <Trash2 class="h-4 w-4" aria-hidden="true" />
        {{ t('app.comments.delete') }}
      </button>
    </div>
  </div>
</template>
