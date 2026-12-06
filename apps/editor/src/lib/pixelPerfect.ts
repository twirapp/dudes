import { FRAME_SIZE, isInside, readPixel } from '@twirapp/dudes-sprite'
import type { Rgba } from '@twirapp/dudes-sprite'

export type Point = [number, number]

/**
 * Aseprite-style Pixel-Perfect stroke filter:
 * removes intermediate pixels that create 90-degree L-corners on 1px freehand curves.
 */
export function filterPixelPerfect(points: Point[]): Point[] {
  if (points.length <= 2) return points.slice()

  const out: Point[] = [points[0]]
  let i = 1
  while (i < points.length - 1) {
    const prev = out[out.length - 1]
    const curr = points[i]
    const next = points[i + 1]

    const dx1 = Math.abs(curr[0] - prev[0])
    const dy1 = Math.abs(curr[1] - prev[1])
    const dx2 = Math.abs(next[0] - curr[0])
    const dy2 = Math.abs(next[1] - curr[1])
    const dxSpan = Math.abs(next[0] - prev[0])
    const dySpan = Math.abs(next[1] - prev[1])

    const isOrthogonalCorner =
      dx1 + dy1 === 1 && dx2 + dy2 === 1 && dxSpan === 1 && dySpan === 1

    if (isOrthogonalCorner) {
      i++
      continue
    }

    out.push(curr)
    i++
  }

  out.push(points[points.length - 1])
  return out
}

/**
 * Generates all integer points along a Bresenham segment from (x0, y0) to (x1, y1).
 */
export function bresenhamPoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): Point[] {
  const result: Point[] = []
  let x = x0
  let y = y0
  const dx = Math.abs(x1 - x0)
  const dy = -Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let error = dx + dy

  while (true) {
    result.push([x, y])
    if (x === x1 && y === y1) break
    const doubled = 2 * error
    if (doubled >= dy) {
      error += dy
      x += sx
    }
    if (doubled <= dx) {
      error += dx
      y += sy
    }
  }

  return result
}

/**
 * Snaps an endpoint to 0°, 45°, or 90° from (x0, y0) — Shift+Line behavior in Aseprite.
 */
export function snapLinePoint(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): Point {
  const dx = x1 - x0
  const dy = y1 - y0
  const adx = Math.abs(dx)
  const ady = Math.abs(dy)
  if (adx === 0 && ady === 0) return [x1, y1]

  if (adx > ady * 2) return [x1, y0]
  if (ady > adx * 2) return [x0, y1]

  const d = Math.max(adx, ady)
  return [x0 + Math.sign(dx) * d, y0 + Math.sign(dy) * d]
}

/**
 * Constrains a shape drag to a 1:1 square/circle when Shift is held.
 */
export function constrainSquarePoint(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): Point {
  const dx = x1 - x0
  const dy = y1 - y0
  const side = Math.max(Math.abs(dx), Math.abs(dy))
  return [
    x0 + (dx >= 0 ? side : -side),
    y0 + (dy >= 0 ? side : -side)
  ]
}

/**
 * Square/circular pixel brush stamp offsets centered on (0, 0).
 */
export function brushOffsets(size: number): Point[] {
  const clamped = Math.max(1, Math.min(5, Math.round(size)))
  if (clamped === 1) return [[0, 0]]

  const start = -Math.floor((clamped - 1) / 2)
  const end = start + clamped - 1
  const points: Point[] = []

  for (let dy = start; dy <= end; dy++) {
    for (let dx = start; dx <= end; dx++) {
      // Round corners for sizes >= 3 so 3px/5px brushes feel circular like Aseprite
      if (clamped >= 3 && Math.abs(dx) === Math.abs(end) && Math.abs(dy) === Math.abs(end)) {
        if (dx === start || dx === end) {
          if (dy === start || dy === end) continue
        }
      }
      points.push([dx, dy])
    }
  }

  return points
}

/**
 * Expands a coordinate across active X/Y symmetry axes.
 * Axis value is in pixel-edge coordinates (16 = exact center of 32px canvas).
 */
export function expandSymmetry(
  x: number,
  y: number,
  symX: boolean,
  symY: boolean,
  axisX = FRAME_SIZE / 2,
  axisY = FRAME_SIZE / 2
): Point[] {
  const points: Point[] = [[x, y]]
  const mx = Math.round(axisX * 2 - 1 - x)
  const my = Math.round(axisY * 2 - 1 - y)

  if (symX && mx !== x) points.push([mx, y])
  if (symY && my !== y) points.push([x, my])
  if (symX && symY && (mx !== x || my !== y)) points.push([mx, my])

  return points
}

/**
 * Adjusts RGB brightness of a non-transparent pixel by `delta` (-255..255).
 * Preserves grayscale (R=G=B) so shading works safely on Twir's body layer.
 */
export function shadeRgba(color: Rgba, delta: number): Rgba {
  const alpha = color & 0xff
  if (alpha === 0) return color

  const clamp = (v: number) => Math.max(0, Math.min(255, v))
  const r = clamp(((color >>> 24) & 0xff) + delta)
  const g = clamp(((color >>> 16) & 0xff) + delta)
  const b = clamp(((color >>> 8) & 0xff) + delta)
  return (((r << 24) | (g << 16) | (b << 8) | alpha) >>> 0) as Rgba
}

/**
 * Builds a 32x32 selection mask (Uint8Array of 0/1) for Magic Wand.
 */
export function magicWandMask(
  frameData: Uint8Array,
  startX: number,
  startY: number,
  contiguous: boolean
): Uint8Array {
  const mask = new Uint8Array(FRAME_SIZE * FRAME_SIZE)
  if (!isInside(startX, startY)) return mask

  const target = readPixel(frameData, startX, startY)

  if (!contiguous) {
    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        if (readPixel(frameData, x, y) === target) {
          mask[y * FRAME_SIZE + x] = 1
        }
      }
    }
    return mask
  }

  const stack: Point[] = [[startX, startY]]
  while (stack.length > 0) {
    const [cx, cy] = stack.pop()!
    if (!isInside(cx, cy)) continue
    const idx = cy * FRAME_SIZE + cx
    if (mask[idx]) continue
    if (readPixel(frameData, cx, cy) !== target) continue

    mask[idx] = 1
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1])
  }

  return mask
}

export function selectionBoundsFromMask(
  mask: Uint8Array | null
): { x: number; y: number; width: number; height: number } | null {
  if (!mask) return null
  let minX = FRAME_SIZE
  let minY = FRAME_SIZE
  let maxX = -1
  let maxY = -1

  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      if (!mask[y * FRAME_SIZE + x]) continue
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }

  if (maxX < minX || maxY < minY) return null
  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1
  }
}
