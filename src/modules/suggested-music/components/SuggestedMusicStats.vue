<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { isTopVoted } from '@/modules/suggested-music/utils/music'

const props = defineProps({
  totalSongs: { type: Number, default: 0 },
  totalVotes: { type: Number, default: 0 },
  topSong: { type: Object, default: null },
  guestSuggested: { type: Number, default: 0 }
})
/** The favorite: tapping it scrolls the list to that song. */
const emit = defineEmits(['go-top'])

const { t } = useI18n()
// A song with no net votes is not a favorite yet (the list only stars songs with a positive score).
const favorite = computed(() => (props.topSong && isTopVoted(props.topSong) ? props.topSong : null))
const favoriteName = computed(() => (favorite.value ? `${favorite.value.title}${favorite.value.artist ? ` (${favorite.value.artist})` : ''}` : ''))
</script>

<template>
  <p class="flex flex-wrap gap-x-3.5 gap-y-1 text-sm text-ink-500" data-testid="music-stats">
    <span>
      <b class="font-semibold text-ink-900 tabular-nums">{{ totalSongs }}</b>
      {{ t('app.music.stats.songs', totalSongs) }}
    </span>
    <span>
      <b class="font-semibold text-ink-900 tabular-nums">{{ totalVotes }}</b>
      {{ t('app.music.stats.votes', totalVotes) }}
    </span>
    <span data-testid="music-stats-top">
      {{ t('app.music.stats.top') }}:
      <button
        v-if="favorite"
        type="button"
        class="hit-44 relative break-words rounded-sm text-left font-semibold text-ink-900 underline decoration-ink-300 underline-offset-2 hover:decoration-ink-900 focus-visible:outline-2 focus-visible:outline-rose-600"
        :aria-label="t('app.music.stats.goTop', { title: favoriteName })"
        data-testid="music-stats-go-top"
        @click="emit('go-top', favorite)"
      >{{ favoriteName }}</button>
      <template v-else>{{ t('app.music.stats.noTop') }}</template>
    </span>
    <span>
      <b class="font-semibold text-ink-900 tabular-nums">{{ guestSuggested }}</b>
      {{ t('app.music.stats.guests', guestSuggested) }}
    </span>
  </p>
</template>
