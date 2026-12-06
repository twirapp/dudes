<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import {
  COLLIDER,
  createFrame,
  drawEllipse,
  drawLine,
  drawRect,
  FRAME_COUNT,
  FRAME_SIZE,
  isInside,
  parseHexColor,
  readPixel,
  renderFrame,
  writePixel
} from '@twirapp/dudes-sprite'
import type { Editor, ShapeTool } from '../composables/useEditor.js'
import {
  brushOffsets,
  constrainSquarePoint,
  expandSymmetry,
  snapLinePoint
} from '../lib/pixelPerfect.js'

const props = defineProps<{ editor: Editor }>()

const canvas = ref<HTMLCanvasElement | null>(null)
const SCALE = 12
const CANVAS_PX = FRAME_SIZE * SCALE
const MIN_ZOOM = 0.5
const MAX_ZOOM = 8

const zoom = ref(1)
const panX = ref(0)
const panY = ref(0)
const spacePressed = ref(false)
const altPressed = ref(false)
const isPanning = ref(false)
const hoverCell = ref<[number, number] | null>(null)

let offscreen: HTMLCanvasElement | null = null
let antsTimer: ReturnType<typeof setInterval> | null = null
let antsPhase = 0

type InteractionMode =
  | 'idle'
  | 'paint'
  | 'shape'
  | 'marquee'
  | 'drag-floating'
  | 'drag-cel'

let mode: InteractionMode = 'idle'
let activeButton: 'primary' | 'secondary' = 'primary'
let dragStart: [number, number] | null = null
let dragCurrent: [number, number] | null = null
let lastCell: [number, number] | null = null
let dragShift = false
let lastPanX = 0
let lastPanY = 0

function isShapeTool(tool: string): tool is ShapeTool {
  return tool === 'line' || tool === 'rect' || tool === 'ellipse'
}

const zoomPercent = computed(() => Math.round(zoom.value * 100))
const isLocked = computed(
  () => props.editor.lockedLayers.value[props.editor.activeLayer.value]
)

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

function getOffscreen(): HTMLCanvasElement {
  if (!offscreen) {
    offscreen = document.createElement('canvas')
    offscreen.width = FRAME_SIZE
    offscreen.height = FRAME_SIZE
  }
  return offscreen
}

function tintPixels(pixels: Uint8Array, rTint: number, gTint: number, bTint: number): Uint8Array {
  const out = new Uint8Array(pixels.length)
  for (let i = 0; i < pixels.length; i += 4) {
    const a = pixels[i + 3]
    if (a === 0) continue
    out[i] = Math.round((pixels[i] * 0.35 + rTint * 0.65))
    out[i + 1] = Math.round((pixels[i + 1] * 0.35 + gTint * 0.65))
    out[i + 2] = Math.round((pixels[i + 2] * 0.35 + bTint * 0.65))
    out[i + 3] = a
  }
  return out
}

function drawPixels(
  context: CanvasRenderingContext2D,
  pixels: Uint8Array,
  alpha = 1,
  offsetPxX = 0,
  offsetPxY = 0
): void {
  const buffer = getOffscreen()
  const image = new ImageData(new Uint8ClampedArray(pixels), FRAME_SIZE, FRAME_SIZE)
  buffer.getContext('2d')!.putImageData(image, 0, 0)
  context.save()
  context.globalAlpha = alpha
  context.drawImage(buffer, offsetPxX, offsetPxY, CANVAS_PX, CANVAS_PX)
  context.restore()
}

function drawChecker(context: CanvasRenderingContext2D): void {
  const step = SCALE
  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      context.fillStyle = (x + y) % 2 === 0 ? '#1d1e26' : '#16171e'
      context.fillRect(x * step, y * step, step, step)
    }
  }
}

