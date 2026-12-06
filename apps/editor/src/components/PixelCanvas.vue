<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import {
  COLLIDER,
  createFrame,
  drawEllipse,
  drawLine,
  drawRect,
  parseHexColor,
  renderFrame
} from '@twirapp/dudes-sprite'
import type { Editor, ShapeTool } from '../composables/useEditor.js'

const props = defineProps<{ editor: Editor }>()

const canvas = ref<HTMLCanvasElement | null>(null)
const SCALE = 12
const MIN_ZOOM = 0.5
const MAX_ZOOM = 6

const zoom = ref(1)
const panX = ref(0)
const panY = ref(0)
const spacePressed = ref(false)
const isPanning = ref(false)
const hoverCell = ref<[number, number] | null>(null)

let offscreen: HTMLCanvasElement | null = null
let stroking = false
let strokeMode: 'paint' | 'erase' | 'shape' = 'paint'
let shapeStart: [number, number] | null = null
let shapeCurrent: [number, number] | null = null
let lastCell: [number, number] | null = null
let lastPanX = 0
let lastPanY = 0

function isShapeTool(tool: string): tool is ShapeTool {
  return tool === 'line' || tool === 'rect' || tool === 'ellipse'
}

const zoomPercent = computed(() => Math.round(zoom.value * 100))

function resetView(): void {
  zoom.value = 1
  panX.value = 0
  panY.value = 0
}

function stepZoom(factor: number): void {
  zoom.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +(zoom.value * factor).toFixed(2)))
}

function getOffscreen(): HTMLCanvasElement {
  if (!offscreen) {
    offscreen = document.createElement('canvas')
    offscreen.width = 32
    offscreen.height = 32
  }
  return offscreen
}

function drawFramePixels(
  context: CanvasRenderingContext2D,
  pixels: Uint8Array,
  alpha = 1
): void {
  const buffer = getOffscreen()
  const image = new ImageData(new Uint8ClampedArray(pixels), 32, 32)
  buffer.getContext('2d')!.putImageData(image, 0, 0)
  context.save()
  context.globalAlpha = alpha
  context.drawImage(buffer, 0, 0, 32 * SCALE, 32 * SCALE)
  context.restore()
}

function drawShapePreview(context: CanvasRenderingContext2D): void {
  if (!shapeStart || !shapeCurrent) return
  const tool = props.editor.tool.value
  if (!isShapeTool(tool)) return

  const scratchFrame = createFrame()
  const scratchDoc = {
    name: '',
    colors: props.editor.doc.value.colors,
    layers: {
      body: [scratchFrame],
      eyes: [scratchFrame],
      mouth: [scratchFrame],
      hat: [scratchFrame],
      cosmetics: [scratchFrame]
    }
  }
  const color = parseHexColor(props.editor.palette.value[0])
  const [x0, y0] = shapeStart
  const [x1, y1] = shapeCurrent
  const left = Math.min(x0, x1)
  const top = Math.min(y0, y1)
  const width = Math.abs(x1 - x0) + 1
  const height = Math.abs(y1 - y0) + 1

  if (tool === 'line') {
    drawLine(scratchDoc, 'body', 0, x0, y0, x1, y1, color)
  } else if (tool === 'rect') {
    drawRect(scratchDoc, 'body', 0, left, top, width, height, color, props.editor.shapeFilled.value)
  } else {
    drawEllipse(scratchDoc, 'body', 0, left, top, width, height, color, props.editor.shapeFilled.value)
  }

  drawFramePixels(context, scratchFrame, 0.85)
}

function draw(): void {
  const element = canvas.value
  if (!element) return

  const context = element.getContext('2d')
  if (!context) return

  context.imageSmoothingEnabled = false
  context.fillStyle = '#15151a'
  context.fillRect(0, 0, element.width, element.height)

  const frame = props.editor.activeFrame.value
  const colors = props.editor.doc.value.colors
  const visibility = props.editor.visibleLayers.value

  if (props.editor.onionSkin.value) {
    const previousFrame = (frame + 8) % 9
    drawFramePixels(
      context,
      renderFrame(props.editor.doc.value, previousFrame, colors, visibility),
      0.3
    )
  }

  drawFramePixels(
    context,
    renderFrame(props.editor.doc.value, frame, colors, visibility),
    1
  )

  if (strokeMode === 'shape') {
    drawShapePreview(context)
  }

  if (props.editor.showCollider.value) {
    context.save()
    context.strokeStyle = 'rgba(56, 189, 248, 0.85)'
    context.fillStyle = 'rgba(56, 189, 248, 0.08)'
    context.lineWidth = 1.5
    context.setLineDash([4, 3])
    const cx = COLLIDER.x * SCALE
    const cy = COLLIDER.y * SCALE
    const cw = COLLIDER.width * SCALE
    const ch = COLLIDER.height * SCALE
    context.fillRect(cx, cy, cw, ch)
    context.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1)
    context.restore()
  }

  if (hoverCell.value && !isPanning.value) {
    const [hx, hy] = hoverCell.value
    context.save()
    context.strokeStyle = 'rgba(250, 204, 21, 0.9)'
    context.lineWidth = 1.5
    context.strokeRect(hx * SCALE + 0.75, hy * SCALE + 0.75, SCALE - 1.5, SCALE - 1.5)
    context.restore()
  }
}

