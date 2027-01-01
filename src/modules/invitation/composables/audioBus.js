/** One sound at a time: whoever starts playing announces itself and the others pause. */
export const AUDIO_EVENT = 'inv:audio-play'

/** The entrance gate asks the background music to start: the tap that opens the invitation is the gesture that allows sound. */
export const MUSIC_START_EVENT = 'inv:music-start'

// Only ever called from a tap, so there is always a window.
export function requestMusicStart() {
  window.dispatchEvent(new CustomEvent(MUSIC_START_EVENT))
}

export function announceAudio(source) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(AUDIO_EVENT, { detail: { source } }))
}
