import { describe, it, expect, vi, afterEach, beforeAll } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import i18n from '@/locales/i18n'
import { shortName } from '../utils/music'
import SuggestedMusicSongItem from '../components/SuggestedMusicSongItem.vue'
import SuggestedMusicList from '../components/SuggestedMusicList.vue'
import SuggestedMusicStats from '../components/SuggestedMusicStats.vue'

// The dropdown renders its menu in a portal: the stub keeps the trigger and exposes the items it was given.
const UiDropdown = defineComponent({
  props: { items: { type: Array, default: () => [] } },
  setup(props, { slots }) {
    return () => h('div', { 'data-testid': 'dropdown', 'data-items': JSON.stringify(props.items.map(i => i.label)) }, slots.trigger?.())
  }
})

const song = (over = {}) => ({
  id: 7,
  title: 'Carnicero',
  artist: 'Ronkalunga',
  album: 'Carnicero',
  thumbnailUrl: '',
  platformId: '4uLU6hMCjMI75M1A2tKUQC',
  votes: { up: 3, down: 1 },
  suggestedBy: { name: 'Rosa', isOrganizer: false },
  ...over
})
const mountItem = (props = {}) =>
  mount(SuggestedMusicSongItem, { props: { song: song(), position: 4, ...props }, global: { plugins: [i18n], stubs: { UiDropdown } } })

beforeAll(() => {
  i18n.global.locale.value = 'es'
})
afterEach(() => vi.restoreAllMocks())

describe('SuggestedMusicSongItem (playlist row)', () => {
  it('shows the position, title, artist and who suggested it', () => {
    const w = mountItem()
    expect(w.get('[data-testid=song-position]').text()).toBe('4')
    expect(w.get('[data-testid=song-title]').text()).toBe('Carnicero')
    expect(w.text()).toContain('Ronkalunga · Carnicero')
    expect(w.text()).toContain('Sugerida por Rosa')
    expect(w.get('[data-testid=song-origin]').text()).toBe('Invitado')
  })

  it('marks the organizer as "Tú"', () => {
    const w = mountItem({ song: song({ suggestedBy: { name: 'Marisol', isOrganizer: true } }) })
    expect(w.get('[data-testid=song-origin]').text()).toBe('Tú')
  })

  it('tints the votes chip by the net score and labels it with the up and down votes', () => {
    const up = mountItem().get('[data-testid=song-votes]')
    expect(up.text()).toBe('+2')
    expect(up.classes()).toContain('text-success-700')
    expect(up.attributes('aria-label')).toBe('Ver votos de Carnicero: 3 a favor, 1 en contra')
    expect(mountItem({ song: song({ votes: { up: 1, down: 1 } }) }).get('[data-testid=song-votes]').classes()).toContain('text-ink-700')
    expect(mountItem({ song: song({ votes: { up: 0, down: 2 } }) }).get('[data-testid=song-votes]').classes()).toContain('text-danger-700')
  })

  it('flags the top voted song with a chip and a star, the star with an accessible name', () => {
    const w = mountItem()
    expect(w.find('[data-testid=song-top-chip]').text()).toBe('Más votada')
    expect(w.get('[data-testid=song-top-star]').attributes('aria-label')).toBe('Más votada')
    const flat = mountItem({ song: song({ votes: { up: 0, down: 0 } }) })
    expect(flat.find('[data-testid=song-top-chip]').exists()).toBe(false)
    expect(flat.find('[data-testid=song-top-star]').exists()).toBe(false)
  })

  it('plays from the play button and from the cover, and opens the votes from the chip', async () => {
    const w = mountItem()
    await w.get('[data-testid=song-play]').trigger('click')
    await w.get('[data-testid=song-cover-play]').trigger('click')
    expect(w.emitted('play')).toHaveLength(2)
    await w.get('[data-testid=song-votes]').trigger('click')
    expect(w.emitted('details')[0][0].id).toBe(7)
  })

  it('offers play, Spotify, votes and remove in the menu, and leaves Spotify out without a track id', () => {
    const labels = w => JSON.parse(w.get('[data-testid=dropdown]').attributes('data-items'))
    expect(labels(mountItem())).toEqual(['Reproducir', 'Abrir en Spotify', 'Ver votos', 'Eliminar canción'])
    expect(labels(mountItem({ song: song({ platformId: '' }) }))).toEqual(['Reproducir', 'Ver votos', 'Eliminar canción'])
  })

  it('keeps the right column free for the assistant button and names the menu button', () => {
    const w = mountItem()
    expect(w.get('[data-testid=song-row] > div').classes()).toContain('fab-safe')
    expect(w.get('[data-testid=song-menu]').attributes('aria-label')).toBe('Más acciones de Carnicero')
  })
})