function drawShapePreview(context: CanvasRenderingContext2D): void {
  if (!dragStart || !dragCurrent) return
  const tool = props.editor.tool.value
  if (!isShapeTool(tool)) return

  const [x0, y0] = dragStart
  const [rawX1, rawY1] = dragCurrent
  const [x1, y1] = dragShift
    ? tool === 'line'
      ? snapLinePoint(x0, y0, rawX1, rawY1)
      : constrainSquarePoint(x0, y0, rawX1, rawY1)
    : [rawX1, rawY1]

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
  const colorHex =
    activeButton === 'secondary' && props.editor.secondaryColor.value !== 'transparent'
      ? props.editor.secondaryColor.value
      : props.editor.palette.value[0]
  const color = parseHexColor(colorHex)

  const left = Math.min(x0, x1)
  const top = Math.min(y0, y1)
  const width = Math.abs(x1 - x0) + 1
  const height = Math.abs(y1 - y0) + 1

  if (tool === 'line') {
    drawLine(scratchDoc, 'body', 0, x0, y0, x1, y1, color)
  } else if (tool === 'rect') {
    drawRect(
      scratchDoc,
      'body',
      0,
      left,
      top,
      width,
      height,
      color,
      props.editor.shapeFilled.value
    )
  } else {
    drawEllipse(
      scratchDoc,
      'body',
      0,
      left,
      top,
      width,
      height,
      color,
      props.editor.shapeFilled.value
    )
  }

  const expanded = createFrame()
  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      const px = readPixel(scratchFrame, x, y)
      if ((px & 0xff) === 0) continue
      for (const [sx, sy] of expandSymmetry(
        x,
        y,
        props.editor.symmetryX.value,
        props.editor.symmetryY.value,
        props.editor.symmetryAxisX.value,
        props.editor.symmetryAxisY.value
      )) {
        if (isInside(sx, sy)) writePixel(expanded, sx, sy, px)
      }
    }
  }

  drawPixels(context, expanded, 0.85)
}

function drawSelectionMask(
  context: CanvasRenderingContext2D,
  mask: Uint8Array
): void {
  context.save()
  context.lineWidth = 1.5
  const segments: [number, number, number, number][] = []

  const isSelected = (x: number, y: number): boolean =>
    isInside(x, y) && mask[y * FRAME_SIZE + x] === 1

  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      if (!isSelected(x, y)) continue
      const px = x * SCALE
      const py = y * SCALE
      if (!isSelected(x, y - 1)) segments.push([px, py + 0.5, px + SCALE, py + 0.5])
      if (!isSelected(x, y + 1)) segments.push([px, py + SCALE - 0.5, px + SCALE, py + SCALE - 0.5])
      if (!isSelected(x - 1, y)) segments.push([px + 0.5, py, px + 0.5, py + SCALE])
      if (!isSelected(x + 1, y)) segments.push([px + SCALE - 0.5, py, px + SCALE - 0.5, py + SCALE])
    }
  }

  context.beginPath()
  for (const [x0, y0, x1, y1] of segments) {
    context.moveTo(x0, y0)
    context.lineTo(x1, y1)
  }
  context.strokeStyle = '#000000'
  context.setLineDash([])
  context.stroke()

  context.strokeStyle = '#ffffff'
  context.setLineDash([4, 4])
  context.lineDashOffset = -antsPhase
  context.stroke()
  context.restore()
}

