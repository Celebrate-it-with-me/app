<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Eye, EyeOff, MoreHorizontal, Pin, Star, Trash2 } from 'lucide-vue-next'
import { UiAvatar, UiBadge, UiButton, UiDropdown } from '@/ui'
import { statusKey, statusTone } from '../utils/comments'
import { useEventDateTime } from '@/composables/useEventDateTime'

const props = defineProps({
  comment: { type: Object, required: true },
  selected: { type: Boolean, default: false }
})
const emit = defineEmits(['select', 'toggle-pin', 'toggle-favorite', 'update-status', 'delete'])
const { t } = useI18n()
// A comment's moment is an instant: shown in the event's zone, 12 h (empty when the API does not send a date).
const { format } = useEventDateTime()

// Date and time (a comment from two weeks ago must not look like today's); the API's own text when there is no ISO.
const when = computed(() => format(props.comment.created_at, 'dayTime') || props.comment.created_label || '')

const isVisible = computed(() => statusKey(props.comment.status) === 'visible')

const items = computed(() => [
  {
    label: t(isVisible.value ? 'app.comments.hideFromInvitation' : 'app.comments.showInInvitation'),
    icon: isVisible.value ? EyeOff : Eye,
    onSelect: () => emit('update-status', { id: props.comment.id, status: isVisible.value ? 'hidden' : 'visible' })
  },
  {
    label: t(props.comment.is_pinned ? 'app.comments.unpin' : 'app.comments.pin'),
    icon: Pin,
    onSelect: () => emit('toggle-pin', props.comment)
  },
  {
    label: t(props.comment.is_favorite ? 'app.comments.unfavorite' : 'app.comments.favorite'),
    icon: Star,
    onSelect: () => emit('toggle-favorite', props.comment)
  },
  {
    label: t('app.comments.deleteShort'),
    icon: Trash2,
    danger: true,
    separator: true,
    onSelect: () => emit('delete', props.comment)
  }
])
</script>

<template>
  <!-- A stretched button selects the comment (the content under it is not interactive); the menu sits above it. The text runs under the menu button. -->
  <div class="fab-safe relative grid grid-cols-[32px_minmax(0,1fr)_36px] items-start gap-x-3 border-b border-line py-3.5 pl-3.5 last:border-0" :class="selected ? 'bg-rose-50' : ''">
    <button
      type="button"
      class="absolute inset-0 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-rose-600"
      :aria-label="t('app.comments.open', { name: comment.authorName })"
      :aria-current="selected ? 'true' : undefined"
      @click="emit('select', comment.id)"
    />
    <UiAvatar :name="comment.authorName" size="sm" />
    <span class="flex min-w-0 flex-col lg:flex-row lg:items-baseline lg:justify-between lg:gap-3">
      <span class="break-words text-[15px] font-semibold text-ink-900" data-testid="author">{{ comment.authorName }}</span>
      <time v-if="when" class="shrink-0 text-xs text-ink-500" :datetime="comment.created_at || undefined">{{ when }}</time>
    </span>
    <div class="relative z-10 -mr-1.5 self-start">
      <UiDropdown :items="items">
        <template #trigger>
          <UiButton variant="ghost" size="sm" icon class="hit-44 relative h-9 w-9" :aria-label="t('app.comments.actions', { name: comment.authorName })">
            <MoreHorizontal class="h-5 w-5" aria-hidden="true" />
          </UiButton>
        </template>
      </UiDropdown>
    </div>
    <p class="col-span-2 col-start-2 mt-1.5 line-clamp-3 break-words text-sm text-ink-700" :title="comment.comment">{{ comment.comment }}</p>
    <span class="col-span-2 col-start-2 mt-2 flex flex-wrap items-center gap-1.5">
      <UiBadge :tone="statusTone(comment.status)" size="sm" dot>{{ t(`app.comments.status.${statusKey(comment.status)}`) }}</UiBadge>
      <span v-if="comment.is_pinned" class="inline-flex h-[22px] items-center gap-1 rounded-full bg-warning-50 px-2 text-[11px] font-semibold text-warning-700" data-testid="chip-pinned">
        <Pin class="h-3 w-3" aria-hidden="true" />
        {{ t('app.comments.pinned') }}
      </span>
      <span v-if="comment.is_favorite" class="inline-flex h-[22px] items-center gap-1 rounded-full bg-rose-50 px-2 text-[11px] font-semibold text-rose-700" data-testid="chip-favorite">
        <Star class="h-3 w-3" aria-hidden="true" />
        {{ t('app.comments.favorited') }}
      </span>
    </span>
  </div>
</template>
