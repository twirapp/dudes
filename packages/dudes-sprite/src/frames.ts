import {
  FRAME_COUNT,
  FRAME_DURATIONS,
  FRAME_SIZE,
  FRAME_TAGS,
  LAYERS,
  LOOP_DURATION
} from './constants.js'
import { assertFrame, assertLayer } from './document.js'
import type { FrameTag, Layer, SpriteDocument } from './types.js'

export function copyFrame(
  doc: SpriteDocument,
  from: number,
  to: number
): void {
  assertFrame(from)
  assertFrame(to)

  for (const layer of LAYERS) {
    doc.layers[layer][to].set(doc.layers[layer][from])
  }
}

export function copyLayerFrame(
  doc: SpriteDocument,
  layer: Layer,
  from: number,
  to: number
): void {
  assertLayer(layer)
  assertFrame(from)
  assertFrame(to)
  doc.layers[layer][to].set(doc.layers[layer][from])
}

export function isCelEmpty(
  doc: SpriteDocument,
  layer: Layer,
  frame: number
): boolean {
  assertLayer(layer)
  assertFrame(frame)
  const data = doc.layers[layer][frame]
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== 0) return false
  }
  return true
}

export function isLayerEmpty(doc: SpriteDocument, layer: Layer): boolean {
  assertLayer(layer)
  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    if (!isCelEmpty(doc, layer, frame)) return false
  }
  return true
}

export function shiftLayerFrame(
  doc: SpriteDocument,
  layer: Layer,
  frame: number,
  dx: number,
  dy: number
): void {
  assertLayer(layer)
  assertFrame(frame)

  const data = doc.layers[layer][frame]
  const source = data.slice()
  data.fill(0)

  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      const targetX = x + dx
      const targetY = y + dy
      if (
        targetX < 0 ||
        targetX >= FRAME_SIZE ||
        targetY < 0 ||
        targetY >= FRAME_SIZE
      ) {
        continue
      }

      const fromIndex = (y * FRAME_SIZE + x) * 4
      const toIndex = (targetY * FRAME_SIZE + targetX) * 4
      data.set(source.subarray(fromIndex, fromIndex + 4), toIndex)
    }
  }
}

export function mirrorLayerFrame(
  doc: SpriteDocument,
  layer: Layer,
  frame: number,
  axis: 'horizontal' | 'vertical'
): void {
  assertLayer(layer)
  assertFrame(frame)

  const data = doc.layers[layer][frame]
  const source = data.slice()

  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      const fromX = axis === 'horizontal' ? FRAME_SIZE - 1 - x : x
      const fromY = axis === 'vertical' ? FRAME_SIZE - 1 - y : y
      const fromIndex = (fromY * FRAME_SIZE + fromX) * 4
      const toIndex = (y * FRAME_SIZE + x) * 4
      data.set(source.subarray(fromIndex, fromIndex + 4), toIndex)
    }
  }
}

export function rotateLayerFrame(
  doc: SpriteDocument,
  layer: Layer,
  frame: number,
  direction: 'cw' | 'ccw'
): void {
  assertLayer(layer)
  assertFrame(frame)

  const data = doc.layers[layer][frame]
  const source = data.slice()

  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      const targetX = direction === 'cw' ? FRAME_SIZE - 1 - y : y
      const targetY = direction === 'cw' ? x : FRAME_SIZE - 1 - x
      const fromIndex = (y * FRAME_SIZE + x) * 4
      const toIndex = (targetY * FRAME_SIZE + targetX) * 4
      data.set(source.subarray(fromIndex, fromIndex + 4), toIndex)
    }
  }
}

export function getFrameTag(frame: number): FrameTag {
  assertFrame(frame)
  const tag = FRAME_TAGS.find((entry) => frame >= entry.from && frame <= entry.to)
  return tag?.name ?? 'idle'
}

export function frameAtTag(
  tag: FrameTag,
  elapsedMs: number,
  fps?: number
): number {
  const def = FRAME_TAGS.find((entry) => entry.name === tag)
  if (!def) {
    throw new RangeError(`unknown frame tag: ${String(tag)}`)
  }

  const count = def.to - def.from + 1
  if (count <= 1) return def.from

  const frameDuration =
    fps !== undefined && Number.isFinite(fps) && fps > 0
      ? 1000 / fps
      : def.duration
  const total = frameDuration * count
  const remaining = ((elapsedMs % total) + total) % total
  const offset = Math.min(count - 1, Math.floor(remaining / frameDuration))
  return def.from + offset
}

export function shiftFrame(
  doc: SpriteDocument,
  frame: number,
  dx: number,
  dy: number
): void {
  assertFrame(frame)

  for (const layer of LAYERS) {
    const data = doc.layers[layer][frame]
    const source = data.slice()
    data.fill(0)

    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        const targetX = x + dx
        const targetY = y + dy
        const isInside =
          targetX >= 0 &&
          targetX < FRAME_SIZE &&
          targetY >= 0 &&
          targetY < FRAME_SIZE

        if (!isInside) continue

        const fromIndex = (y * FRAME_SIZE + x) * 4
        const toIndex = (targetY * FRAME_SIZE + targetX) * 4
        data.set(source.subarray(fromIndex, fromIndex + 4), toIndex)
      }
    }
  }
}

export function mirrorFrame(
  doc: SpriteDocument,
  frame: number,
  axis: 'horizontal' | 'vertical'
): void {
  assertFrame(frame)

  for (const layer of LAYERS) {
    const data = doc.layers[layer][frame]
    const source = data.slice()

    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        const fromX = axis === 'horizontal' ? FRAME_SIZE - 1 - x : x
        const fromY = axis === 'vertical' ? FRAME_SIZE - 1 - y : y
        const fromIndex = (fromY * FRAME_SIZE + fromX) * 4
        const toIndex = (y * FRAME_SIZE + x) * 4
        data.set(
          source.subarray(fromIndex, fromIndex + 4),
          toIndex
        )
      }
    }
  }
}

export function clearFrame(
  doc: SpriteDocument,
  frame: number,
  layer?: Layer
): void {
  assertFrame(frame)
  if (layer) assertLayer(layer)

  const layers = layer ? [layer] : LAYERS
  for (const currentLayer of layers) {
    doc.layers[currentLayer][frame].fill(0)
  }
}

export function frameAt(elapsedMs: number): number {
  let remaining = ((elapsedMs % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION

  for (let frame = 0; frame < FRAME_DURATIONS.length; frame++) {
    const duration = FRAME_DURATIONS[frame]
    if (remaining < duration) return frame
    remaining -= duration
  }

  return FRAME_DURATIONS.length - 1
}
