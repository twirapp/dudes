import { computed, ref } from 'vue'

const MIN_ZOOM = 0.5
const MAX_ZOOM = 8

export function useCanvasViewport() {
  const zoom = ref(1)
  const panX = ref(0)
  const panY = ref(0)
  const spacePressed = ref(false)
  const isPanning = ref(false)

  let lastPanX = 0
  let lastPanY = 0

  const zoomPercent = computed(() => Math.round(zoom.value * 100))

  function resetView(): void {
    zoom.value = 1
    panX.value = 0
    panY.value = 0
  }

  function stepZoom(factor: number): void {
    zoom.value = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, +(zoom.value * factor).toFixed(2))
    )
  }

  function onWheel(event: WheelEvent): void {
    stepZoom(event.deltaY > 0 ? 0.88 : 1.14)
  }

  function onViewportPointerDown(event: PointerEvent): void {
    if (event.button === 1 || (event.button === 0 && spacePressed.value)) {
      isPanning.value = true
      lastPanX = event.clientX
      lastPanY = event.clientY
      event.preventDefault()
      event.stopPropagation()
    }
  }

  function onViewportPointerMove(event: PointerEvent): void {
    if (!isPanning.value) return
    panX.value += event.clientX - lastPanX
    panY.value += event.clientY - lastPanY
    lastPanX = event.clientX
    lastPanY = event.clientY
  }

  function onViewportPointerUp(): void {
    isPanning.value = false
  }

  function handleSpaceKeyDown(event: KeyboardEvent): void {
    if (event.code !== 'Space') return
    const target = event.target as HTMLElement | null
    if (
      target &&
      ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)
    ) {
      return
    }
    spacePressed.value = true
    event.preventDefault()
  }

  function handleSpaceKeyUp(event: KeyboardEvent): void {
    if (event.code !== 'Space') return
    spacePressed.value = false
    isPanning.value = false
  }

  return {
    zoom,
    zoomPercent,
    panX,
    panY,
    spacePressed,
    isPanning,
    resetView,
    stepZoom,
    onWheel,
    onViewportPointerDown,
    onViewportPointerMove,
    onViewportPointerUp,
    handleSpaceKeyDown,
    handleSpaceKeyUp
  }
}
