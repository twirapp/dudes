export const INSPECTOR_WIDTH_KEY = 'dudes-editor:inspector-width:v1'
export const TIMELINE_HEIGHT_KEY = 'dudes-editor:timeline-height:v1'

export const DEFAULT_INSPECTOR_WIDTH = 284
export const MIN_INSPECTOR_WIDTH = 220
export const MAX_INSPECTOR_WIDTH = 560

export const DEFAULT_TIMELINE_HEIGHT = 316
export const MIN_TIMELINE_HEIGHT = 316
export const MAX_TIMELINE_HEIGHT = 480

const MIN_MAIN_STAGE_WIDTH = 340
const MIN_MAIN_STAGE_HEIGHT = 260

export function clampInspectorWidth(
  width: number,
  viewportWidth?: number
): number {
  const safeWidth = Number.isFinite(width) ? width : DEFAULT_INSPECTOR_WIDTH
  const viewportLimit =
    viewportWidth && Number.isFinite(viewportWidth)
      ? Math.max(MIN_INSPECTOR_WIDTH, Math.floor(viewportWidth - MIN_MAIN_STAGE_WIDTH))
      : MAX_INSPECTOR_WIDTH
  const maxWidth = Math.min(MAX_INSPECTOR_WIDTH, viewportLimit)
  return Math.round(Math.max(MIN_INSPECTOR_WIDTH, Math.min(maxWidth, safeWidth)))
}

export function clampTimelineHeight(
  height: number,
  viewportHeight?: number
): number {
  const safeHeight = Number.isFinite(height) ? height : DEFAULT_TIMELINE_HEIGHT
  const viewportLimit =
    viewportHeight && Number.isFinite(viewportHeight)
      ? Math.max(MIN_TIMELINE_HEIGHT, Math.floor(viewportHeight - MIN_MAIN_STAGE_HEIGHT))
      : MAX_TIMELINE_HEIGHT
  const maxHeight = Math.min(MAX_TIMELINE_HEIGHT, viewportLimit)
  return Math.round(Math.max(MIN_TIMELINE_HEIGHT, Math.min(maxHeight, safeHeight)))
}

export function loadPanelSize(
  key: string,
  fallback: number,
  clamp: (value: number) => number,
  storage: Pick<Storage, 'getItem'> | null = getSafeStorage()
): number {
  try {
    const raw = storage?.getItem(key)
    if (!raw) return clamp(fallback)
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) return clamp(fallback)
    return clamp(parsed)
  } catch {
    return clamp(fallback)
  }
}

export function savePanelSize(
  key: string,
  value: number,
  storage: Pick<Storage, 'setItem'> | null = getSafeStorage()
): void {
  try {
    storage?.setItem(key, String(Math.round(value)))
  } catch {
    // ignore storage quota/privacy errors
  }
}

function getSafeStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}
