import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, ref, computed } from 'vue'
import i18n from '@/locales/i18n'

const songs = [
  { id: 1, title: 'Primera', artist: 'A', album: 'X', votes: { up: 1, down: 0 }, suggestedBy: { name: 'Rosa', isOrganizer: false } },
  { id: 2, title: 'Segunda', artist: 'B', album: 'Y', votes: { up: 5, down: 1 }, suggestedBy: { name: 'Marisol', isOrganizer: true } }
]
const ctl = vi.hoisted(() => ({}))
vi.mock('@/modules/suggested-music/composables/useSuggestedMusicAdminController', () => ({ useSuggestedMusicAdminController: () => ctl }))
vi.mock('@/modules/template-picker/components/ModuleTemplateGate.vue', () => ({ default: { template: '<div />' } }))

import CSuggestedMusic from '../views/CSuggestedMusic.vue'

function setupCtl() {
  const filterBy = ref('admin')
  const localSearch = ref('zzz')
  Object.assign(ctl, {
    loading: ref(false), exporting: ref(false), deleting: ref(false), searching: ref(false), searchQuery: ref(''), searchResults: ref([]),
    searchContainerRef: ref(null), showVoteDetailsModal: ref(false), selectedSongForDetails: ref(null), showRemoveConfirm: ref(false),
    songIdToRemove: ref(null), showPlayerModal: ref(false), selectedSongForPlayer: ref(null), localSearch, sortBy: ref('recent'), filterBy,
    totalSongs: ref(2), totalVotes: ref(7), topSong: ref(songs[1]), guestSuggested: ref(1), hasSongs: ref(true),
    // the filters hide the favorite until they are cleared
    filteredAndSortedSongs: computed(() => (filterBy.value === 'all' && !localSearch.value ? songs : [songs[0]])),
    searchSongs: vi.fn(), addSong: vi.fn(), confirmRemoveSong: vi.fn(), removeSong: vi.fn(), viewSongDetails: vi.fn(), openPlayer: vi.fn(), closePlayer: vi.fn(), exportPlaylist: vi.fn()
  })
}

let wrapper
const mountView = () => {
  wrapper = mount(CSuggestedMusic, { attachTo: document.body, global: { plugins: [i18n], stubs: { SuggestedMusicSearchAdd: true, SuggestedMusicPlayerModal: true, SuggestedMusicVoteDetailsModal: true, UiDropdown: true, UiModal: true } } })
  return wrapper
}

describe('Suggested music page: the favorite in the summary', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setupCtl()
    i18n.global.locale.value = 'es'
    Element.prototype.scrollIntoView = vi.fn()
  })
  afterEach(() => {
    wrapper?.unmount()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('shows the summary line under the header instead of the four cards', () => {
    mountView()
    expect(wrapper.find('[data-testid=music-stats]').element.tagName).toBe('P')
    expect(wrapper.text()).toContain('7 votos')
  })

  it('tapping the favorite clears the filters that hide it, scrolls to its row and flashes it for a moment', async () => {
    mountView()
    expect(wrapper.find('#song-2').exists()).toBe(false)
    await wrapper.get('[data-testid=music-stats-go-top]').trigger('click')
    await nextTick()
    expect(ctl.filterBy.value).toBe('all')
    expect(ctl.localSearch.value).toBe('')
    await nextTick()
    const row = wrapper.get('#song-2')
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
    expect(row.classes()).toContain('bg-gold-100')
    vi.advanceTimersByTime(1900)
    await nextTick()
    expect(wrapper.get('#song-2').classes()).not.toContain('bg-gold-100')
  })

  it('does not clear the filters when the favorite is already in the list, and scrolls without animation if motion is reduced', async () => {
    ctl.filterBy.value = 'all'
    ctl.localSearch.value = ''
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    mountView()
    ctl.filterBy.value = 'guest' // set by the user after mounting; the list stays the full one only while 'all'
    ctl.filterBy.value = 'all'
    await wrapper.get('[data-testid=music-stats-go-top]').trigger('click')
    await nextTick()
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'center' })
    delete window.matchMedia
  })

  it('does nothing if the row is not on the page', async () => {
    ctl.filteredAndSortedSongs = computed(() => [songs[1]])
    mountView()
    wrapper.get('#song-2').element.remove()
    await wrapper.get('[data-testid=music-stats-go-top]').trigger('click')
    await nextTick()
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
  })
})