function cellFromEvent(event: PointerEvent): [number, number] {
  const element = canvas.value!
  const rect = element.getBoundingClientRect()
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * 32)
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * 32)
  return [
    Math.min(31, Math.max(0, x)),
    Math.min(31, Math.max(0, y))
  ]
}

function onWheel(event: WheelEvent): void {
  const factor = event.deltaY > 0 ? 0.9 : 1.1
  stepZoom(factor)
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
  stroking = true
  lastCell = cell

  if (event.button === 2) {
    strokeMode = 'erase'
    props.editor.beginStroke()
    props.editor.erase(cell[0], cell[1])
    return
  }

  const tool = props.editor.tool.value
  if (isShapeTool(tool)) {
    strokeMode = 'shape'
    shapeStart = cell
    shapeCurrent = cell
    draw()
    return
  }

  strokeMode = 'paint'
  if (tool !== 'eyedropper') {
    props.editor.beginStroke()
  }
  props.editor.paint(cell[0], cell[1])
}

function onPointerMove(event: PointerEvent): void {
  if (isPanning.value) return
  const cell = cellFromEvent(event)
  const changedHover =
    !hoverCell.value ||
    hoverCell.value[0] !== cell[0] ||
    hoverCell.value[1] !== cell[1]
  hoverCell.value = cell

  if (!stroking || !lastCell) {
    if (changedHover) draw()
    return
  }

  if (cell[0] === lastCell[0] && cell[1] === lastCell[1]) return

  if (strokeMode === 'shape') {
    shapeCurrent = cell
    lastCell = cell
    draw()
    return
  }

  if (strokeMode === 'erase') {
    props.editor.eraseLine(lastCell[0], lastCell[1], cell[0], cell[1])
    lastCell = cell
    return
  }

  props.editor.paintLine(lastCell[0], lastCell[1], cell[0], cell[1])
  lastCell = cell
}

function onPointerUp(): void {
  if (!stroking) return
  const mode = strokeMode
  const start = shapeStart
  const end = shapeCurrent

  stroking = false
  lastCell = null
  shapeStart = null
  shapeCurrent = null
  strokeMode = 'paint'

  if (mode === 'shape' && start && end) {
    const tool = props.editor.tool.value
    if (isShapeTool(tool)) {
      props.editor.paintShape(tool, start[0], start[1], end[0], end[1])
    }
    draw()
    return
  }

  props.editor.endStroke()
}

function onPointerLeave(): void {
  hoverCell.value = null
  if (!stroking) draw()
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.code !== 'Space') return
  const target = event.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)) {
    return
  }
  spacePressed.value = true
  event.preventDefault()
}

function onKeyUp(event: KeyboardEvent): void {
  if (event.code === 'Space') {
    spacePressed.value = false
    isPanning.value = false
  }
}

watch(
  [
    () => props.editor.revision.value,
    () => props.editor.activeFrame.value,
    () => props.editor.onionSkin.value,
    () => props.editor.showCollider.value,
    () => props.editor.activeLayer.value,
    () => props.editor.visibleLayers.value
  ],
  draw
)

onMounted(() => {
  draw()
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
})
</script>

<template>
  <div class="canvas-shell">
    <div
      class="canvas-viewport"
      :class="{ panning: isPanning, grabbable: spacePressed }"
      @wheel.prevent="onWheel"
      @pointerdown="onViewportPointerDown"
      @pointermove="onViewportPointerMove"
      @pointerup="onViewportPointerUp"
      @pointerleave="onViewportPointerUp"
    >
      <div
        class="canvas-stage"
        :style="{
          transform: `translate(${panX}px, ${panY}px) scale(${zoom})`
        }"
      >
        <canvas
          ref="canvas"
          :width="32 * SCALE"
          :height="32 * SCALE"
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
      <span class="hint">RMB erase · Wheel zoom · Space/MMB pan</span>
      <div class="zoom-controls">
        <button type="button" @click="stepZoom(0.8)" aria-label="Zoom out">−</button>
        <button type="button" @click="resetView" title="Reset zoom & pan">
          {{ zoomPercent }}%
        </button>
        <button type="button" @click="stepZoom(1.25)" aria-label="Zoom in">+</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.canvas-shell {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(60vh, 100%);
}

.canvas-viewport {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: #0f0f13;
  box-shadow: 0 18px 40px rgb(0 0 0 / 35%);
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

.canvas-stage {
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: center center;
}

.pixel-canvas {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 4px;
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
  border-radius: 4px;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgb(255 255 255 / 7%) 1px, transparent 1px),
    linear-gradient(to bottom, rgb(255 255 255 / 7%) 1px, transparent 1px);
  background-size: calc(100% / 32) calc(100% / 32);
}

.canvas-statusbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 8px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  font-family: var(--mono);
  font-size: 11px;
  color: var(--muted);
}

.coords {
  min-width: 48px;
  color: var(--text);
}

.hint {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10px;
}

.zoom-controls {
  display: flex;
  align-items: center;
  gap: 3px;
}

.zoom-controls button {
  padding: 2px 6px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--mono);
  font-size: 11px;
  cursor: pointer;
}

.zoom-controls button:hover {
  border-color: var(--muted);
}
</style>
