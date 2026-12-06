import {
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
} from './pixelPerfect.js'

export const CANVAS_SCALE = 12
export const CANVAS_PX = FRAME_SIZE * CANVAS_SCALE

export interface CanvasOverlayState {
  mode:
    | 'idle'
    | 'paint'
    | 'shape'
    | 'marquee'
    | 'drag-floating'
    | 'drag-cel'
    | 'drag-collider'
  activeButton: 'primary' | 'secondary'
  dragStart: [number, number] | null
  dragCurrent: [number, number] | null
  dragShift: boolean
  hoverCell: [number, number] | null
  isPanning: boolean
  altPressed: boolean
  antsPhase: number
}

export function isShapeTool(tool: string): tool is ShapeTool {
  return tool === 'line' || tool === 'rect' || tool === 'ellipse'
}

function tintPixels(
  pixels: Uint8Array,
  rTint: number,
  gTint: number,
  bTint: number
): Uint8Array {
  const out = new Uint8Array(pixels.length)
  for (let i = 0; i < pixels.length; i += 4) {
    const a = pixels[i + 3]
    if (a === 0) continue
    out[i] = Math.round(pixels[i] * 0.35 + rTint * 0.65)
    out[i + 1] = Math.round(pixels[i + 1] * 0.35 + gTint * 0.65)
    out[i + 2] = Math.round(pixels[i + 2] * 0.35 + bTint * 0.65)
    out[i + 3] = a
  }
  return out
}

