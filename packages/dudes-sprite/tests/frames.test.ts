import { expect, it } from 'vitest'

import {
  clearFrame,
  copyFrame,
  copyLayerFrame,
  createDocument,
  frameAt,
  frameAtTag,
  getFrameTag,
  getPixel,
  isCelEmpty,
  isLayerEmpty,
  mirrorFrame,
  mirrorLayerFrame,
  rotateLayerFrame,
  setPixel,
  shiftFrame,
  shiftLayerFrame
} from '../src/index.js'

const RED = 0xff0000ff
const BLUE = 0x0000ffff

it('copies every layer of a frame', () => {
  const doc = createDocument('T')
  setPixel(doc, 'body', 0, 1, 1, RED)
  copyFrame(doc, 0, 1)

  expect(getPixel(doc, 'body', 1, 1, 1)).toBe(RED)
  expect(getPixel(doc, 'body', 0, 1, 1)).toBe(RED)
})

it('shifts without wrapping and clears vacated pixels', () => {
  const doc = createDocument('T')
  setPixel(doc, 'body', 0, 0, 0, RED)
  setPixel(doc, 'body', 0, 31, 0, BLUE)

  shiftFrame(doc, 0, 1, 0)
  expect(getPixel(doc, 'body', 0, 1, 0)).toBe(RED)
  expect(getPixel(doc, 'body', 0, 0, 0)).toBe(0)
  expect(getPixel(doc, 'body', 0, 31, 0)).toBe(0)

  shiftFrame(doc, 0, 0, 1)
  expect(getPixel(doc, 'body', 0, 1, 1)).toBe(RED)
  expect(getPixel(doc, 'body', 0, 1, 0)).toBe(0)
})

it('mirrors horizontally and vertically', () => {
  const doc = createDocument('T')
  setPixel(doc, 'body', 0, 0, 0, RED)
  mirrorFrame(doc, 0, 'horizontal')

  expect(getPixel(doc, 'body', 0, 31, 0)).toBe(RED)
  expect(getPixel(doc, 'body', 0, 0, 0)).toBe(0)

  setPixel(doc, 'body', 0, 0, 1, BLUE)
  mirrorFrame(doc, 0, 'vertical')
  expect(getPixel(doc, 'body', 0, 0, 30)).toBe(BLUE)
})

it('clears one layer or the whole frame', () => {
  const doc = createDocument('T')
  setPixel(doc, 'body', 2, 0, 0, RED)
  setPixel(doc, 'eyes', 2, 0, 0, RED)

  clearFrame(doc, 2, 'body')
  expect(getPixel(doc, 'body', 2, 0, 0)).toBe(0)
  expect(getPixel(doc, 'eyes', 2, 0, 0)).toBe(RED)

  clearFrame(doc, 2)
  expect(getPixel(doc, 'eyes', 2, 0, 0)).toBe(0)
})

it('maps elapsed time to engine frames', () => {
  expect(
    [0, 299, 300, 899, 900, 999, 1499, 1500].map(frameAt)
  ).toEqual([0, 0, 1, 2, 3, 3, 8, 0])
})

it('copies a single layer frame without touching other layers', () => {
  const doc = createDocument('T')
  setPixel(doc, 'body', 0, 1, 1, RED)
  setPixel(doc, 'eyes', 0, 2, 2, BLUE)

  copyLayerFrame(doc, 'body', 0, 3)

  expect(getPixel(doc, 'body', 3, 1, 1)).toBe(RED)
  expect(getPixel(doc, 'eyes', 3, 2, 2)).toBe(0)
})

it('detects empty vs populated layers', () => {
  const doc = createDocument('T')
  expect(isLayerEmpty(doc, 'hat')).toBe(true)

  setPixel(doc, 'hat', 5, 10, 10, RED)
  expect(isLayerEmpty(doc, 'hat')).toBe(false)
})

it('resolves frame tags and animates within a single tag', () => {
  expect([0, 2, 3, 4, 5, 6, 8].map(getFrameTag)).toEqual([
    'idle',
    'idle',
    'jump',
    'fall',
    'land',
    'run',
    'run'
  ])

  expect([0, 299, 300, 600, 900].map((t) => frameAtTag('idle', t))).toEqual([
    0, 0, 1, 2, 0
  ])
  expect([0, 99, 100, 200, 300].map((t) => frameAtTag('run', t))).toEqual([
    6, 6, 7, 8, 6
  ])
  expect(frameAtTag('jump', 500)).toBe(3)
  expect([0, 249, 250, 500].map((t) => frameAtTag('run', t, 4))).toEqual([
    6, 6, 7, 8
  ])
})

it('supports single-cel empty checks, shift, mirror, and 90-degree rotation', () => {
  const doc = createDocument('T')
  expect(isCelEmpty(doc, 'eyes', 0)).toBe(true)

  setPixel(doc, 'eyes', 0, 1, 2, RED)
  setPixel(doc, 'body', 0, 1, 2, BLUE)
  expect(isCelEmpty(doc, 'eyes', 0)).toBe(false)

  shiftLayerFrame(doc, 'eyes', 0, 2, 1)
  expect(getPixel(doc, 'eyes', 0, 3, 3)).toBe(RED)
  expect(getPixel(doc, 'body', 0, 1, 2)).toBe(BLUE)

  mirrorLayerFrame(doc, 'eyes', 0, 'horizontal')
  expect(getPixel(doc, 'eyes', 0, 28, 3)).toBe(RED)

  rotateLayerFrame(doc, 'eyes', 0, 'cw')
  expect(getPixel(doc, 'eyes', 0, 28, 28)).toBe(RED)
})
