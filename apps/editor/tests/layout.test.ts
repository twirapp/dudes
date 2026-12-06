import { expect, it } from 'vitest'

import {
  clampInspectorWidth,
  clampTimelineHeight,
  DEFAULT_INSPECTOR_WIDTH,
  DEFAULT_TIMELINE_HEIGHT,
  INSPECTOR_WIDTH_KEY,
  loadPanelSize,
  MAX_INSPECTOR_WIDTH,
  MAX_TIMELINE_HEIGHT,
  MIN_INSPECTOR_WIDTH,
  MIN_TIMELINE_HEIGHT,
  savePanelSize
} from '../src/lib/layout.js'

it('clamps inspector width to min, max, and viewport limits', () => {
  expect(clampInspectorWidth(100, 1440)).toBe(MIN_INSPECTOR_WIDTH)
  expect(clampInspectorWidth(900, 1440)).toBe(MAX_INSPECTOR_WIDTH)
  expect(clampInspectorWidth(340, 1440)).toBe(340)
  expect(clampInspectorWidth(500, 650)).toBe(310)
  expect(clampInspectorWidth(Number.NaN, 1440)).toBe(DEFAULT_INSPECTOR_WIDTH)
})

it('clamps timeline height to min, max, and viewport limits', () => {
  expect(clampTimelineHeight(40, 900)).toBe(MIN_TIMELINE_HEIGHT)
  expect(clampTimelineHeight(120, 900)).toBe(MIN_TIMELINE_HEIGHT)
  expect(clampTimelineHeight(800, 900)).toBe(MAX_TIMELINE_HEIGHT)
  expect(clampTimelineHeight(260, 900)).toBe(260)
  expect(clampTimelineHeight(500, 560)).toBe(300)
  expect(clampTimelineHeight(Number.NaN, 900)).toBe(DEFAULT_TIMELINE_HEIGHT)
})

it('loads and saves panel sizes safely in storage', () => {
  const map = new Map<string, string>()
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    }
  }

  expect(
    loadPanelSize(
      INSPECTOR_WIDTH_KEY,
      DEFAULT_INSPECTOR_WIDTH,
      (v) => clampInspectorWidth(v, 1440),
      storage
    )
  ).toBe(DEFAULT_INSPECTOR_WIDTH)

  savePanelSize(INSPECTOR_WIDTH_KEY, 372.4, storage)
  expect(map.get(INSPECTOR_WIDTH_KEY)).toBe('372')

  expect(
    loadPanelSize(
      INSPECTOR_WIDTH_KEY,
      DEFAULT_INSPECTOR_WIDTH,
      (v) => clampInspectorWidth(v, 1440),
      storage
    )
  ).toBe(372)

  map.set(INSPECTOR_WIDTH_KEY, 'not-a-number')
  expect(
    loadPanelSize(
      INSPECTOR_WIDTH_KEY,
      DEFAULT_INSPECTOR_WIDTH,
      (v) => clampInspectorWidth(v, 1440),
      storage
    )
  ).toBe(DEFAULT_INSPECTOR_WIDTH)
})
