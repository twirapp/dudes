import { COLLIDER, FRAME_SIZE } from './constants.js'
import type { ColliderBox } from './types.js'

export type ColliderHandle =
  | 'move'
  | 'n'
  | 's'
  | 'e'
  | 'w'
  | 'nw'
  | 'ne'
  | 'sw'
  | 'se'

export function defaultCollider(): ColliderBox {
  return {
    x: COLLIDER.x,
    y: COLLIDER.y,
    width: COLLIDER.width,
    height: COLLIDER.height
  }
}

export function colliderEquals(a: ColliderBox, b: ColliderBox): boolean {
  return (
    a.x === b.x &&
    a.y === b.y &&
    a.width === b.width &&
    a.height === b.height
  )
}

/** Returns the default box when `value` is missing or not a rect inside the frame. */
export function parseCollider(value: unknown): ColliderBox {
  if (!value || typeof value !== 'object') return defaultCollider()

  const box = value as Record<string, unknown>
  const { x, y, width, height } = box

  if (
    !isOrigin(x) ||
    !isOrigin(y) ||
    !isSpan(width) ||
    !isSpan(height) ||
    x + width > FRAME_SIZE ||
    y + height > FRAME_SIZE
  ) {
    return defaultCollider()
  }

  return { x, y, width, height }
}

export function colliderHandleAt(
  box: ColliderBox,
  x: number,
  y: number
): ColliderHandle | null {
  const right = box.x + box.width - 1
  const bottom = box.y + box.height - 1
  if (x < box.x || x > right || y < box.y || y > bottom) return null
  if (box.width === 1 && box.height === 1) return 'move'

  const onLeft = x === box.x
  const onRight = x === right
  const onTop = y === box.y
  const onBottom = y === bottom

  if (onTop && onLeft) return 'nw'
  if (onTop && onRight) return 'ne'
  if (onBottom && onLeft) return 'sw'
  if (onBottom && onRight) return 'se'
  if (onLeft) return 'w'
  if (onRight) return 'e'
  if (onTop) return 'n'
  if (onBottom) return 's'
  return 'move'
}

export function dragCollider(
  start: ColliderBox,
  handle: ColliderHandle,
  dx: number,
  dy: number
): ColliderBox {
  if (handle === 'move') {
    let x = start.x + dx
    let y = start.y + dy
    if (x < 0) x = 0
    if (y < 0) y = 0
    if (x + start.width > FRAME_SIZE) x = FRAME_SIZE - start.width
    if (y + start.height > FRAME_SIZE) y = FRAME_SIZE - start.height
    return { x, y, width: start.width, height: start.height }
  }

  let x0 = start.x
  let y0 = start.y
  let x1 = start.x + start.width
  let y1 = start.y + start.height
  const movesWest = handle === 'w' || handle === 'nw' || handle === 'sw'
  const movesEast = handle === 'e' || handle === 'ne' || handle === 'se'
  const movesNorth = handle === 'n' || handle === 'nw' || handle === 'ne'
  const movesSouth = handle === 's' || handle === 'sw' || handle === 'se'

  if (movesWest) x0 += dx
  if (movesEast) x1 += dx
  if (movesNorth) y0 += dy
  if (movesSouth) y1 += dy

  if (x1 < x0 + 1) {
    if (movesWest) x0 = x1 - 1
    else x1 = x0 + 1
  }
  if (y1 < y0 + 1) {
    if (movesNorth) y0 = y1 - 1
    else y1 = y0 + 1
  }

  if (x0 < 0) x0 = 0
  if (y0 < 0) y0 = 0
  if (x1 > FRAME_SIZE) x1 = FRAME_SIZE
  if (y1 > FRAME_SIZE) y1 = FRAME_SIZE

  if (x1 < x0 + 1) {
    if (movesWest) x0 = Math.max(0, x1 - 1)
    else x1 = Math.min(FRAME_SIZE, x0 + 1)
  }
  if (y1 < y0 + 1) {
    if (movesNorth) y0 = Math.max(0, y1 - 1)
    else y1 = Math.min(FRAME_SIZE, y0 + 1)
  }

  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
}

function isOrigin(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < FRAME_SIZE
  )
}

function isSpan(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= FRAME_SIZE
  )
}
