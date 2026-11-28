<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown, Download } from 'lucide-vue-next'
import ModuleTemplateGate from '@/modules/template-picker/components/ModuleTemplateGate.vue'
import { UiPageHeader, UiButton, UiDropdown, UiModal, UiSkeleton, UiPage } from '@/ui'
import { useSuggestedMusicAdminController } from '@/modules/suggested-music/composables/useSuggestedMusicAdminController'
import SuggestedMusicSearchAdd from '@/modules/suggested-music/components/SuggestedMusicSearchAdd.vue'
import SuggestedMusicList from '@/modules/suggested-music/components/SuggestedMusicList.vue'
import SuggestedMusicStats from '@/modules/suggested-music/components/SuggestedMusicStats.vue'
import SuggestedMusicPlayerModal from '@/modules/suggested-music/components/SuggestedMusicPlayerModal.vue'
import SuggestedMusicVoteDetailsModal from '@/modules/suggested-music/components/SuggestedMusicVoteDetailsModal.vue'

const { t } = useI18n()

const {
  loading,
  exporting,
  deleting,
  searching,
  searchQuery,
  searchResults,
  searchContainerRef,
  showVoteDetailsModal,
  selectedSongForDetails,
  showRemoveConfirm,
  songIdToRemove,
  showPlayerModal,
  selectedSongForPlayer,
  localSearch,
  sortBy,
  filterBy,
  totalSongs,
  totalVotes,
  topSong,
  guestSuggested,
  filteredAndSortedSongs,
  hasSongs,
  searchSongs,
  addSong,
  confirmRemoveSong,
  removeSong,
  viewSongDetails,
  openPlayer,
  closePlayer,
  exportPlaylist
} = useSuggestedMusicAdminController()

// "Favorita" in the summary: bring that song into view (clearing the filters that hide it) and flash its row.
const highlightId = ref(null)
let flashTimer = null
async function goToSong(song) {
  if (!filteredAndSortedSongs.value.some(s => s.id === song.id)) {
    localSearch.value = ''
    filterBy.value = 'all'
    await nextTick()
  }
  const row = document.getElementById(`song-${song.id}`)
  if (!row) return
  const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  row.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
  highlightId.value = song.id
  clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (highlightId.value = null), 1800)
}
onBeforeUnmount(() => clearTimeout(flashTimer))

const exportItems = computed(() => [
  { label: t('app.music.export.xlsx'), onSelect: () => exportPlaylist('xlsx') },
  { label: t('app.music.export.csv'), onSelect: () => exportPlaylist('csv') },
  { label: t('app.music.export.pdf'), onSelect: () => exportPlaylist('pdf') }
])
</script>

<template>
  <UiPage>
    <UiPageHeader :title="t('app.music.title')" :subtitle="t('app.music.subtitle')">
      <template #actions>
        <UiDropdown :items="exportItems">
          <template #trigger>
            <UiButton variant="secondary" :loading="exporting" :disabled="loading || exporting">
              <Download class="h-4 w-4" aria-hidden="true" />
              {{ t('app.music.export.label') }}
              <ChevronDown class="h-4 w-4" aria-hidden="true" />
            </UiButton>
          </template>
        </UiDropdown>
      </template>
    </UiPageHeader>
    <ModuleTemplateGate module="suggested_music" />

    <div v-if="loading" class="mt-6 space-y-4" aria-busy="true">
      <UiSkeleton height="1.25rem" width="70%" />
      <UiSkeleton height="9rem" />
      <UiSkeleton height="6rem" />
      <UiSkeleton height="6rem" />
    </div>

    <div v-else class="mt-6 flex flex-col gap-6">
      <!-- One summary line under the subtitle (like Memories): the numbers, and the favorite that jumps to its row. -->
      <SuggestedMusicStats
        class="-mt-4"
        :total-songs="totalSongs"
        :total-votes="totalVotes"
        :top-song="topSong"
        :guest-suggested="guestSuggested"
        @go-top="goToSong"
      />

      <div ref="searchContainerRef">
        <SuggestedMusicSearchAdd
          :search-query="searchQuery"
          :search-results="searchResults"
          :searching="searching"
          @update:search-query="val => (searchQuery = val)"
          @search="searchSongs"
          @add="addSong"
        />
      </div>

      <SuggestedMusicList
        :highlight-id="highlightId"
        :has-songs="hasSongs"
        :songs="filteredAndSortedSongs"
        :local-search="localSearch"
        :sort-by="sortBy"
        :filter-by="filterBy"
        @update:local-search="val => (localSearch = val)"
        @update:sort-by="val => (sortBy = val)"
        @update:filter-by="val => (filterBy = val)"
        @play="openPlayer"
        @details="viewSongDetails"
        @remove="confirmRemoveSong"
      />
    </div>

    <SuggestedMusicPlayerModal v-model="showPlayerModal" :selected-song="selectedSongForPlayer" @close="closePlayer" />
    <SuggestedMusicVoteDetailsModal v-model="showVoteDetailsModal" :selected-song="selectedSongForDetails" />

    <UiModal
      :open="showRemoveConfirm"
      :title="t('app.music.remove.title')"
      :description="t('app.music.remove.text')"
      size="sm"
      @update:open="val => (showRemoveConfirm = val)"
    >
      <template #footer>
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <UiButton variant="secondary" :disabled="deleting" @click="showRemoveConfirm = false">{{ t('app.music.cancel') }}</UiButton>
          <UiButton variant="danger" :loading="deleting" @click="removeSong(songIdToRemove)">{{ t('app.music.remove.confirm') }}</UiButton>
        </div>
      </template>
    </UiModal>
  </UiPage>
</template>