describe('SuggestedMusicList', () => {
  const mountList = songs =>
    mount(SuggestedMusicList, { props: { hasSongs: true, songs }, global: { plugins: [i18n], stubs: { UiDropdown } } })

  it('draws the songs as one playlist, numbered in the shown order', () => {
    const w = mountList([song({ id: 1 }), song({ id: 2, title: 'Otra' })])
    expect(w.findAll('[data-testid=song-row]')).toHaveLength(2)
    expect(w.findAll('[data-testid=song-position]').map(p => p.text())).toEqual(['1', '2'])
  })

  it('has four compact tabs with short labels for phones and "Tuyas" for the organizer', () => {
    const w = mountList([song()])
    const tabs = w.findAll('[role=tab]')
    expect(tabs).toHaveLength(4)
    expect(tabs.map(t => t.text())).toEqual(['TodasTodas', 'TuyasTuyas', 'InvitadosDe invitados', 'TopMás votadas'])
  })
})

describe('SuggestedMusicStats', () => {
  const stats = (props = {}) => mount(SuggestedMusicStats, { props: { totalSongs: 2, totalVotes: 5, topSong: song(), guestSuggested: 1, ...props }, global: { plugins: [i18n] } })

  it('is one summary line with the numbers in bold, the favorite and the plurals right', () => {
    const w = stats()
    const line = w.get('[data-testid=music-stats]')
    expect(line.classes()).toEqual(expect.arrayContaining(['flex', 'flex-wrap', 'gap-x-3.5', 'gap-y-1', 'text-sm', 'text-ink-500']))
    expect(line.findAll('b').map(b => b.text())).toEqual(['2', '5', '1'])
    expect(line.findAll(':scope > span').map(x => x.text().replace(/\s+/g, ' '))).toEqual(['2 canciones', '5 votos', 'Favorita: Carnicero (Ronkalunga)', '1 sugerida por invitados'])
    expect(stats({ totalSongs: 1, totalVotes: 1 }).findAll(':scope > span').map(x => x.text().replace(/\s+/g, ' ')).slice(0, 2)).toEqual(['1 canción', '1 voto'])
    expect(stats({ guestSuggested: 3 }).text()).toContain('3 sugeridas por invitados')
  })

  it('the favorite is a button that asks the page to go to that song; without votes there is no favorite', async () => {
    const w = stats()
    const go = w.get('[data-testid=music-stats-go-top]')
    expect(go.classes()).toContain('hit-44')
    expect(go.attributes('aria-label')).toBe('Ir a la canción favorita: Carnicero (Ronkalunga)')
    await go.trigger('click')
    expect(w.emitted('go-top')[0][0].id).toBe(7)
    const none = stats({ topSong: song({ votes: { up: 1, down: 1 } }) })
    expect(none.find('[data-testid=music-stats-go-top]').exists()).toBe(false)
    expect(none.text()).toContain('Favorita: aún no hay')
    expect(stats({ topSong: null }).text()).toContain('aún no hay')
    expect(stats({ topSong: song({ artist: '' }) }).get('[data-testid=music-stats-go-top]').text()).toBe('Carnicero')
  })
})

describe('SuggestedMusicSongItem menu actions', () => {
  const menu = (props = {}) => {
    const w = mount(SuggestedMusicSongItem, { props: { song: song(), position: 1, ...props }, global: { plugins: [i18n] } })
    return { w, items: w.findComponent({ name: 'UiDropdown' }).props('items') }
  }

  it('plays, shows the details and asks to remove, each with the song', () => {
    const { w, items } = menu()
    items.find(i => i.label === 'Reproducir').onSelect()
    items.find(i => i.danger).onSelect()
    items.find(i => i.label.includes('detalle') || i.label.includes('Detalle') || i.label.includes('Ver')).onSelect()
    expect(w.emitted('play')[0][0].id).toBe(7)
    expect(w.emitted('remove')[0]).toEqual([7])
    expect(w.emitted('details')[0][0].id).toBe(7)
  })

  it('opens the song in Spotify in a new tab, and has no such entry without a track id', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const { items } = menu()
    items.find(i => i.label.includes('Spotify')).onSelect()
    expect(open).toHaveBeenCalledWith('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', '_blank', 'noopener')
    expect(menu({ song: song({ platformId: null }) }).items.some(i => i.label.includes('Spotify'))).toBe(false)
  })
})

