<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import { FRAME_SIZE } from '@twirapp/dudes-sprite'
import IconMinus from '~icons/lucide/minus'
import IconPlus from '~icons/lucide/plus'
import { useCanvasViewport } from '../composables/useCanvasViewport.js'
import type { Editor } from '../composables/useEditor.js'
import {
  CANVAS_PX,
  createCanvasRenderer,
  isShapeTool,
  type CanvasOverlayState
} from '../lib/canvasRenderer.js'
import { constrainSquarePoint, snapLinePoint } from '../lib/pixelPerfect.js'

const props = defineProps<{ editor: Editor }>()

const canvas = ref<HTMLCanvasElement | null>(null)
const altPressed = ref(false)
const hoverCell = ref<[number, number] | null>(null)

const {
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
} = useCanvasViewport()

const renderer = createCanvasRenderer()

let antsTimer: ReturnType<typeof setInterval> | null = null
let antsPhase = 0
let mode: CanvasOverlayState['mode'] = 'idle'
let activeButton: 'primary' | 'secondary' = 'primary'
let dragStart: [number, number] | null = null
let dragCurrent: [number, number] | null = null
let lastCell: [number, number] | null = null
let dragShift = false

const isLocked = computed(
  () => props.editor.lockedLayers.value[props.editor.activeLayer.value]
)

function draw(): void {
  const context = canvas.value?.getContext('2d')
  if (!context) return
  renderer.render(context, props.editor, {
    mode,
    activeButton,
    dragStart,
    dragCurrent,
    dragShift,
    hoverCell: hoverCell.value,
    isPanning: isPanning.value,
    altPressed: altPressed.value,
    antsPhase
  })
}

function cellFromEvent(event: PointerEvent): [number, number] {
  const rect = canvas.value!.getBoundingClientRect()
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * FRAME_SIZE)
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * FRAME_SIZE)
  return [
    Math.min(FRAME_SIZE - 1, Math.max(0, x)),
    Math.min(FRAME_SIZE - 1, Math.max(0, y))
  ]
}

function onPointerDown(event: PointerEvent): void {
  if (event.button === 1 || spacePressed.value) return
  if (event.button !== 0 && event.button !== 2) return

  try {
    canvas.value?.setPointerCapture(event.pointerId)
  } catch {
    // pointer capture is best-effort
  }

  const cell = cellFromEvent(event)
  hoverCell.value = cell
  activeButton = event.button === 2 ? 'secondary' : 'primary'
  dragShift = event.shiftKey

  if (event.altKey) {
    props.editor.pickColorAt(cell[0], cell[1], activeButton)
    return
  }

  const tool = props.editor.tool.value

  if (tool === 'eyedropper') {
    props.editor.pickColorAt(cell[0], cell[1], activeButton)
    return
  }

  if (tool === 'wand') {
    props.editor.selectWand(cell[0], cell[1], event.shiftKey)
    return
  }

  if (tool === 'marquee') {
    if (
      !event.shiftKey &&
      props.editor.selectionMask.value &&
      props.editor.isPointSelected(cell[0], cell[1])
    ) {
      if (props.editor.liftSelection()) {
        mode = 'drag-floating'
        lastCell = cell
      }
      return
    }
    mode = 'marquee'
    dragStart = cell
    dragCurrent = cell
    draw()
    return
  }

  if (tool === 'move') {
    if (props.editor.selectionMask.value) {
      if (props.editor.liftSelection()) {
        mode = 'drag-floating'
        lastCell = cell
      }
    } else {
      mode = 'drag-cel'
      lastCell = cell
    }
    return
  }

  if (isShapeTool(tool)) {
    mode = 'shape'
    dragStart = cell
    dragCurrent = cell
    draw()
    return
  }

  mode = 'paint'
  lastCell = cell
  props.editor.beginStroke(activeButton)
  props.editor.paint(cell[0], cell[1], activeButton)
}

function onPointerMove(event: PointerEvent): void {
  if (isPanning.value) return
  const cell = cellFromEvent(event)
  const changedHover =
    !hoverCell.value ||
    hoverCell.value[0] !== cell[0] ||
    hoverCell.value[1] !== cell[1]
  hoverCell.value = cell
  dragShift = event.shiftKey

  if (mode === 'idle') {
    if (changedHover) draw()
    return
  }

  if (mode === 'marquee' || mode === 'shape') {
    dragCurrent = cell
    draw()
    return
  }

  if (!lastCell || (cell[0] === lastCell[0] && cell[1] === lastCell[1])) return

  const dx = cell[0] - lastCell[0]
  const dy = cell[1] - lastCell[1]

  if (mode === 'drag-floating') {
    props.editor.moveFloatingSelection(dx, dy)
    lastCell = cell
    return
  }

  if (mode === 'drag-cel') {
    props.editor.shiftActiveLayer(dx, dy)
    lastCell = cell
    return
  }

  if (mode === 'paint') {
    props.editor.paintLine(lastCell[0], lastCell[1], cell[0], cell[1], activeButton)
    lastCell = cell
  }
}

function onPointerUp(event: PointerEvent): void {
  if (mode === 'idle') return
  const currentMode = mode
  const start = dragStart
  const end = dragCurrent
  const wasShift = event.shiftKey || dragShift

  mode = 'idle'
  lastCell = null
  dragStart = null
  dragCurrent = null

  if (currentMode === 'marquee' && start && end) {
    if (start[0] === end[0] && start[1] === end[1] && !wasShift) {
      props.editor.clearSelection()
    } else {
      props.editor.selectRect(start[0], start[1], end[0], end[1], wasShift)
    }
    draw()
    return
  }

  if (currentMode === 'shape' && start && end) {
    const tool = props.editor.tool.value
    if (isShapeTool(tool)) {
      const [x1, y1] = wasShift
        ? tool === 'line'
          ? snapLinePoint(start[0], start[1], end[0], end[1])
          : constrainSquarePoint(start[0], start[1], end[0], end[1])
        : end
      props.editor.paintShape(tool, start[0], start[1], x1, y1, activeButton)
    }
    draw()
    return
  }

  if (currentMode === 'paint') {
    props.editor.endStroke()
  }
}

