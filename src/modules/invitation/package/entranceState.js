/** Shared by the entrance engine (entrance.js) and the integrity guard: the state the engine publishes on `.inv-root`. */
export const ENTRANCE_ATTR = 'data-inv-entrance'
export const PENDING_ATTR = 'data-e-pending'

/** True while the gate is up or the choreography runs: the page is staged, so the guard must not measure it. */
export function entranceActive(el) {
  const state = el?.getAttribute?.(ENTRANCE_ATTR)
  return state === 'gate' || state === 'running'
}
