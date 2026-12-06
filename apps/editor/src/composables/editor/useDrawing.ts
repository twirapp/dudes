import { ref } from 'vue'

import {
  drawEllipse,
  drawLine,
  drawRect,
  fillArea,
  formatHexColor,
  FRAME_SIZE,
  getPixel,
  isInside,
  isTransparent,
  readPixel,
  replaceColor,
  TRANSPARENT,
  writePixel
} from '@twirapp/dudes-sprite'
import type { Rgba, SpriteDocument } from '@twirapp/dudes-sprite'

import {
  bresenhamPoints,
  brushOffsets,
  expandSymmetry,
  filterPixelPerfect,
  shadeRgba,
  type Point
} from '../../lib/pixelPerfect.js'
import type { EditorCoreContext, ShapeTool } from './types.js'
import type { SelectionController } from './useSelection.js'

export function useDrawing(
  ctx: EditorCoreContext,
  selection: SelectionController
) {
  const isStroking = ref(false)
  let strokeBaseline: Uint8Array | null = null
  let strokePoints: Point[] = []
  let strokeShadedIndices: Set<number> | null = null
  let strokeButton: 'primary' | 'secondary' = 'primary'

  function stampAt(
    data: Uint8Array,
    cx: number,
    cy: number,
    color: Rgba,
    size: number
  ): void {
    const offsets = brushOffsets(size)
    const symPoints = expandSymmetry(
      cx,
      cy,
      ctx.symmetryX.value,
      ctx.symmetryY.value,
      ctx.symmetryAxisX.value,
      ctx.symmetryAxisY.value
    )

    for (const [sx, sy] of symPoints) {
      for (const [dx, dy] of offsets) {
        const px = sx + dx
        const py = sy + dy
        if (selection.canWritePixel(px, py)) {
          writePixel(data, px, py, color)
        }
      }
    }
  }

  function shadeAt(
    data: Uint8Array,
    cx: number,
    cy: number,
    delta: number,
    size: number
  ): void {
    const offsets = brushOffsets(size)
    const symPoints = expandSymmetry(
      cx,
      cy,
      ctx.symmetryX.value,
      ctx.symmetryY.value,
      ctx.symmetryAxisX.value,
      ctx.symmetryAxisY.value
    )

    for (const [sx, sy] of symPoints) {
      for (const [dx, dy] of offsets) {
        const px = sx + dx
        const py = sy + dy
        if (!selection.canWritePixel(px, py)) continue
        const idx = py * FRAME_SIZE + px
        if (strokeShadedIndices?.has(idx)) continue
        strokeShadedIndices?.add(idx)
        const current = readPixel(data, px, py)
        if (!isTransparent(current)) {
          writePixel(data, px, py, shadeRgba(current, delta))
        }
      }
    }
  }

  function beginStroke(button: 'primary' | 'secondary' = 'primary'): void {
    if (isStroking.value) return
    if (ctx.isActiveLayerLocked()) return
    if (
      ctx.tool.value === 'eyedropper' ||
      ctx.tool.value === 'marquee' ||
      ctx.tool.value === 'wand'
    ) {
      return
    }
    if (selection.floatingSelection.value) selection.commitFloatingSelection()

    ctx.history.push(ctx.doc.value)
    isStroking.value = true
    strokeButton = button
    strokePoints = []
    strokeBaseline =
      ctx.pixelPerfect.value && ctx.brushSize.value === 1
        ? ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value].slice()
        : null
    strokeShadedIndices = ctx.tool.value === 'shading' ? new Set<number>() : null
  }

  function endStroke(): void {
    isStroking.value = false
    strokeBaseline = null
    strokePoints = []
    strokeShadedIndices = null
  }

  function pickColorAt(
    x: number,
    y: number,
    target: 'primary' | 'secondary' = 'primary'
  ): void {
    if (!isInside(x, y)) return
    const picked = getPixel(
      ctx.doc.value,
      ctx.activeLayer.value,
      ctx.activeFrame.value,
      x,
      y
    )
    if (isTransparent(picked)) return
    const hex = formatHexColor(picked).slice(0, 7)
    if (target === 'secondary') ctx.setSecondaryColor(hex)
    else ctx.setColor(hex)
  }

  function applyPixelPerfectStroke(color: Rgba): void {
    if (!strokeBaseline) return
    const data = ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]
    data.set(strokeBaseline)
    const filtered = filterPixelPerfect(strokePoints)
    for (const [px, py] of filtered) {
      stampAt(data, px, py, color, 1)
    }
  }

  function fillWithSelection(
    data: Uint8Array,
    x: number,
    y: number,
    color: Rgba
  ): void {
    if (!selection.canWritePixel(x, y)) return
    const target = readPixel(data, x, y)
    if (target === color) return

    if (!ctx.fillContiguous.value) {
      for (let py = 0; py < FRAME_SIZE; py++) {
        for (let px = 0; px < FRAME_SIZE; px++) {
          if (selection.canWritePixel(px, py) && readPixel(data, px, py) === target) {
            writePixel(data, px, py, color)
          }
        }
      }
      return
    }

    const stack: Point[] = [[x, y]]
    const visited = new Uint8Array(FRAME_SIZE * FRAME_SIZE)
    while (stack.length > 0) {
      const [cx, cy] = stack.pop()!
      if (!selection.canWritePixel(cx, cy)) continue
      const idx = cy * FRAME_SIZE + cx
      if (visited[idx]) continue
      if (readPixel(data, cx, cy) !== target) continue
      visited[idx] = 1
      writePixel(data, cx, cy, color)
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1])
    }
  }

  function paint(
    x: number,
    y: number,
    button: 'primary' | 'secondary' = 'primary'
  ): void {
    if (!isInside(x, y)) return
    if (ctx.tool.value === 'eyedropper') {
      pickColorAt(x, y, button)
      return
    }
    if (ctx.isActiveLayerLocked()) return

    const data = ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]

    switch (ctx.tool.value) {
      case 'brush': {
        const color = ctx.resolveColor(button)
        if (strokeBaseline && ctx.brushSize.value === 1) {
          strokePoints.push([x, y])
          applyPixelPerfectStroke(color)
        } else {
          stampAt(data, x, y, color, ctx.brushSize.value)
        }
        break
      }
      case 'eraser': {
        if (strokeBaseline && ctx.brushSize.value === 1) {
          strokePoints.push([x, y])
          applyPixelPerfectStroke(TRANSPARENT)
        } else {
          stampAt(data, x, y, TRANSPARENT, ctx.brushSize.value)
        }
        break
      }
      case 'shading': {
        const delta =
          button === 'secondary' ? -ctx.shadingStep.value : ctx.shadingStep.value
        shadeAt(data, x, y, delta, ctx.brushSize.value)
        break
      }
      case 'fill': {
        const color = ctx.resolveColor(button)
        if (selection.selectionMask.value) {
          fillWithSelection(data, x, y, color)
        } else if (ctx.fillContiguous.value) {
          fillArea(
            ctx.doc.value,
            ctx.activeLayer.value,
            ctx.activeFrame.value,
            x,
            y,
            color
          )
        } else {
          const target = readPixel(data, x, y)
          replaceColor(
            ctx.doc.value,
            ctx.activeLayer.value,
            ctx.activeFrame.value,
            target,
            color
          )
        }
        break
      }
      case 'line':
      case 'rect':
      case 'ellipse':
        stampAt(data, x, y, ctx.resolveColor(button), 1)
        break
      default:
        return
    }

    ctx.touch()
  }

  function paintLine(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    button: 'primary' | 'secondary' = strokeButton
  ): void {
    if (ctx.isActiveLayerLocked()) return
    const data = ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]

    if (ctx.tool.value === 'brush' || ctx.tool.value === 'eraser') {
      const color =
        ctx.tool.value === 'eraser' ? TRANSPARENT : ctx.resolveColor(button)
      const segment = bresenhamPoints(x0, y0, x1, y1)

      if (strokeBaseline && ctx.brushSize.value === 1) {
        for (const pt of segment) {
          const last = strokePoints[strokePoints.length - 1]
          if (!last || last[0] !== pt[0] || last[1] !== pt[1]) {
            strokePoints.push(pt)
          }
        }
        applyPixelPerfectStroke(color)
      } else {
        for (const [px, py] of segment) {
          stampAt(data, px, py, color, ctx.brushSize.value)
        }
      }

      ctx.touch()
      return
    }

    if (ctx.tool.value === 'shading') {
      const delta =
        button === 'secondary' ? -ctx.shadingStep.value : ctx.shadingStep.value
      for (const [px, py] of bresenhamPoints(x0, y0, x1, y1)) {
        shadeAt(data, px, py, delta, ctx.brushSize.value)
      }
      ctx.touch()
      return
    }

    paint(x1, y1, button)
  }

  function erase(x: number, y: number): void {
    if (ctx.isActiveLayerLocked()) return
    const data = ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]
    stampAt(data, x, y, TRANSPARENT, ctx.brushSize.value)
    ctx.touch()
  }

  function eraseLine(x0: number, y0: number, x1: number, y1: number): void {
    if (ctx.isActiveLayerLocked()) return
    const data = ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]
    for (const [px, py] of bresenhamPoints(x0, y0, x1, y1)) {
      stampAt(data, px, py, TRANSPARENT, ctx.brushSize.value)
    }
    ctx.touch()
  }

  function paintShape(
    shape: ShapeTool,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    button: 'primary' | 'secondary' = 'primary'
  ): void {
    if (ctx.isActiveLayerLocked()) return
    if (selection.floatingSelection.value) selection.commitFloatingSelection()

    const color = ctx.resolveColor(button)
    ctx.history.push(ctx.doc.value)

    const scratchFrame = new Uint8Array(FRAME_SIZE * FRAME_SIZE * 4)
    const scratchDoc: SpriteDocument = {
      name: '',
      colors: ctx.doc.value.colors,
      collider: ctx.doc.value.collider,
      layers: {
        body: [scratchFrame],
        eyes: [scratchFrame],
        mouth: [scratchFrame],
        hat: [scratchFrame],
        cosmetics: [scratchFrame]
      }
    }

    const left = Math.min(x0, x1)
    const top = Math.min(y0, y1)
    const width = Math.abs(x1 - x0) + 1
    const height = Math.abs(y1 - y0) + 1

    if (shape === 'line') {
      drawLine(scratchDoc, 'body', 0, x0, y0, x1, y1, color)
    } else if (shape === 'rect') {
      drawRect(
        scratchDoc,
        'body',
        0,
        left,
        top,
        width,
        height,
        color,
        ctx.shapeFilled.value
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
        ctx.shapeFilled.value
      )
    }

    const target =
      ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]
    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        const px = readPixel(scratchFrame, x, y)
        if (isTransparent(px)) continue
        for (const [sx, sy] of expandSymmetry(
          x,
          y,
          ctx.symmetryX.value,
          ctx.symmetryY.value,
          ctx.symmetryAxisX.value,
          ctx.symmetryAxisY.value
        )) {
          if (selection.canWritePixel(sx, sy)) {
            writePixel(target, sx, sy, color)
          }
        }
      }
    }

    ctx.touch()
  }

  return {
    beginStroke,
    endStroke,
    pickColorAt,
    paint,
    paintLine,
    erase,
    eraseLine,
    paintShape,
    resetStroke: endStroke
  }
}