function onPointerLeave(): void {
  hoverCell.value = null
  if (mode === 'idle') draw()
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Alt') {
    altPressed.value = true
    draw()
  }
  handleSpaceKeyDown(event)
}

function onKeyUp(event: KeyboardEvent): void {
  if (event.key === 'Alt') {
    altPressed.value = false
    draw()
  }
  handleSpaceKeyUp(event)
}

watch(
  [
    () => props.editor.revision.value,
    () => props.editor.activeFrame.value,
    () => props.editor.activeLayer.value,
    () => props.editor.onionSkin.value,
    () => props.editor.onionSkinNext.value,
    () => props.editor.onionSkinTint.value,
    () => props.editor.showCollider.value,
    () => props.editor.symmetryX.value,
    () => props.editor.symmetryY.value,
    () => props.editor.symmetryAxisX.value,
    () => props.editor.symmetryAxisY.value,
    () => props.editor.visibleLayers.value,
    () => props.editor.selectionMask.value,
    () => props.editor.floatingSelection.value,
    () => props.editor.brushSize.value
  ],
  draw
)

onMounted(() => {
  draw()
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  antsTimer = setInterval(() => {
    if (props.editor.selectionMask.value) {
      antsPhase = (antsPhase + 1) % 8
      draw()
    }
  }, 110)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  if (antsTimer) clearInterval(antsTimer)
})
</script>

<template>
  <div class="canvas-shell">
    <div
      class="canvas-viewport"
      :class="{
        panning: isPanning,
        grabbable: spacePressed,
        locked: isLocked
      }"
      @wheel.prevent="onWheel"
      @pointerdown="onViewportPointerDown"
      @pointermove="onViewportPointerMove"
      @pointerup="onViewportPointerUp"
      @pointerleave="onViewportPointerUp"
    >
      <div
        class="canvas-stage"
        data-tour="canvas"
        :style="{
          transform: `translate(${panX}px, ${panY}px) scale(${zoom})`
        }"
      >
        <canvas
          ref="canvas"
          :width="CANVAS_PX"
          :height="CANVAS_PX"
          class="pixel-canvas"
          @contextmenu.prevent
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
          @pointerleave="onPointerLeave"
        />
        <div v-if="props.editor.showGrid.value" class="pixel-grid" />
      </div>
    </div>

    <div class="canvas-statusbar">
      <span class="coords">
        {{ hoverCell ? `${hoverCell[0]}, ${hoverCell[1]}` : '—' }}
      </span>
      <span v-if="props.editor.selectionBounds.value" class="sel-badge">
        SEL {{ props.editor.selectionBounds.value.width }}×{{ props.editor.selectionBounds.value.height }}
      </span>
      <span v-if="isLocked" class="lock-badge">LOCKED</span>
      <span class="hint">
        Alt pick · RMB secondary · Shift snap · Space/MMB pan
      </span>
      <div class="zoom-controls">
        <button type="button" aria-label="Zoom out" @click="stepZoom(0.8)">
          <IconMinus class="ico" aria-hidden="true" />
        </button>
        <button type="button" @click="resetView" title="Reset zoom & pan">
          {{ zoomPercent }}%
        </button>
        <button type="button" aria-label="Zoom in" @click="stepZoom(1.25)">
          <IconPlus class="ico" aria-hidden="true" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.canvas-shell {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  height: 100%;
  min-height: 0;
}

.canvas-viewport {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  container-type: size;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: #0c0d12;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.canvas-viewport.grabbable {
  cursor: grab;
}

.canvas-viewport.panning {
  cursor: grabbing;
}

.canvas-viewport.locked {
  border-color: rgb(248 113 113 / 45%);
}

.canvas-stage {
  position: relative;
  width: min(88cqi, 88cqh, 640px);
  height: min(88cqi, 88cqh, 640px);
  transform-origin: center center;
  box-shadow: 0 18px 48px rgb(0 0 0 / 50%), 0 0 0 1px rgb(255 255 255 / 10%);
}

.pixel-canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: crosshair;
  image-rendering: pixelated;
  touch-action: none;
}

.canvas-viewport.grabbable .pixel-canvas {
  cursor: grab;
}

.canvas-viewport.panning .pixel-canvas {
  cursor: grabbing;
}

.pixel-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgb(255 255 255 / 7%) 1px, transparent 1px),
    linear-gradient(to bottom, rgb(255 255 255 / 7%) 1px, transparent 1px);
  background-size: calc(100% / 32) calc(100% / 32);
}

.canvas-statusbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--surface);
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted);
}

.coords {
  min-width: 56px;
  color: var(--text);
}

.sel-badge {
  padding: 2px 7px;
  border-radius: 4px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 11px;
}

.lock-badge {
  padding: 2px 7px;
  border-radius: 4px;
  background: rgb(248 113 113 / 15%);
  color: #fca5a5;
  font-size: 11px;
}

.hint {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}

.zoom-controls {
  display: flex;
  align-items: center;
  gap: 4px;
}

.zoom-controls button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 3px 8px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--mono);
  font-size: 12px;
  cursor: pointer;
}

.zoom-controls button:hover {
  border-color: var(--muted);
}
</style>
