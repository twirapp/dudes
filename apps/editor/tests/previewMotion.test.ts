import { expect, it } from 'vitest'

import { resolvePreviewState } from '../src/lib/previewMotion.js'

it('loops run frames with horizontal flip for walk-left and normal for walk-right', () => {
  const left = resolvePreviewState('walk-left', 125, 8)
  const right = resolvePreviewState('walk-right', 125, 8)

  expect(left.flipX).toBe(true)
  expect(right.flipX).toBe(false)
  expect(left.frame).toBeGreaterThanOrEqual(6)
  expect(left.frame).toBeLessThanOrEqual(8)
  expect(right.frame).toBe(left.frame)
  expect(left.groundOffsetX).toBeGreaterThan(0)
  expect(right.groundOffsetX).toBeLessThan(0)
})

it('animates a full jump-fall-land arc for jump-loop', () => {
  const start = resolvePreviewState('jump-loop', 0, 8)
  const rising = resolvePreviewState('jump-loop', 450, 8)
  const apex = resolvePreviewState('jump-loop', 760, 8)
  const falling = resolvePreviewState('jump-loop', 1050, 8)
  const land = resolvePreviewState('jump-loop', 1400, 8)

  expect(start).toMatchObject({ frame: 0, offsetY: 0 })
  expect(rising.frame).toBe(3)
  expect(rising.offsetY).toBeLessThan(0)
  expect(apex.offsetY).toBeLessThan(rising.offsetY)
  expect(falling.frame).toBe(4)
  expect(falling.offsetY).toBeLessThan(0)
  expect(land).toMatchObject({ frame: 5, offsetY: 0 })
})
