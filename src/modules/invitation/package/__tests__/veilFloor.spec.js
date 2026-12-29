import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const css = readFileSync('src/modules/invitation/package/engine.css', 'utf8').replace(/\r\n/g, '\n')

describe('engine veil colour (B-5)', () => {
  const block = css.match(/@supports \(color: rgb\(from red r g b \/ 1\)\) \{\n {2}\.inv-sec-img__veil \{\n([^}]*)\}/)

  it('forces the veil colour opaque and falls back to the invitation surface when it is transparent', () => {
    expect(block).not.toBeNull()
    expect(block[1]).toContain('--_c1: rgb(from color-mix(in srgb, var(--pkg-veil-color, var(--pkg-veil, var(--inv-surface, #fff))) 99.99%, var(--inv-surface, #fff)) r g b / 1)')
  })

  it('keeps the plain declaration for browsers without relative colours, and the floor in the alpha', () => {
    expect(css).toContain('--_c1: var(--pkg-veil-color, var(--pkg-veil, var(--inv-surface, #fff)));')
    expect(css).toContain('--_a: max(var(--inv-veil-floor, 0.6)')
  })
})
