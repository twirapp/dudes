import { expect, it } from 'vitest'

import { createFrame, rgba, writePixel } from '@twirapp/dudes-sprite'

import {
  brushOffsets,
  constrainSquarePoint,
  expandSymmetry,
  filterPixelPerfect,
  magicWandMask,
  selectionBoundsFromMask,
  shadeRgba,
  snapLinePoint
} from '../src/lib/pixelPerfect.js'

it('removes L-shaped corners in pixel-perfect mode', () => {
  expect(
    filterPixelPerfect([
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 1]
    ])
  ).toEqual([
    [0, 0],
    [1, 1],
    [2, 1]
  ])
})

it('snaps lines to 0/45/90 degrees and constrains squares', () => {
  expect(snapLinePoint(5, 5, 15, 6)).toEqual([15, 5])
  expect(snapLinePoint(5, 5, 6, 15)).toEqual([5, 15])
  expect(snapLinePoint(5, 5, 10, 9)).toEqual([10, 10])
  expect(constrainSquarePoint(5, 5, 8, 12)).toEqual([12, 12])
})

it('expands symmetry and brush footprints', () => {
  expect(expandSymmetry(2, 3, true, false)).toEqual([
    [2, 3],
    [29, 3]
  ])
  expect(expandSymmetry(2, 3, true, true)).toHaveLength(4)
  expect(brushOffsets(1)).toEqual([[0, 0]])
  expect(brushOffsets(3).length).toBe(5)
})

it('shades pixels while preserving grayscale and alpha', () => {
  const gray = rgba(100, 100, 100)
  expect(shadeRgba(gray, 20)).toBe(rgba(120, 120, 120))
  expect(shadeRgba(gray, -150)).toBe(rgba(0, 0, 0))
  expect(shadeRgba(0, 20)).toBe(0)
})

it('selects contiguous vs global pixels with magic wand', () => {
  const frame = createFrame()
  writePixel(frame, 1, 1, rgba(255, 0, 0))
  writePixel(frame, 2, 1, rgba(255, 0, 0))
  writePixel(frame, 10, 10, rgba(255, 0, 0))

  const contiguous = magicWandMask(frame, 1, 1, true)
  expect(selectionBoundsFromMask(contiguous)).toEqual({
    x: 1,
    y: 1,
    width: 2,
    height: 1
  })

  const global = magicWandMask(frame, 1, 1, false)
  expect(selectionBoundsFromMask(global)).toEqual({
    x: 1,
    y: 1,
    width: 10,
    height: 10
  })
})
