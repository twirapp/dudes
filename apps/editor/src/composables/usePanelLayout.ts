import { onMounted, onUnmounted, ref } from 'vue'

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
  savePanelSize,
  TIMELINE_HEIGHT_KEY
} from '../lib/layout.js'

export function usePanelLayout() {
  const inspectorWidth = ref(
    loadPanelSize(INSPECTOR_WIDTH_KEY, DEFAULT_INSPECTOR_WIDTH, (v) =>
      clampInspectorWidth(
        v,
        typeof window !== 'undefined' ? window.innerWidth : undefined
      )
    )
  )
  const timelineHeight = ref(
    loadPanelSize(TIMELINE_HEIGHT_KEY, DEFAULT_TIMELINE_HEIGHT, (v) =>
      clampTimelineHeight(
        v,
        typeof window !== 'undefined' ? window.innerHeight : undefined
      )
    )
  )
  const timelineCollapsed = ref(false)
  const resizingPanel = ref<'inspector' | 'timeline' | null>(null)

  let resizeStartPos = 0
  let resizeStartSize = 0

  function onResizeMove(event: PointerEvent): void {
    if (resizingPanel.value === 'inspector') {
      const delta = resizeStartPos - event.clientX
      inspectorWidth.value = clampInspectorWidth(
        resizeStartSize + delta,
        window.innerWidth
      )
    } else if (resizingPanel.value === 'timeline') {
      const delta = resizeStartPos - event.clientY
      timelineHeight.value = clampTimelineHeight(
        resizeStartSize + delta,
        window.innerHeight
      )
    }
  }

  function stopResize(): void {
    if (resizingPanel.value === 'inspector') {
      savePanelSize(INSPECTOR_WIDTH_KEY, inspectorWidth.value)
    } else if (resizingPanel.value === 'timeline') {
      savePanelSize(TIMELINE_HEIGHT_KEY, timelineHeight.value)
    }
    resizingPanel.value = null
    window.removeEventListener('pointermove', onResizeMove)
    window.removeEventListener('pointerup', stopResize)
    window.removeEventListener('pointercancel', stopResize)
  }

  function startInspectorResize(event: PointerEvent): void {
    if (event.button !== 0) return
    event.preventDefault()
    resizingPanel.value = 'inspector'
    resizeStartPos = event.clientX
    resizeStartSize = inspectorWidth.value
    window.addEventListener('pointermove', onResizeMove)
    window.addEventListener('pointerup', stopResize)
    window.addEventListener('pointercancel', stopResize)
  }

  function startTimelineResize(event: PointerEvent): void {
    if (event.button !== 0) return
    event.preventDefault()
    if (timelineCollapsed.value) {
      timelineCollapsed.value = false
      timelineHeight.value = clampTimelineHeight(
        MIN_TIMELINE_HEIGHT,
        window.innerHeight
      )
    }
    resizingPanel.value = 'timeline'
    resizeStartPos = event.clientY
    resizeStartSize = timelineHeight.value
    window.addEventListener('pointermove', onResizeMove)
    window.addEventListener('pointerup', stopResize)
    window.addEventListener('pointercancel', stopResize)
  }

  function resetInspectorWidth(): void {
    inspectorWidth.value = clampInspectorWidth(
      DEFAULT_INSPECTOR_WIDTH,
      window.innerWidth
    )
    savePanelSize(INSPECTOR_WIDTH_KEY, inspectorWidth.value)
  }

  function resetTimelineHeight(): void {
    timelineCollapsed.value = false
    timelineHeight.value = clampTimelineHeight(
      DEFAULT_TIMELINE_HEIGHT,
      window.innerHeight
    )
    savePanelSize(TIMELINE_HEIGHT_KEY, timelineHeight.value)
  }

  function toggleTimelineCollapse(): void {
    timelineCollapsed.value = !timelineCollapsed.value
  }

  function onInspectorSplitterKeydown(event: KeyboardEvent): void {
    const step = event.shiftKey ? 40 : 16
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      inspectorWidth.value = clampInspectorWidth(
        inspectorWidth.value + step,
        window.innerWidth
      )
      savePanelSize(INSPECTOR_WIDTH_KEY, inspectorWidth.value)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      inspectorWidth.value = clampInspectorWidth(
        inspectorWidth.value - step,
        window.innerWidth
      )
      savePanelSize(INSPECTOR_WIDTH_KEY, inspectorWidth.value)
    } else if (event.key === 'Home') {
      event.preventDefault()
      resetInspectorWidth()
    }
  }

  function onTimelineSplitterKeydown(event: KeyboardEvent): void {
    const step = event.shiftKey ? 40 : 16
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      timelineHeight.value = clampTimelineHeight(
        timelineHeight.value + step,
        window.innerHeight
      )
      savePanelSize(TIMELINE_HEIGHT_KEY, timelineHeight.value)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      timelineHeight.value = clampTimelineHeight(
        timelineHeight.value - step,
        window.innerHeight
      )
      savePanelSize(TIMELINE_HEIGHT_KEY, timelineHeight.value)
    } else if (event.key === 'Home') {
      event.preventDefault()
      resetTimelineHeight()
    }
  }

  function onWindowResize(): void {
    inspectorWidth.value = clampInspectorWidth(
      inspectorWidth.value,
      window.innerWidth
    )
    timelineHeight.value = clampTimelineHeight(
      timelineHeight.value,
      window.innerHeight
    )
  }

  onMounted(() => {
    window.addEventListener('resize', onWindowResize)
  })

  onUnmounted(() => {
    window.removeEventListener('resize', onWindowResize)
    stopResize()
  })

  return {
    inspectorWidth,
    timelineHeight,
    timelineCollapsed,
    resizingPanel,
    MIN_INSPECTOR_WIDTH,
    MAX_INSPECTOR_WIDTH,
    MIN_TIMELINE_HEIGHT,
    MAX_TIMELINE_HEIGHT,
    startInspectorResize,
    startTimelineResize,
    resetInspectorWidth,
    resetTimelineHeight,
    toggleTimelineCollapse,
    onInspectorSplitterKeydown,
    onTimelineSplitterKeydown
  }
}
