import { computed, onScopeDispose, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@/ui'
import { filterParams, normalizeCounts, statusKey } from '@/modules/comments/utils/comments'

export const SEARCH_DEBOUNCE_MS = 300

export function useCommentsAdminController({ store, normalizeComment }) {
  const { t } = useI18n()
  const { success, error: showError } = useToast()

  // UI state
  const loading = ref(false)
  const loadingMore = ref(false)
  const error = ref(null)
  // False until the first list response arrives (so a filter that matches nothing is not mistaken for "no comments").
  const loaded = ref(false)

  const isCreating = ref(false)
  const isDetailOpenOnMobile = ref(false)

  const showDeleteConfirm = ref(false)
  const commentToDelete = ref(null)

  const selectedCommentId = ref(null)

  // Derived paging
  const hasMore = computed(() => store.pageSelected < store.totalPages)

  // Normalized list for UI
  const eventComments = computed(() => {
    const list = Array.isArray(store.eventComments) ? store.eventComments : []
    if (typeof normalizeComment !== 'function') return list
    return list.map(normalizeComment)
  })

  // Filters: the server does the filtering, searching and ordering; changing any of them reloads page 1.
  const searchQuery = ref('')
  const filter = ref('all')
  const sortOrder = ref('newest')
  const counts = computed(() => normalizeCounts(store.counts))
  const filtersActive = computed(() => filter.value !== 'all' || !!searchQuery.value.trim())

  // Selection
  const selectedComment = computed(() => {
    return eventComments.value.find(c => c.id === selectedCommentId.value) || null
  })

  const ensureSelection = () => {
    const list = eventComments.value
    if (!list.length) {
      selectedCommentId.value = null
      return
    }

    const exists = list.some(c => c.id === selectedCommentId.value)
    if (!exists) selectedCommentId.value = list[0].id
  }

  // Loaders
  let reloadQueued = false
  const loadFirstPage = async () => {
    // One request at a time: a change made while loading queues a single reload so an old answer never wins.
    if (loading.value) {
      reloadQueued = true
      return
    }
    loading.value = true
    error.value = null

    try {
      store.searchValue = searchQuery.value.trim()
      store.query = { ...filterParams(filter.value), sort: sortOrder.value }
      store.pageSelected = 1
      await store.loadCommentsPaginated()
      loaded.value = true
      ensureSelection()
    } catch (err) {
      console.error('Error fetching comments:', err)
      error.value = t('app.comments.loadError')
      loaded.value = true
    } finally {
      loading.value = false
    }
    if (reloadQueued) {
      reloadQueued = false
      await loadFirstPage()
    }
  }

  const refresh = async () => {
    await loadFirstPage()
  }

  const loadMore = async () => {
    if (loadingMore.value || !hasMore.value) return

    loadingMore.value = true
    try {
      await store.loadNextPage()
      // Keep selection valid after new data arrives.
      ensureSelection()
    } catch (err) {
      console.error('Error loading more comments:', err)
      showError(t('app.comments.loadError'))
    } finally {
      loadingMore.value = false
    }
  }

  // UI actions
  const openCreate = () => {
    isCreating.value = true
  }

  const closeCreate = () => {
    isCreating.value = false
  }

  const selectComment = id => {
    selectedCommentId.value = id
    isDetailOpenOnMobile.value = true
    isCreating.value = false
  }

  const closeDetailOnMobile = () => {
    isDetailOpenOnMobile.value = false
  }

  // CRUD-like actions
  const onCommentCreated = async () => {
    isCreating.value = false
    success(t('app.comments.added'))
    await refresh()
  }

  // Keeps the chip counters right after a change, without asking the server again.
  const bumpCount = (key, delta) => {
    if (store.counts && typeof store.counts[key] === 'number') store.counts[key] = Math.max(0, store.counts[key] + delta)
  }
  const COUNT_KEY = { visible: 'visible', hidden: 'hidden', pending_review: 'pendingReview' }

  const updateStatus = async ({ id, status }) => {
    const current = eventComments.value.find(c => c.id === id)
    if (!current) return

    try {
      const before = statusKey(current.status)
      await store.updateStatus({ commentId: id, status })
      if (before !== status) {
        if (COUNT_KEY[before]) bumpCount(COUNT_KEY[before], -1)
        if (COUNT_KEY[status]) bumpCount(COUNT_KEY[status], 1)
      }
    } catch {
      showError(t('app.comments.saveError'))
    }
  }

  const togglePin = async comment => {
    try {
      await store.toggleCommentPin(comment.id)

      // Keep UI responsive without reload.
      const raw = store.eventComments.find(x => x.id === comment.id)
      if (raw) raw.isPinned = !raw.isPinned
      bumpCount('pinned', comment.is_pinned ? -1 : 1)

      // If your normalized mapping uses `is_pinned` based on `isPinned`,
      // this immediate toggle will reflect through computed normalization.
    } catch {
      showError(t('app.comments.saveError'))
    }
  }

  const toggleFavorite = async comment => {
    try {
      await store.toggleCommentFavorite(comment.id)

      const raw = store.eventComments.find(x => x.id === comment.id)
      if (raw) raw.isFavorite = !raw.isFavorite
      bumpCount('favorites', comment.is_favorite ? -1 : 1)
    } catch {
      showError(t('app.comments.saveError'))
    }
  }

  const askDelete = comment => {
    commentToDelete.value = comment
    showDeleteConfirm.value = true
  }

  const confirmDelete = async () => {
    if (!commentToDelete.value) return

    try {
      const removed = commentToDelete.value
      await store.deleteComment(removed.id)
      bumpCount('total', -1)
      if (COUNT_KEY[statusKey(removed.status)]) bumpCount(COUNT_KEY[statusKey(removed.status)], -1)
      if (removed.is_pinned) bumpCount('pinned', -1)
      if (removed.is_favorite) bumpCount('favorites', -1)

      // Remove from local state to keep UI snappy.
      store.eventComments = store.eventComments.filter(c => c.id !== commentToDelete.value.id)
      showDeleteConfirm.value = false
      commentToDelete.value = null
      isDetailOpenOnMobile.value = false
      success(t('app.comments.deleted'))

      ensureSelection()
    } catch {
      showError(t('app.comments.deleteError'))
    }
  }

  const authorLabel = computed(() =>
    selectedComment.value?.author?.is_organizer ? t('app.comments.organizer') : t('app.comments.guest')
  )

  // Keep selection valid when filters change
  watch(eventComments, () => {
    ensureSelection()
  })

  // Filter chips and order reload at once; typing waits for a pause so each keystroke does not hit the server.
  watch([filter, sortOrder], () => loadFirstPage())
  let searchTimer = null
  watch(searchQuery, () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(loadFirstPage, SEARCH_DEBOUNCE_MS)
  })
  onScopeDispose(() => clearTimeout(searchTimer))

  return {
    // Raw/Derived data
    eventComments,
    selectedComment,
    hasMore,

    // Filter state (for v-model)
    searchQuery,
    filter,
    sortOrder,
    counts,
    filtersActive,
    loaded,

    // UI state
    loading,
    loadingMore,
    error,
    isCreating,
    isDetailOpenOnMobile,
    selectedCommentId,
    showDeleteConfirm,

    // Actions
    loadFirstPage,
    refresh,
    loadMore,
    openCreate,
    closeCreate,
    selectComment,
    closeDetailOnMobile,
    onCommentCreated,
    updateStatus,
    togglePin,
    toggleFavorite,
    askDelete,
    confirmDelete,
    authorLabel
  }
}
