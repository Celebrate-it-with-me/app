/** One sound at a time: whoever starts playing announces itself and the others pause. */
export const AUDIO_EVENT = 'inv:audio-play'

/** The entrance gate asks the background music to start: the tap that opens the invitation is the gesture that allows sound. */
export const MUSIC_START_EVENT = 'inv:music-start'

export function requestMusicStart() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(MUSIC_START_EVENT))
}

export function announceAudio(source) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(AUDIO_EVENT, { detail: { source } }))
}