export function createCanvasRenderer() {
  let offscreen: HTMLCanvasElement | null = null

  function getOffscreen(): HTMLCanvasElement {
    if (!offscreen) {
      offscreen = document.createElement('canvas')
      offscreen.width = FRAME_SIZE
      offscreen.height = FRAME_SIZE
    }
    return offscreen
  }

  function drawPixels(
    context: CanvasRenderingContext2D,
    pixels: Uint8Array,
    alpha = 1,
    offsetPxX = 0,
    offsetPxY = 0
  ): void {
    const buffer = getOffscreen()
    const image = new ImageData(
      new Uint8ClampedArray(pixels),
      FRAME_SIZE,
      FRAME_SIZE
    )
    buffer.getContext('2d')!.putImageData(image, 0, 0)
    context.save()
    context.globalAlpha = alpha
    context.drawImage(buffer, offsetPxX, offsetPxY, CANVAS_PX, CANVAS_PX)
    context.restore()
  }

  function drawChecker(context: CanvasRenderingContext2D): void {
    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        context.fillStyle = (x + y) % 2 === 0 ? '#1d1e26' : '#16171e'
        context.fillRect(
          x * CANVAS_SCALE,
          y * CANVAS_SCALE,
          CANVAS_SCALE,
          CANVAS_SCALE
        )
      }
    }
  }

  function drawShapePreview(
    context: CanvasRenderingContext2D,
    editor: Editor,
    overlay: CanvasOverlayState
  ): void {
    if (!overlay.dragStart || !overlay.dragCurrent) return
    const tool = editor.tool.value
    if (!isShapeTool(tool)) return

    const [x0, y0] = overlay.dragStart
    const [rawX1, rawY1] = overlay.dragCurrent
    const [x1, y1] = overlay.dragShift
      ? tool === 'line'
        ? snapLinePoint(x0, y0, rawX1, rawY1)
        : constrainSquarePoint(x0, y0, rawX1, rawY1)
      : [rawX1, rawY1]

    const scratchFrame = createFrame()
    const scratchDoc = {
      name: '',
      colors: editor.doc.value.colors,
      collider: editor.doc.value.collider,
      layers: {
        body: [scratchFrame],
        eyes: [scratchFrame],
        mouth: [scratchFrame],
        hat: [scratchFrame],
        cosmetics: [scratchFrame]
      }
    }
    const colorHex =
      overlay.activeButton === 'secondary' &&
      editor.secondaryColor.value !== 'transparent'
        ? editor.secondaryColor.value
        : editor.palette.value[0]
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
        editor.shapeFilled.value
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
        editor.shapeFilled.value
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
          editor.symmetryX.value,
          editor.symmetryY.value,
          editor.symmetryAxisX.value,
          editor.symmetryAxisY.value
        )) {
          if (isInside(sx, sy)) writePixel(expanded, sx, sy, px)
        }
      }
    }

    drawPixels(context, expanded, 0.85)
  }

  function drawSelectionMask(
    context: CanvasRenderingContext2D,
    mask: Uint8Array,
    antsPhase: number
  ): void {
    context.save()
    context.lineWidth = 1.5
    const segments: [number, number, number, number][] = []

    const isSelected = (x: number, y: number): boolean =>
      isInside(x, y) && mask[y * FRAME_SIZE + x] === 1

    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        if (!isSelected(x, y)) continue
        const px = x * CANVAS_SCALE
        const py = y * CANVAS_SCALE
        if (!isSelected(x, y - 1)) {
          segments.push([px, py + 0.5, px + CANVAS_SCALE, py + 0.5])
        }
        if (!isSelected(x, y + 1)) {
          segments.push([
            px,
            py + CANVAS_SCALE - 0.5,
            px + CANVAS_SCALE,
            py + CANVAS_SCALE - 0.5
          ])
        }
        if (!isSelected(x - 1, y)) {
          segments.push([px + 0.5, py, px + 0.5, py + CANVAS_SCALE])
        }
        if (!isSelected(x + 1, y)) {
          segments.push([
            px + CANVAS_SCALE - 0.5,
            py,
            px + CANVAS_SCALE - 0.5,
            py + CANVAS_SCALE
          ])
        }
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

  function drawSymmetryAxes(
    context: CanvasRenderingContext2D,
    editor: Editor
  ): void {
    if (!editor.symmetryX.value && !editor.symmetryY.value) return
    context.save()
    context.strokeStyle = 'rgba(168, 85, 247, 0.85)'
    context.lineWidth = 1.5
    context.setLineDash([5, 4])
    if (editor.symmetryX.value) {
      const sx = editor.symmetryAxisX.value * CANVAS_SCALE
      context.beginPath()
      context.moveTo(sx, 0)
      context.lineTo(sx, CANVAS_PX)
      context.stroke()
    }
    if (editor.symmetryY.value) {
      const sy = editor.symmetryAxisY.value * CANVAS_SCALE
      context.beginPath()
      context.moveTo(0, sy)
      context.lineTo(CANVAS_PX, sy)
      context.stroke()
    }
    context.restore()
  }

  function drawColliderGuide(
    context: CanvasRenderingContext2D,
    box: { x: number; y: number; width: number; height: number }
  ): void {
    context.save()
    context.strokeStyle = 'rgba(56, 189, 248, 0.85)'
    context.fillStyle = 'rgba(56, 189, 248, 0.08)'
    context.lineWidth = 1.5
    context.setLineDash([4, 3])
    const cx = box.x * CANVAS_SCALE
    const cy = box.y * CANVAS_SCALE
    const cw = box.width * CANVAS_SCALE
    const ch = box.height * CANVAS_SCALE
    context.fillRect(cx, cy, cw, ch)
    context.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1)
    context.restore()
  }

  function drawPixelGrid(context: CanvasRenderingContext2D): void {
    context.save()
    context.fillStyle = 'rgb(255 255 255 / 7%)'
    for (let i = 1; i < FRAME_SIZE; i++) {
      const p = i * CANVAS_SCALE
      context.fillRect(p, 0, 1, CANVAS_PX)
      context.fillRect(0, p, CANVAS_PX, 1)
    }
    context.restore()
  }

  function drawHoverCursor(
    context: CanvasRenderingContext2D,
    editor: Editor,
    overlay: CanvasOverlayState
  ): void {
    if (!overlay.hoverCell || overlay.isPanning) return
    const [hx, hy] = overlay.hoverCell
    const tool = editor.tool.value
    const useBrushFootprint =
      !overlay.altPressed &&
      (tool === 'brush' || tool === 'eraser' || tool === 'shading')
    const offsets = useBrushFootprint
      ? brushOffsets(editor.brushSize.value)
      : [[0, 0]]
    const symPoints = useBrushFootprint
      ? expandSymmetry(
          hx,
          hy,
          editor.symmetryX.value,
          editor.symmetryY.value,
          editor.symmetryAxisX.value,
          editor.symmetryAxisY.value
        )
      : [[hx, hy]]

    context.save()
    context.strokeStyle = overlay.altPressed
      ? 'rgba(56, 189, 248, 0.95)'
      : 'rgba(250, 204, 21, 0.9)'
    context.lineWidth = 1.5
    for (const [sx, sy] of symPoints) {
      for (const [dx, dy] of offsets) {
        const px = sx + dx
        const py = sy + dy
        if (!isInside(px, py)) continue
        context.strokeRect(
          px * CANVAS_SCALE + 0.75,
          py * CANVAS_SCALE + 0.75,
          CANVAS_SCALE - 1.5,
          CANVAS_SCALE - 1.5
        )
      }
    }
    context.restore()
  }

  function render(
    context: CanvasRenderingContext2D,
    editor: Editor,
    overlay: CanvasOverlayState
  ): void {
    context.imageSmoothingEnabled = false
    drawChecker(context)

    const frame = editor.activeFrame.value
    const colors = editor.doc.value.colors
    const visibility = editor.visibleLayers.value

    if (editor.onionSkin.value) {
      const prevFrame = (frame + FRAME_COUNT - 1) % FRAME_COUNT
      const prevPixels = renderFrame(editor.doc.value, prevFrame, colors, visibility)
      drawPixels(
        context,
        editor.onionSkinTint.value
          ? tintPixels(prevPixels, 239, 68, 68)
          : prevPixels,
        0.32
      )
    }

    if (editor.onionSkinNext.value) {
      const nextFrame = (frame + 1) % FRAME_COUNT
      const nextPixels = renderFrame(editor.doc.value, nextFrame, colors, visibility)
      drawPixels(
        context,
        editor.onionSkinTint.value
          ? tintPixels(nextPixels, 56, 189, 248)
          : nextPixels,
        0.28
      )
    }

    drawPixels(
      context,
      renderFrame(editor.doc.value, frame, colors, visibility),
      1
    )

    const floating = editor.floatingSelection.value
    if (floating) {
      drawPixels(
        context,
        floating.pixels,
        1,
        floating.offsetX * CANVAS_SCALE,
        floating.offsetY * CANVAS_SCALE
      )
    }

    if (overlay.mode === 'shape') {
      drawShapePreview(context, editor, overlay)
    }

    drawSymmetryAxes(context, editor)
    if (editor.showCollider.value) {
      drawColliderGuide(context, editor.doc.value.collider)
    }

    if (overlay.mode === 'marquee' && overlay.dragStart && overlay.dragCurrent) {
      const left = Math.min(overlay.dragStart[0], overlay.dragCurrent[0])
      const top = Math.min(overlay.dragStart[1], overlay.dragCurrent[1])
      const width = Math.abs(overlay.dragCurrent[0] - overlay.dragStart[0]) + 1
      const height = Math.abs(overlay.dragCurrent[1] - overlay.dragStart[1]) + 1
      context.save()
      context.fillStyle = 'rgba(250, 204, 21, 0.12)'
      context.strokeStyle = '#facc15'
      context.lineWidth = 1.5
      context.setLineDash([4, 3])
      context.fillRect(
        left * CANVAS_SCALE,
        top * CANVAS_SCALE,
        width * CANVAS_SCALE,
        height * CANVAS_SCALE
      )
      context.strokeRect(
        left * CANVAS_SCALE + 0.75,
        top * CANVAS_SCALE + 0.75,
        width * CANVAS_SCALE - 1.5,
        height * CANVAS_SCALE - 1.5
      )
      context.restore()
    } else if (editor.selectionMask.value) {
      drawSelectionMask(context, editor.selectionMask.value, overlay.antsPhase)
    }

    drawHoverCursor(context, editor, overlay)
    if (editor.showGrid.value) drawPixelGrid(context)
  }

  return { render }
}