function draw(): void {
  const element = canvas.value
  if (!element) return

  const context = element.getContext('2d')
  if (!context) return

  context.imageSmoothingEnabled = false
  drawChecker(context)

  const frame = props.editor.activeFrame.value
  const colors = props.editor.doc.value.colors
  const visibility = props.editor.visibleLayers.value

  if (props.editor.onionSkin.value) {
    const prevFrame = (frame + FRAME_COUNT - 1) % FRAME_COUNT
    const prevPixels = renderFrame(props.editor.doc.value, prevFrame, colors, visibility)
    drawPixels(
      context,
      props.editor.onionSkinTint.value ? tintPixels(prevPixels, 239, 68, 68) : prevPixels,
      0.32
    )
  }

  if (props.editor.onionSkinNext.value) {
    const nextFrame = (frame + 1) % FRAME_COUNT
    const nextPixels = renderFrame(props.editor.doc.value, nextFrame, colors, visibility)
    drawPixels(
      context,
      props.editor.onionSkinTint.value ? tintPixels(nextPixels, 56, 189, 248) : nextPixels,
      0.28
    )
  }

  drawPixels(
    context,
    renderFrame(props.editor.doc.value, frame, colors, visibility),
    1
  )

  const floating = props.editor.floatingSelection.value
  if (floating) {
    drawPixels(
      context,
      floating.pixels,
      1,
      floating.offsetX * SCALE,
      floating.offsetY * SCALE
    )
  }

  if (mode === 'shape') {
    drawShapePreview(context)
  }

  if (props.editor.symmetryX.value) {
    context.save()
    context.strokeStyle = 'rgba(168, 85, 247, 0.85)'
    context.lineWidth = 1.5
    context.setLineDash([5, 4])
    const sx = props.editor.symmetryAxisX.value * SCALE
    context.beginPath()
    context.moveTo(sx, 0)
    context.lineTo(sx, CANVAS_PX)
    context.stroke()
    context.restore()
  }

  if (props.editor.symmetryY.value) {
    context.save()
    context.strokeStyle = 'rgba(168, 85, 247, 0.85)'
    context.lineWidth = 1.5
    context.setLineDash([5, 4])
    const sy = props.editor.symmetryAxisY.value * SCALE
    context.beginPath()
    context.moveTo(0, sy)
    context.lineTo(CANVAS_PX, sy)
    context.stroke()
    context.restore()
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

  if (mode === 'marquee' && dragStart && dragCurrent) {
    const left = Math.min(dragStart[0], dragCurrent[0])
    const top = Math.min(dragStart[1], dragCurrent[1])
    const width = Math.abs(dragCurrent[0] - dragStart[0]) + 1
    const height = Math.abs(dragCurrent[1] - dragStart[1]) + 1
    context.save()
    context.fillStyle = 'rgba(250, 204, 21, 0.12)'
    context.strokeStyle = '#facc15'
    context.lineWidth = 1.5
    context.setLineDash([4, 3])
    context.fillRect(left * SCALE, top * SCALE, width * SCALE, height * SCALE)
    context.strokeRect(
      left * SCALE + 0.75,
      top * SCALE + 0.75,
      width * SCALE - 1.5,
      height * SCALE - 1.5
    )
    context.restore()
  } else if (props.editor.selectionMask.value) {
    drawSelectionMask(context, props.editor.selectionMask.value)
  }

  if (hoverCell.value && !isPanning.value) {
    const [hx, hy] = hoverCell.value
    const tool = props.editor.tool.value
    const useBrushFootprint =
      !altPressed.value &&
      (tool === 'brush' || tool === 'eraser' || tool === 'shading')
    const offsets = useBrushFootprint ? brushOffsets(props.editor.brushSize.value) : [[0, 0]]
    const symPoints = useBrushFootprint
      ? expandSymmetry(
          hx,
          hy,
          props.editor.symmetryX.value,
          props.editor.symmetryY.value,
          props.editor.symmetryAxisX.value,
          props.editor.symmetryAxisY.value
        )
      : [[hx, hy]]

    context.save()
    context.strokeStyle = altPressed.value
      ? 'rgba(56, 189, 248, 0.95)'
      : 'rgba(250, 204, 21, 0.9)'
    context.lineWidth = 1.5
    for (const [sx, sy] of symPoints) {
      for (const [dx, dy] of offsets) {
        const px = sx + dx
        const py = sy + dy
        if (!isInside(px, py)) continue
        context.strokeRect(
          px * SCALE + 0.75,
          py * SCALE + 0.75,
          SCALE - 1.5,
          SCALE - 1.5
        )
      }
    }
    context.restore()
  }
}

function cellFromEvent(event: PointerEvent): [number, number] {
  const element = canvas.value!
  const rect = element.getBoundingClientRect()
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * FRAME_SIZE)
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * FRAME_SIZE)
  return [
    Math.min(FRAME_SIZE - 1, Math.max(0, x)),
    Math.min(FRAME_SIZE - 1, Math.max(0, y))
  ]
}

function onWheel(event: WheelEvent): void {
  const factor = event.deltaY > 0 ? 0.88 : 1.14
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
  if (event.code !== 'Space') return
  const target = event.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)) {
    return
  }
  spacePressed.value = true
  event.preventDefault()
}

function onKeyUp(event: KeyboardEvent): void {
  if (event.key === 'Alt') {
    altPressed.value = false
    draw()
  }
  if (event.code === 'Space') {
    spacePressed.value = false
    isPanning.value = false
  }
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
