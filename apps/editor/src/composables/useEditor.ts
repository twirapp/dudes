import { computed, ref, shallowRef, type ComputedRef, type Ref } from 'vue'

import {
  clearFrame,
  copyFrame,
  drawEllipse,
  drawLine,
  drawRect,
  fillArea,
  formatHexColor,
  FRAME_COUNT,
  getPixel,
  isTransparent,
  LAYERS,
  mirrorFrame,
  parseHexColor,
  setPixel,
  shiftFrame,
  stripToLayer,
  TRANSPARENT,
  validateDocument
} from '@twirapp/dudes-sprite'
import type {
  Layer,
  SpriteDocument,
  ValidationIssue
} from '@twirapp/dudes-sprite'

import { useHistory } from './useHistory.js'

export type EditorTool =
  | 'brush'
  | 'eraser'
  | 'fill'
  | 'eyedropper'
  | 'line'
  | 'rect'
  | 'ellipse'

export type ShapeTool = 'line' | 'rect' | 'ellipse'

export const DEFAULT_PALETTE = [
  '#FFFFFF',
  '#000000',
  '#D6D6D6',
  '#969696',
  '#201533',
  '#E6AC0C',
  '#FF0000',
  '#3EC7D9'
]

export interface Editor {
  doc: Ref<SpriteDocument>
  revision: Ref<number>
  activeLayer: Ref<Layer>
  activeFrame: Ref<number>
  tool: Ref<EditorTool>
  shapeFilled: Ref<boolean>
  palette: Ref<string[]>
  onionSkin: Ref<boolean>
  showGrid: Ref<boolean>
  showCollider: Ref<boolean>
  visibleLayers: Ref<Record<Layer, boolean>>
  hasClipboardFrame: Ref<boolean>
  issues: ComputedRef<ValidationIssue[]>
  canUndo: ComputedRef<boolean>
  canRedo: ComputedRef<boolean>
  setLayer: (layer: Layer) => void
  toggleLayerVisibility: (layer: Layer) => void
  setLayerColor: (layer: Layer, hex: string) => void
  setFrame: (frame: number) => void
  setTool: (tool: EditorTool) => void
  setName: (name: string) => void
  setColor: (hex: string) => void
  addColor: (hex: string) => void
  beginStroke: () => void
  endStroke: () => void
  paint: (x: number, y: number) => void
  paintLine: (x0: number, y0: number, x1: number, y1: number) => void
  erase: (x: number, y: number) => void
  eraseLine: (x0: number, y0: number, x1: number, y1: number) => void
  paintShape: (
    shape: ShapeTool,
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ) => void
  shiftActiveFrame: (dx: number, dy: number) => void
  mirrorActiveFrame: (axis: 'horizontal' | 'vertical') => void
  clearActiveLayerFrame: () => void
  clearActiveFrame: () => void
  copyActiveFrame: () => void
  pasteActiveFrame: () => boolean
  importActiveLayerStrip: (png: Uint8Array) => void
  undo: () => void
  redo: () => void
  saveFrameAndNext: () => boolean
  replaceDocument: (next: SpriteDocument) => void
}

function normalizeHex(hex: string): string {
  return formatHexColor(parseHexColor(hex)).slice(0, 7)
}

function createDefaultVisibility(): Record<Layer, boolean> {
  return Object.fromEntries(LAYERS.map((layer) => [layer, true])) as Record<
    Layer,
    boolean
  >
}