describe('SuggestedMusicList filters', () => {
  it('reports the filter tab chosen', async () => {
    const w = mount(SuggestedMusicList, { props: { songs: [song()], hasSongs: true, localSearch: '', sortBy: 'newest', filterBy: 'all' }, global: { plugins: [i18n], stubs: { UiDropdown } } })
    const tabs = w.findAll('[role=tab]')
    await tabs[1].trigger('mousedown', { button: 0 })
    expect(w.emitted('update:filterBy')).toHaveLength(1)
    expect(['admin', 'guests', 'top']).toContain(w.emitted('update:filterBy')[0][0])
  })
})

describe('SuggestedMusicSongItem on phones', () => {
  it('reads "por Rosa F." with the origin chip and the votes chip closing the same line', () => {
    const w = mountItem({ song: song({ suggestedBy: { name: 'Rosa Fernández', isOrganizer: false } }) })
    expect(w.get('[data-testid=song-author-short]').text()).toBe('por Rosa F.')
    const phoneVotes = w.get('[data-testid=song-votes-phone]')
    expect(phoneVotes.classes()).toEqual(expect.arrayContaining(['ml-auto', 'md:hidden', 'hit-44']))
    expect(phoneVotes.text()).toBe('+2')
    expect(phoneVotes.element.parentElement).toBe(w.get('[data-testid=song-origin]').element.parentElement)
    expect(w.get('[data-testid=song-votes]').classes()).toEqual(expect.arrayContaining(['hidden', 'md:inline-flex']))
  })

  it('the two votes chips open the details; the menu has a 44 px tap area', async () => {
    const w = mountItem()
    await w.get('[data-testid=song-votes-phone]').trigger('click')
    await w.get('[data-testid=song-votes]').trigger('click')
    expect(w.emitted('details')).toHaveLength(2)
    expect(w.get('[data-testid=song-menu]').classes()).toContain('hit-44')
  })

  it('keeps the title in one line with its full text, artist and album with theirs, and flashes when highlighted', () => {
    const w = mountItem({ song: song({ title: 'Un título larguísimo de canción' }), highlighted: true })
    expect(w.get('[data-testid=song-title]').classes()).toContain('line-clamp-1')
    expect(w.get('[data-testid=song-title]').attributes('title')).toBe('Un título larguísimo de canción')
    expect(w.get('[title="Ronkalunga · Carnicero"]').exists()).toBe(true)
    expect(w.get('[data-testid=song-row]').classes()).toContain('bg-gold-100')
    expect(w.get('[data-testid=song-row]').attributes('id')).toBe('song-7')
    expect(mountItem().get('[data-testid=song-row]').classes()).not.toContain('bg-gold-100')
  })

  it('the third line wraps instead of cutting the name: the votes chip drops first', () => {
    const line = mountItem().get('[data-testid=song-origin]').element.parentElement
    expect(line.className).toEqual(expect.stringContaining('flex-wrap'))
    expect(line.className).toEqual(expect.stringContaining('md:flex-nowrap'))
    expect(line.firstElementChild.className).toEqual(expect.stringContaining('whitespace-nowrap'))
  })

  it('an organizer or an unknown suggester still reads well', () => {
    expect(mountItem({ song: song({ suggestedBy: { name: 'Marisol', isOrganizer: true } }) }).get('[data-testid=song-author-short]').text()).toBe('por Marisol')
    expect(mountItem({ song: song({ suggestedBy: null }) }).get('[data-testid=song-author-short]').text()).toBe('por alguien')
  })
})

describe('SuggestedMusicList', () => {
  const list = (props = {}) => mount(SuggestedMusicList, { props: { hasSongs: true, songs: [song(), song({ id: 8, title: 'Otra' })], ...props }, global: { plugins: [i18n], stubs: { UiDropdown } } })

  it('flashes only the highlighted song', () => {
    const w = list({ highlightId: 8 })
    const rows = w.findAll('[data-testid=song-row]')
    expect(rows[0].classes()).not.toContain('bg-gold-100')
    expect(rows[1].classes()).toContain('bg-gold-100')
  })

  it('search and sort are not narrowed by the assistant button column; the tabs are', () => {
    const w = list()
    expect(w.find('.fab-safe input').exists()).toBe(false)
    expect(w.get('[role=tablist]').element.closest('.fab-safe')).not.toBeNull()
  })
})

describe('shortName', () => {
  it('keeps the first name and the initial of the last one', () => {
    expect(shortName('Rosa Fernández')).toBe('Rosa F.')
    expect(shortName('  ana maría   lópez ')).toBe('ana L.')
    expect(shortName('Marisol')).toBe('Marisol')
    expect(shortName('')).toBe('')
    expect(shortName(null)).toBe('')
  })
})
