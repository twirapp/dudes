import { expect, it } from 'vitest'

import {
  colliderHandleAt,
  defaultCollider,
  dragCollider
} from '../src/index.js'

it('moves the box and keeps it inside the frame', () => {
  const start = defaultCollider()

  expect(dragCollider(start, 'move', 2, 1)).toEqual({
    x: 10,
    y: 4,
    width: 16,
    height: 22
  })
  expect(dragCollider(start, 'move', -20, 0)).toEqual({
    x: 0,
    y: 3,
    width: 16,
    height: 22
  })
  expect(dragCollider(start, 'move', 40, 40)).toEqual({
    x: 16,
    y: 10,
    width: 16,
    height: 22
  })
})

it('resizes from an edge and refuses a zero-size box', () => {
  const start = defaultCollider()

  expect(dragCollider(start, 'e', 4, 0)).toEqual({
    x: 8,
    y: 3,
    width: 20,
    height: 22
  })
  expect(dragCollider(start, 'w', 30, 0)).toEqual({
    x: 23,
    y: 3,
    width: 1,
    height: 22
  })
  expect(dragCollider(start, 'n', 0, 40)).toEqual({
    x: 8,
    y: 24,
    width: 16,
    height: 1
  })
})

it('hits corners before edges and the interior as a move', () => {
  const box = { x: 4, y: 6, width: 8, height: 10 }

  expect(colliderHandleAt(box, 4, 6)).toBe('nw')
  expect(colliderHandleAt(box, 11, 15)).toBe('se')
  expect(colliderHandleAt(box, 4, 10)).toBe('w')
  expect(colliderHandleAt(box, 8, 6)).toBe('n')
  expect(colliderHandleAt(box, 7, 10)).toBe('move')
  expect(colliderHandleAt(box, 3, 10)).toBeNull()
  expect(colliderHandleAt({ x: 2, y: 2, width: 1, height: 1 }, 2, 2)).toBe(
    'move'
  )
})