export function useEditor(initial: SpriteDocument): Editor {
  const doc = shallowRef(initial)
  const revision = ref(0)
  const activeLayer = ref<Layer>('body')
  const activeFrame = ref(0)
  const tool = ref<EditorTool>('brush')
  const shapeFilled = ref(false)
  const palette = ref<string[]>([...DEFAULT_PALETTE])
  const onionSkin = ref(false)
  const showGrid = ref(true)
  const showCollider = ref(false)
  const visibleLayers = ref<Record<Layer, boolean>>(createDefaultVisibility())
  const clipboardFrame = shallowRef<Record<Layer, Uint8Array> | null>(null)
  const hasClipboardFrame = computed(() => clipboardFrame.value !== null)
  const isStroking = ref(false)
  const history = useHistory(initial)

  const issues = computed<ValidationIssue[]>(() => {
    revision.value
    return validateDocument(doc.value)
  })

  function touch(): void {
    revision.value++
  }

  function setLayer(layer: Layer): void {
    activeLayer.value = layer
  }

  function toggleLayerVisibility(layer: Layer): void {
    visibleLayers.value = {
      ...visibleLayers.value,
      [layer]: !visibleLayers.value[layer]
    }
    touch()
  }

  function setLayerColor(layer: Layer, hex: string): void {
    const normalized = normalizeHex(hex)
    if (doc.value.colors[layer] === normalized) return
    history.push(doc.value)
    doc.value.colors[layer] = normalized
    touch()
  }

  function setFrame(frame: number): void {
    if (frame < 0 || frame >= FRAME_COUNT) return
    activeFrame.value = frame
  }

  function setTool(next: EditorTool): void {
    tool.value = next
  }

  function setName(name: string): void {
    doc.value.name = name.trim() || 'Untitled'
    touch()
  }

  function setColor(hex: string): void {
    palette.value[0] = normalizeHex(hex)
  }

  function addColor(hex: string): void {
    const color = normalizeHex(hex)
    if (palette.value.includes(color)) return
    palette.value.push(color)
  }

  function beginStroke(): void {
    if (isStroking.value) return
    if (tool.value === 'eyedropper') return
    history.push(doc.value)
    isStroking.value = true
  }

  function endStroke(): void {
    isStroking.value = false
  }

  function applyColor(x: number, y: number, color: number): void {
    setPixel(doc.value, activeLayer.value, activeFrame.value, x, y, color)
  }

  function paint(x: number, y: number): void {
    switch (tool.value) {
      case 'brush':
        applyColor(x, y, parseHexColor(palette.value[0]))
        break
      case 'eraser':
        applyColor(x, y, TRANSPARENT)
        break
      case 'fill':
        fillArea(
          doc.value,
          activeLayer.value,
          activeFrame.value,
          x,
          y,
          parseHexColor(palette.value[0])
        )
        break
      case 'eyedropper': {
        const picked = getPixel(
          doc.value,
          activeLayer.value,
          activeFrame.value,
          x,
          y
        )
        if (!isTransparent(picked)) {
          setColor(formatHexColor(picked))
        }
        return
      }
      case 'line':
      case 'rect':
      case 'ellipse':
        applyColor(x, y, parseHexColor(palette.value[0]))
        break
    }

    touch()
  }

  function paintLine(x0: number, y0: number, x1: number, y1: number): void {
    if (tool.value === 'brush' || tool.value === 'eraser') {
      drawLine(
        doc.value,
        activeLayer.value,
        activeFrame.value,
        x0,
        y0,
        x1,
        y1,
        tool.value === 'brush'
          ? parseHexColor(palette.value[0])
          : TRANSPARENT
      )
      touch()
      return
    }

    paint(x1, y1)
  }

  function erase(x: number, y: number): void {
    applyColor(x, y, TRANSPARENT)
    touch()
  }

  function eraseLine(x0: number, y0: number, x1: number, y1: number): void {
    drawLine(
      doc.value,
      activeLayer.value,
      activeFrame.value,
      x0,
      y0,
      x1,
      y1,
      TRANSPARENT
    )
    touch()
  }

  function paintShape(
    shape: ShapeTool,
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ): void {
    const color = parseHexColor(palette.value[0])
    const left = Math.min(x0, x1)
    const top = Math.min(y0, y1)
    const width = Math.abs(x1 - x0) + 1
    const height = Math.abs(y1 - y0) + 1

    history.push(doc.value)

    if (shape === 'line') {
      drawLine(doc.value, activeLayer.value, activeFrame.value, x0, y0, x1, y1, color)
    } else if (shape === 'rect') {
      drawRect(
        doc.value,
        activeLayer.value,
        activeFrame.value,
        left,
        top,
        width,
        height,
        color,
        shapeFilled.value
      )
    } else {
      drawEllipse(
        doc.value,
        activeLayer.value,
        activeFrame.value,
        left,
        top,
        width,
        height,
        color,
        shapeFilled.value
      )
    }

    touch()
  }

  function shiftActiveFrame(dx: number, dy: number): void {
    history.push(doc.value)
    shiftFrame(doc.value, activeFrame.value, dx, dy)
    touch()
  }

  function mirrorActiveFrame(axis: 'horizontal' | 'vertical'): void {
    history.push(doc.value)
    mirrorFrame(doc.value, activeFrame.value, axis)
    touch()
  }

  function clearActiveLayerFrame(): void {
    history.push(doc.value)
    clearFrame(doc.value, activeFrame.value, activeLayer.value)
    touch()
  }

  function clearActiveFrame(): void {
    history.push(doc.value)
    clearFrame(doc.value, activeFrame.value)
    touch()
  }

  function copyActiveFrame(): void {
    const snapshot = {} as Record<Layer, Uint8Array>
    for (const layer of LAYERS) {
      snapshot[layer] = doc.value.layers[layer][activeFrame.value].slice()
    }
    clipboardFrame.value = snapshot
  }

  function pasteActiveFrame(): boolean {
    if (!clipboardFrame.value) return false
    history.push(doc.value)
    for (const layer of LAYERS) {
      doc.value.layers[layer][activeFrame.value].set(clipboardFrame.value[layer])
    }
    touch()
    return true
  }

  function importActiveLayerStrip(png: Uint8Array): void {
    history.push(doc.value)
    try {
      stripToLayer(doc.value, activeLayer.value, png)
    } catch (cause) {
      const previous = history.undo(doc.value)
      if (previous) doc.value = previous
      throw cause
    }
    touch()
  }

  function undo(): void {
    const previous = history.undo(doc.value)
    if (!previous) return
    doc.value = previous
    touch()
  }

  function redo(): void {
    const next = history.redo(doc.value)
    if (!next) return
    doc.value = next
    touch()
  }

  function saveFrameAndNext(): boolean {
    if (activeFrame.value >= FRAME_COUNT - 1) return false

    history.push(doc.value)
    copyFrame(doc.value, activeFrame.value, activeFrame.value + 1)
    activeFrame.value++
    touch()
    return true
  }

  function replaceDocument(next: SpriteDocument): void {
    history.reset()
    doc.value = next
    activeFrame.value = 0
    activeLayer.value = 'body'
    visibleLayers.value = createDefaultVisibility()
    isStroking.value = false
    touch()
  }

  return {
    doc,
    revision,
    activeLayer,
    activeFrame,
    tool,
    shapeFilled,
    palette,
    onionSkin,
    showGrid,
    showCollider,
    visibleLayers,
    hasClipboardFrame,
    issues,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    setLayer,
    toggleLayerVisibility,
    setLayerColor,
    setFrame,
    setTool,
    setName,
    setColor,
    addColor,
    beginStroke,
    endStroke,
    paint,
    paintLine,
    erase,
    eraseLine,
    paintShape,
    shiftActiveFrame,
    mirrorActiveFrame,
    clearActiveLayerFrame,
    clearActiveFrame,
    copyActiveFrame,
    pasteActiveFrame,
    importActiveLayerStrip,
    undo,
    redo,
    saveFrameAndNext,
    replaceDocument
  }
}
