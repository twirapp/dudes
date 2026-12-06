import { expect, it } from 'vitest'

import {
  hasSeenTour,
  markTourSeen,
  TOUR_STEPS,
  TOUR_STORAGE_KEY
} from '../src/lib/tour.js'

it('defines a concise 6-step tour with unique ids and targets', () => {
  expect(TOUR_STEPS.length).toBe(6)
  const ids = new Set(TOUR_STEPS.map((s) => s.id))
  const targets = new Set(TOUR_STEPS.map((s) => s.target))
  expect(ids.size).toBe(TOUR_STEPS.length)
  expect(targets.size).toBe(TOUR_STEPS.length)
})

it('persists seen state in storage', () => {
  const map = new Map<string, string>()
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    }
  }

  expect(hasSeenTour(storage)).toBe(false)
  markTourSeen(storage)
  expect(map.get(TOUR_STORAGE_KEY)).toBe('1')
  expect(hasSeenTour(storage)).toBe(true)
})
