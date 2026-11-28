<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MessageCircle, Pin, Plus, SearchX } from 'lucide-vue-next'
import { UiPageHeader, UiCard, UiButton, UiSkeleton, UiEmptyState, UiModal, UiPage } from '@/ui'
import { useEventCommentsStore } from '@/modules/comments/stores/useEventCommentsStore'
import { useCommentsAdminController } from '@/modules/comments/composables/useCommentsAdminController'
import { groupByPinned } from '../utils/comments'
import ModuleTemplateGate from '@/modules/template-picker/components/ModuleTemplateGate.vue'
import CommentRow from '../components/CommentRow.vue'
import CommentDetails from '../components/CommentDetails.vue'
import CommentFormModal from '../components/CommentFormModal.vue'
import CommentFilters from '../components/CommentFilters.vue'

const { t } = useI18n()
const commentsStore = useEventCommentsStore()

// Normalizer keeps the view components stable, even if backend data changes.
const normalizeComment = c => ({
  ...c,
  authorName: c.author?.name || t('app.comments.anonymous'),
  is_pinned: c.isPinned || false,
  is_favorite: c.isFavorite || false,
  // The instant comes as ISO in `createdAtIso`; never invent "now" when it is missing (`createdAt` is humanized text).
  created_at: c.createdAtIso || c.created_at || '',
  created_label: c.createdAt || ''
})

const ctrl = useCommentsAdminController({ store: commentsStore, normalizeComment })
const {
  loading,
  loadingMore,
  isCreating,
  isDetailOpenOnMobile,
  showDeleteConfirm,
  selectedCommentId,
  selectedComment,
  searchQuery,
  filter,
  sortOrder,
  counts,
  filtersActive,
  loaded,
  eventComments,
  hasMore,
  authorLabel
} = ctrl

// Pinned comments always lead, whatever the order chosen. The labels only show when there is something to tell apart
// (and not again on "Load more": it is one list, split once).
const groups = computed(() => groupByPinned(eventComments.value))
const showGroupLabels = computed(() => groups.value.pinned.length > 0 && (groups.value.rest.length > 0 || hasMore.value))

// "No comments yet" only when the event really has none: a filter or search that matches nothing keeps the filters.
const isEmpty = computed(() => loaded.value && !eventComments.value.length && !filtersActive.value && !counts.value.all)

// Details live in a side column on desktop and in a sheet on phones.
const desktop = ref(true)
let media = null
const syncMedia = () => {
  desktop.value = media.matches
}
const sheetOpen = computed(() => !desktop.value && isDetailOpenOnMobile.value && !!selectedComment.value)

onMounted(() => {
  media = window.matchMedia('(min-width: 1024px)')
  syncMedia()
  media.addEventListener('change', syncMedia)
  ctrl.loadFirstPage()
})
onBeforeUnmount(() => media?.removeEventListener('change', syncMedia))
</script>

<template>
  <UiPage>
    <UiPageHeader :title="t('app.comments.title')" :subtitle="t('app.comments.subtitle')">
      <template #actions>
        <UiButton @click="ctrl.openCreate()">
          <Plus class="h-4 w-4" aria-hidden="true" />
          {{ t('app.comments.add') }}
        </UiButton>
      </template>
    </UiPageHeader>
    <ModuleTemplateGate module="comments" />

    <div v-if="!loaded" class="mt-6 space-y-3">
      <UiSkeleton class="h-24" />
      <UiSkeleton class="h-24" />
      <UiSkeleton class="h-24" />
    </div>

    <UiEmptyState v-else-if="isEmpty" class="mt-8" :title="t('app.comments.emptyTitle')" :description="t('app.comments.emptyText')">
      <template #icon><MessageCircle class="h-6 w-6" aria-hidden="true" /></template>
      <UiButton @click="ctrl.openCreate()">{{ t('app.comments.addFirst') }}</UiButton>
    </UiEmptyState>

    <template v-else>
      <CommentFilters v-model:search="searchQuery" v-model:filter="filter" v-model:sort="sortOrder" :counts="counts" />

      <div class="mt-5 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(340px,1fr)_minmax(0,1.15fr)]">
        <div class="min-w-0">
          <UiCard padding="none" class="overflow-hidden transition-opacity" :class="loading ? 'opacity-60' : ''" :aria-busy="loading">
            <UiEmptyState v-if="!eventComments.length" compact :title="t('app.comments.noResultsTitle')" :description="t('app.comments.noResultsText')">
              <template #icon><SearchX class="h-6 w-6" aria-hidden="true" /></template>
            </UiEmptyState>
            <template v-else>
              <h2 v-if="showGroupLabels" class="flex items-center gap-1.5 border-b border-line bg-cream-50 px-3.5 py-2 text-xs font-semibold uppercase tracking-wide text-ink-500" data-testid="group-pinned">
                <Pin class="h-3.5 w-3.5 text-warning-700" aria-hidden="true" />
                {{ t('app.comments.groupPinned') }}
              </h2>
              <template v-for="(group, index) in [groups.pinned, groups.rest]" :key="index">
                <h2 v-if="showGroupLabels && index === 1 && group.length" class="border-b border-line bg-cream-50 px-3.5 py-2 text-xs font-semibold uppercase tracking-wide text-ink-500" data-testid="group-rest">
                  {{ t('app.comments.groupRest') }}
                </h2>
                <CommentRow
                  v-for="comment in group"
                  :key="comment.id"
                  :comment="comment"
                  :selected="desktop && selectedCommentId === comment.id"
                  @select="ctrl.selectComment"
                  @toggle-pin="ctrl.togglePin"
                  @toggle-favorite="ctrl.toggleFavorite"
                  @update-status="ctrl.updateStatus"
                  @delete="ctrl.askDelete"
                />
              </template>
            </template>
          </UiCard>
          <UiButton v-if="hasMore" variant="secondary" block class="mt-3" :loading="loadingMore" @click="ctrl.loadMore()">
            {{ loadingMore ? t('app.comments.loadingMore') : t('app.comments.loadMore') }}
          </UiButton>
        </div>

        <UiCard v-if="desktop && selectedComment" class="lg:sticky lg:top-4">
          <CommentDetails
            :comment="selectedComment"
            :author-label="authorLabel"
            @update-status="ctrl.updateStatus"
            @toggle-pin="ctrl.togglePin"
            @toggle-favorite="ctrl.toggleFavorite"
            @delete="ctrl.askDelete"
          />
        </UiCard>
      </div>
    </template>

    <UiModal :open="sheetOpen" :title="t('app.comments.formLabel')" @update:open="open => !open && ctrl.closeDetailOnMobile()">
      <CommentDetails
        v-if="selectedComment"
        :comment="selectedComment"
        :author-label="authorLabel"
        @update-status="ctrl.updateStatus"
        @toggle-pin="ctrl.togglePin"
        @toggle-favorite="ctrl.toggleFavorite"
        @delete="ctrl.askDelete"
      />
    </UiModal>

    <CommentFormModal v-model:open="isCreating" @comment-added="ctrl.onCommentCreated" />

    <UiModal v-model:open="showDeleteConfirm" :title="t('app.comments.deleteTitle')" :description="t('app.comments.deleteText')" size="sm">
      <template #footer>
        <UiButton variant="secondary" @click="showDeleteConfirm = false">{{ t('app.comments.cancel') }}</UiButton>
        <UiButton variant="danger" @click="ctrl.confirmDelete()">{{ t('app.comments.delete') }}</UiButton>
      </template>
    </UiModal>
  </UiPage>
</template>
