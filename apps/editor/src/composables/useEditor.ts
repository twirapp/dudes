import { computed, ref, shallowRef, type ComputedRef, type Ref } from 'vue'

import {
  applyRecipe,
  clearFrame,
  copyFrame,
  copyLayerFrame,
  createDocument,
  desaturateLayer,
  documentFromRecipe,
  documentToRecipe,
  drawEllipse,
  drawLine,
  drawRect,
  fillArea,
  formatHexColor,
  FRAME_COUNT,
  FRAME_SIZE,
  getPixel,
  isInside,
  isTransparent,
  LAYERS,
  mirrorFrame,
  mirrorLayerFrame,
  parseHexColor,
  readPixel,
  replaceColor,
  rotateLayerFrame,
  shiftFrame,
  shiftLayerFrame,
  stripToLayer,
  TRANSPARENT,
  validateDocument,
  writePixel
} from '@twirapp/dudes-sprite'
import type {
  Layer,
  Rgba,
  SpriteDocument,
  SpriteRecipe,
  ValidationIssue
} from '@twirapp/dudes-sprite'

import { PALETTE_PRESETS } from '../lib/palettes.js'
import type { PreviewMode } from '../lib/previewMotion.js'
import {
  bresenhamPoints,
  brushOffsets,
  expandSymmetry,
  filterPixelPerfect,
  magicWandMask,
  selectionBoundsFromMask,
  shadeRgba,
  type Point
} from '../lib/pixelPerfect.js'
import { useHistory } from './useHistory.js'

export type { PreviewMode }

export type EditorTool =
  | 'marquee'
  | 'wand'
  | 'move'
  | 'brush'
  | 'eraser'
  | 'fill'
  | 'eyedropper'
  | 'line'
  | 'rect'
  | 'ellipse'
  | 'shading'

export type ShapeTool = 'line' | 'rect' | 'ellipse'

export interface SelectionBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface FloatingSelection {
  pixels: Uint8Array
  mask: Uint8Array
  offsetX: number
  offsetY: number
}

export interface PixelClipboard {
  pixels: Uint8Array
  mask: Uint8Array
}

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
  brushSize: Ref<number>
  pixelPerfect: Ref<boolean>
  fillContiguous: Ref<boolean>
  shapeFilled: Ref<boolean>
  shadingStep: Ref<number>
  symmetryX: Ref<boolean>
  symmetryY: Ref<boolean>
  symmetryAxisX: Ref<number>
  symmetryAxisY: Ref<number>
  palette: Ref<string[]>
  activePresetId: Ref<string>
  secondaryColor: Ref<string>
  onionSkin: Ref<boolean>
  onionSkinNext: Ref<boolean>
  onionSkinTint: Ref<boolean>
  showGrid: Ref<boolean>
  showCollider: Ref<boolean>
  tiledPreview: Ref<boolean>
  visibleLayers: Ref<Record<Layer, boolean>>
  lockedLayers: Ref<Record<Layer, boolean>>
  selectionMask: Ref<Uint8Array | null>
  selectionBounds: ComputedRef<SelectionBounds | null>
  floatingSelection: Ref<FloatingSelection | null>
  hasClipboardFrame: ComputedRef<boolean>
  hasClipboardCel: ComputedRef<boolean>
  hasPixelClipboard: ComputedRef<boolean>
  previewMode: Ref<PreviewMode>
  previewFps: Ref<number>
  isPlaying: Ref<boolean>
  issues: ComputedRef<ValidationIssue[]>
  canUndo: ComputedRef<boolean>
  canRedo: ComputedRef<boolean>
  setLayer: (layer: Layer) => void
  setCel: (layer: Layer, frame: number) => void
  toggleLayerVisibility: (layer: Layer) => void
  soloLayer: (layer: Layer) => void
  toggleLayerLock: (layer: Layer) => void
  setLayerColor: (layer: Layer, hex: string) => void
  setFrame: (frame: number) => void
  stepFrame: (delta: number) => void
  setTool: (tool: EditorTool) => void
  setBrushSize: (size: number) => void
  setName: (name: string) => void
  setColor: (hex: string) => void
  setSecondaryColor: (hex: string) => void
  swapColors: () => void
  addColor: (hex: string) => void
  applyPalettePreset: (presetId: string) => void
  extractPaletteFromSprite: () => void
  beginStroke: (button?: 'primary' | 'secondary') => void
  endStroke: () => void
  paint: (x: number, y: number, button?: 'primary' | 'secondary') => void
  paintLine: (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    button?: 'primary' | 'secondary'
  ) => void
  erase: (x: number, y: number) => void
  eraseLine: (x0: number, y0: number, x1: number, y1: number) => void
  pickColorAt: (x: number, y: number, target?: 'primary' | 'secondary') => void
  paintShape: (
    shape: ShapeTool,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    button?: 'primary' | 'secondary'
  ) => void
  selectRect: (x0: number, y0: number, x1: number, y1: number, additive?: boolean) => void
  selectWand: (x: number, y: number, additive?: boolean) => void
  selectAll: () => void
  clearSelection: () => void
  isPointSelected: (x: number, y: number) => boolean
  liftSelection: () => boolean
  moveFloatingSelection: (dx: number, dy: number) => void
  commitFloatingSelection: () => void
  deleteSelection: () => boolean
  copySelection: () => boolean
  cutSelection: () => boolean
  pasteSelection: () => boolean
  shiftActiveLayer: (dx: number, dy: number) => void
  shiftActiveFrame: (dx: number, dy: number) => void
  mirrorActiveLayer: (axis: 'horizontal' | 'vertical') => void
  mirrorActiveFrame: (axis: 'horizontal' | 'vertical') => void
  rotateActiveLayer: (direction: 'cw' | 'ccw') => void
  clearActiveLayerFrame: () => void
  clearActiveFrame: () => void
  copyActiveCel: () => void
  pasteActiveCel: () => boolean
  duplicateCelToNext: () => boolean
  copyActiveFrame: () => void
  pasteActiveFrame: () => boolean
  fixBodyGrayscale: () => void
  importActiveLayerStrip: (png: Uint8Array) => void
  applySpriteRecipe: (recipe: SpriteRecipe, mode?: 'overlay' | 'replace') => void
  exportRecipe: () => SpriteRecipe
  undo: () => void
  redo: () => void
  saveFrameAndNext: () => boolean
  replaceDocument: (next: SpriteDocument) => void
}

function normalizeHex(hex: string): string {
  return formatHexColor(parseHexColor(hex)).slice(0, 7)
}

function createLayerFlags(value: boolean): Record<Layer, boolean> {
  return Object.fromEntries(LAYERS.map((layer) => [layer, value])) as Record<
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
  const brushSize = ref(1)
  const pixelPerfect = ref(true)
  const fillContiguous = ref(true)
  const shapeFilled = ref(false)
  const shadingStep = ref(24)
  const symmetryX = ref(false)
  const symmetryY = ref(false)
  const symmetryAxisX = ref(FRAME_SIZE / 2)
  const symmetryAxisY = ref(FRAME_SIZE / 2)

  const palette = ref<string[]>([...DEFAULT_PALETTE])
  const activePresetId = ref('twir')
  const secondaryColor = ref<string>('transparent')

  const onionSkin = ref(false)
  const onionSkinNext = ref(false)
  const onionSkinTint = ref(true)
  const showGrid = ref(true)
  const showCollider = ref(false)
  const tiledPreview = ref(false)

  const visibleLayers = ref<Record<Layer, boolean>>(createLayerFlags(true))
  const lockedLayers = ref<Record<Layer, boolean>>(createLayerFlags(false))

  const selectionMask = shallowRef<Uint8Array | null>(null)
  const selectionBounds = computed<SelectionBounds | null>(() =>
    selectionBoundsFromMask(selectionMask.value)
  )
  const floatingSelection = shallowRef<FloatingSelection | null>(null)

  const clipboardFrame = shallowRef<Record<Layer, Uint8Array> | null>(null)
  const clipboardCel = shallowRef<Uint8Array | null>(null)
  const pixelClipboard = shallowRef<PixelClipboard | null>(null)

  const hasClipboardFrame = computed(() => clipboardFrame.value !== null)
  const hasClipboardCel = computed(() => clipboardCel.value !== null)
  const hasPixelClipboard = computed(() => pixelClipboard.value !== null)

  const previewMode = ref<PreviewMode>('all')
  const previewFps = ref(8)
  const isPlaying = ref(true)

  const isStroking = ref(false)
  let strokeBaseline: Uint8Array | null = null
  let strokePoints: Point[] = []
  let strokeShadedIndices: Set<number> | null = null
  let strokeButton: 'primary' | 'secondary' = 'primary'

  const history = useHistory(initial)

  const issues = computed<ValidationIssue[]>(() => {
    revision.value
    return validateDocument(doc.value)
  })

  function touch(): void {
    revision.value++
  }

  function isActiveLayerLocked(): boolean {
    return lockedLayers.value[activeLayer.value]
  }

  function resolveColor(button: 'primary' | 'secondary' = 'primary'): Rgba {
    if (button === 'secondary') {
      if (secondaryColor.value === 'transparent') return TRANSPARENT
      return parseHexColor(secondaryColor.value)
    }
    return parseHexColor(palette.value[0])
  }

  function setLayer(layer: Layer): void {
    if (floatingSelection.value) commitFloatingSelection()
    activeLayer.value = layer
  }

  function setCel(layer: Layer, frame: number): void {
    if (floatingSelection.value) commitFloatingSelection()
    activeLayer.value = layer
    if (frame >= 0 && frame < FRAME_COUNT) {
      activeFrame.value = frame
    }
  }

  function toggleLayerVisibility(layer: Layer): void {
    visibleLayers.value = {
      ...visibleLayers.value,
      [layer]: !visibleLayers.value[layer]
    }
    touch()
  }

  function soloLayer(layer: Layer): void {
    const othersVisible = LAYERS.some(
      (item) => item !== layer && visibleLayers.value[item]
    )
    const next = createLayerFlags(!othersVisible)
    next[layer] = true
    visibleLayers.value = next
    touch()
  }

  function toggleLayerLock(layer: Layer): void {
    lockedLayers.value = {
      ...lockedLayers.value,
      [layer]: !lockedLayers.value[layer]
    }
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
    if (floatingSelection.value) commitFloatingSelection()
    activeFrame.value = frame
  }

  function stepFrame(delta: number): void {
    const next = (activeFrame.value + delta + FRAME_COUNT) % FRAME_COUNT
    setFrame(next)
  }

  function setTool(next: EditorTool): void {
    if (floatingSelection.value && next !== 'marquee' && next !== 'move') {
      commitFloatingSelection()
    }
    tool.value = next
  }

  function setBrushSize(size: number): void {
    brushSize.value = Math.max(1, Math.min(5, Math.round(size)))
  }

  function setName(name: string): void {
    doc.value.name = name.trim() || 'Untitled'
    touch()
  }

  function setColor(hex: string): void {
    palette.value[0] = normalizeHex(hex)
  }

  function setSecondaryColor(hex: string): void {
    if (hex === 'transparent') {
      secondaryColor.value = 'transparent'
      return
    }
    secondaryColor.value = normalizeHex(hex)
  }

  function swapColors(): void {
    const currentPrimary = palette.value[0]
    if (secondaryColor.value === 'transparent') {
      secondaryColor.value = currentPrimary
      return
    }
    palette.value[0] = secondaryColor.value
    secondaryColor.value = currentPrimary
  }

  function addColor(hex: string): void {
    const color = normalizeHex(hex)
    if (palette.value.includes(color)) return
    palette.value.push(color)
  }

  function applyPalettePreset(presetId: string): void {
    const preset = PALETTE_PRESETS.find((item) => item.id === presetId)
    if (!preset) return
    activePresetId.value = preset.id
    palette.value = [...preset.colors]
  }

  function extractPaletteFromSprite(): void {
    const unique = new Set<string>()
    for (const layer of LAYERS) {
      for (let frame = 0; frame < FRAME_COUNT; frame++) {
        const data = doc.value.layers[layer][frame]
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] === 0) continue
          const packed =
            ((data[i] << 24) |
              (data[i + 1] << 16) |
              (data[i + 2] << 8) |
              0xff) >>>
            0
          unique.add(formatHexColor(packed).slice(0, 7))
          if (unique.size >= 32) break
        }
        if (unique.size >= 32) break
      }
      if (unique.size >= 32) break
    }

    if (unique.size > 0) {
      palette.value = Array.from(unique)
      activePresetId.value = 'custom'
    }
  }

  function isPointSelected(x: number, y: number): boolean {
    if (!isInside(x, y)) return false
    const mask = selectionMask.value
    if (!mask) return false
    return mask[y * FRAME_SIZE + x] === 1
  }

  function canWritePixel(x: number, y: number): boolean {
    if (!isInside(x, y)) return false
    const mask = selectionMask.value
    if (!mask) return true
    return mask[y * FRAME_SIZE + x] === 1
  }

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
      symmetryX.value,
      symmetryY.value,
      symmetryAxisX.value,
      symmetryAxisY.value
    )

    for (const [sx, sy] of symPoints) {
      for (const [dx, dy] of offsets) {
        const px = sx + dx
        const py = sy + dy
        if (canWritePixel(px, py)) {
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
      symmetryX.value,
      symmetryY.value,
      symmetryAxisX.value,
      symmetryAxisY.value
    )

    for (const [sx, sy] of symPoints) {
      for (const [dx, dy] of offsets) {
        const px = sx + dx
        const py = sy + dy
        if (!canWritePixel(px, py)) continue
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
    if (isActiveLayerLocked()) return
    if (tool.value === 'eyedropper' || tool.value === 'marquee' || tool.value === 'wand') {
      return
    }
    if (floatingSelection.value) commitFloatingSelection()

    history.push(doc.value)
    isStroking.value = true
    strokeButton = button
    strokePoints = []
    strokeBaseline =
      pixelPerfect.value && brushSize.value === 1
        ? doc.value.layers[activeLayer.value][activeFrame.value].slice()
        : null
    strokeShadedIndices = tool.value === 'shading' ? new Set<number>() : null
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
    const picked = getPixel(doc.value, activeLayer.value, activeFrame.value, x, y)
    if (isTransparent(picked)) return
    const hex = formatHexColor(picked).slice(0, 7)
    if (target === 'secondary') setSecondaryColor(hex)
    else setColor(hex)
  }

  function applyPixelPerfectStroke(color: Rgba): void {
    if (!strokeBaseline) return
    const data = doc.value.layers[activeLayer.value][activeFrame.value]
    data.set(strokeBaseline)
    const filtered = filterPixelPerfect(strokePoints)
    for (const [px, py] of filtered) {
      stampAt(data, px, py, color, 1)
    }
  }

  function paint(
    x: number,
    y: number,
    button: 'primary' | 'secondary' = 'primary'
  ): void {
    if (!isInside(x, y)) return
    if (tool.value === 'eyedropper') {
      pickColorAt(x, y, button)
      return
    }
    if (isActiveLayerLocked()) return

    const data = doc.value.layers[activeLayer.value][activeFrame.value]

    switch (tool.value) {
      case 'brush': {
        const color = resolveColor(button)
        if (strokeBaseline && brushSize.value === 1) {
          strokePoints.push([x, y])
          applyPixelPerfectStroke(color)
        } else {
          stampAt(data, x, y, color, brushSize.value)
        }
        break
      }
      case 'eraser': {
        if (strokeBaseline && brushSize.value === 1) {
          strokePoints.push([x, y])
          applyPixelPerfectStroke(TRANSPARENT)
        } else {
          stampAt(data, x, y, TRANSPARENT, brushSize.value)
        }
        break
      }
      case 'shading': {
        const delta = button === 'secondary' ? -shadingStep.value : shadingStep.value
        shadeAt(data, x, y, delta, brushSize.value)
        break
      }
      case 'fill': {
        const color = resolveColor(button)
        if (selectionMask.value) {
          if (!canWritePixel(x, y)) return
          const target = readPixel(data, x, y)
          if (target === color) return
          if (!fillContiguous.value) {
            for (let py = 0; py < FRAME_SIZE; py++) {
              for (let px = 0; px < FRAME_SIZE; px++) {
                if (canWritePixel(px, py) && readPixel(data, px, py) === target) {
                  writePixel(data, px, py, color)
                }
              }
            }
          } else {
            const stack: Point[] = [[x, y]]
            const visited = new Uint8Array(FRAME_SIZE * FRAME_SIZE)
            while (stack.length > 0) {
              const [cx, cy] = stack.pop()!
              if (!canWritePixel(cx, cy)) continue
              const idx = cy * FRAME_SIZE + cx
              if (visited[idx]) continue
              if (readPixel(data, cx, cy) !== target) continue
              visited[idx] = 1
              writePixel(data, cx, cy, color)
              stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1])
            }
          }
        } else if (fillContiguous.value) {
          fillArea(doc.value, activeLayer.value, activeFrame.value, x, y, color)
        } else {
          const target = readPixel(data, x, y)
          replaceColor(doc.value, activeLayer.value, activeFrame.value, target, color)
        }
        break
      }
      case 'line':
      case 'rect':
      case 'ellipse':
        stampAt(data, x, y, resolveColor(button), 1)
        break
      default:
        return
    }

    touch()
  }

  function paintLine(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    button: 'primary' | 'secondary' = strokeButton
  ): void {
    if (isActiveLayerLocked()) return
    const data = doc.value.layers[activeLayer.value][activeFrame.value]

    if (tool.value === 'brush' || tool.value === 'eraser') {
      const color = tool.value === 'eraser' ? TRANSPARENT : resolveColor(button)
      const segment = bresenhamPoints(x0, y0, x1, y1)

      if (strokeBaseline && brushSize.value === 1) {
        for (const pt of segment) {
          const last = strokePoints[strokePoints.length - 1]
          if (!last || last[0] !== pt[0] || last[1] !== pt[1]) {
            strokePoints.push(pt)
          }
        }
        applyPixelPerfectStroke(color)
      } else {
        for (const [px, py] of segment) {
          stampAt(data, px, py, color, brushSize.value)
        }
      }

      touch()
      return
    }

    if (tool.value === 'shading') {
      const delta = button === 'secondary' ? -shadingStep.value : shadingStep.value
      for (const [px, py] of bresenhamPoints(x0, y0, x1, y1)) {
        shadeAt(data, px, py, delta, brushSize.value)
      }
      touch()
      return
    }

    paint(x1, y1, button)
  }

  function erase(x: number, y: number): void {
    if (isActiveLayerLocked()) return
    const data = doc.value.layers[activeLayer.value][activeFrame.value]
    stampAt(data, x, y, TRANSPARENT, brushSize.value)
    touch()
  }

  function eraseLine(x0: number, y0: number, x1: number, y1: number): void {
    if (isActiveLayerLocked()) return
    const data = doc.value.layers[activeLayer.value][activeFrame.value]
    for (const [px, py] of bresenhamPoints(x0, y0, x1, y1)) {
      stampAt(data, px, py, TRANSPARENT, brushSize.value)
    }
    touch()
  }

  function paintShape(
    shape: ShapeTool,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    button: 'primary' | 'secondary' = 'primary'
  ): void {
    if (isActiveLayerLocked()) return
    if (floatingSelection.value) commitFloatingSelection()

    const color = resolveColor(button)
    history.push(doc.value)

    const scratchFrame = new Uint8Array(FRAME_SIZE * FRAME_SIZE * 4)
    const scratchDoc: SpriteDocument = {
      name: '',
      colors: doc.value.colors,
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
      drawRect(scratchDoc, 'body', 0, left, top, width, height, color, shapeFilled.value)
    } else {
      drawEllipse(scratchDoc, 'body', 0, left, top, width, height, color, shapeFilled.value)
    }

    const target = doc.value.layers[activeLayer.value][activeFrame.value]
    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        const px = readPixel(scratchFrame, x, y)
        if (isTransparent(px)) continue
        for (const [sx, sy] of expandSymmetry(
          x,
          y,
          symmetryX.value,
          symmetryY.value,
          symmetryAxisX.value,
          symmetryAxisY.value
        )) {
          if (canWritePixel(sx, sy)) {
            writePixel(target, sx, sy, color)
          }
        }
      }
    }

    touch()
  }

  function selectRect(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    additive = false
  ): void {
    if (floatingSelection.value) commitFloatingSelection()
    const mask =
      additive && selectionMask.value
        ? selectionMask.value.slice()
        : new Uint8Array(FRAME_SIZE * FRAME_SIZE)

    const left = Math.max(0, Math.min(x0, x1))
    const right = Math.min(FRAME_SIZE - 1, Math.max(x0, x1))
    const top = Math.max(0, Math.min(y0, y1))
    const bottom = Math.min(FRAME_SIZE - 1, Math.max(y0, y1))

    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        mask[y * FRAME_SIZE + x] = 1
      }
    }

    selectionMask.value = mask
    touch()
  }

  function selectWand(x: number, y: number, additive = false): void {
    if (floatingSelection.value) commitFloatingSelection()
    const data = doc.value.layers[activeLayer.value][activeFrame.value]
    const wand = magicWandMask(data, x, y, fillContiguous.value)

    if (additive && selectionMask.value) {
      const merged = selectionMask.value.slice()
      for (let i = 0; i < merged.length; i++) {
        if (wand[i]) merged[i] = 1
      }
      selectionMask.value = merged
    } else {
      selectionMask.value = wand
    }
    touch()
  }

  function selectAll(): void {
    if (floatingSelection.value) commitFloatingSelection()
    const mask = new Uint8Array(FRAME_SIZE * FRAME_SIZE)
    mask.fill(1)
    selectionMask.value = mask
    touch()
  }

  function clearSelection(): void {
    if (floatingSelection.value) commitFloatingSelection()
    if (!selectionMask.value) return
    selectionMask.value = null
    touch()
  }

  function liftSelection(): boolean {
    if (floatingSelection.value) return true
    if (isActiveLayerLocked()) return false
    const mask = selectionMask.value
    if (!mask) return false

    history.push(doc.value)
    const data = doc.value.layers[activeLayer.value][activeFrame.value]
    const pixels = new Uint8Array(FRAME_SIZE * FRAME_SIZE * 4)

    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        if (!mask[y * FRAME_SIZE + x]) continue
        const idx = (y * FRAME_SIZE + x) * 4
        pixels.set(data.subarray(idx, idx + 4), idx)
        data.fill(0, idx, idx + 4)
      }
    }

    floatingSelection.value = {
      pixels,
      mask: mask.slice(),
      offsetX: 0,
      offsetY: 0
    }
    touch()
    return true
  }

  function moveFloatingSelection(dx: number, dy: number): void {
    const current = floatingSelection.value
    if (!current) return

    const nextOffsetX = current.offsetX + dx
    const nextOffsetY = current.offsetY + dy
    const movedMask = new Uint8Array(FRAME_SIZE * FRAME_SIZE)

    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        if (!current.mask[y * FRAME_SIZE + x]) continue
        const tx = x + nextOffsetX
        const ty = y + nextOffsetY
        if (isInside(tx, ty)) {
          movedMask[ty * FRAME_SIZE + tx] = 1
        }
      }
    }

    floatingSelection.value = {
      ...current,
      offsetX: nextOffsetX,
      offsetY: nextOffsetY
    }
    selectionMask.value = movedMask
    touch()
  }

  function commitFloatingSelection(): void {
    const current = floatingSelection.value
    if (!current) return

    const data = doc.value.layers[activeLayer.value][activeFrame.value]
    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        if (!current.mask[y * FRAME_SIZE + x]) continue
        const tx = x + current.offsetX
        const ty = y + current.offsetY
        if (!isInside(tx, ty)) continue
        const srcIdx = (y * FRAME_SIZE + x) * 4
        if (current.pixels[srcIdx + 3] === 0) continue
        const dstIdx = (ty * FRAME_SIZE + tx) * 4
        data.set(current.pixels.subarray(srcIdx, srcIdx + 4), dstIdx)
      }
    }

    floatingSelection.value = null
    touch()
  }

  function deleteSelection(): boolean {
    if (isActiveLayerLocked()) return false
    if (floatingSelection.value) {
      floatingSelection.value = null
      touch()
      return true
    }

    const mask = selectionMask.value
    if (!mask) return false

    history.push(doc.value)
    const data = doc.value.layers[activeLayer.value][activeFrame.value]
    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        if (!mask[y * FRAME_SIZE + x]) continue
        const idx = (y * FRAME_SIZE + x) * 4
        data.fill(0, idx, idx + 4)
      }
    }
    touch()
    return true
  }

  function copySelection(): boolean {
    const floating = floatingSelection.value
    if (floating) {
      const shiftedPixels = new Uint8Array(FRAME_SIZE * FRAME_SIZE * 4)
      const shiftedMask = new Uint8Array(FRAME_SIZE * FRAME_SIZE)
      for (let y = 0; y < FRAME_SIZE; y++) {
        for (let x = 0; x < FRAME_SIZE; x++) {
          if (!floating.mask[y * FRAME_SIZE + x]) continue
          const tx = x + floating.offsetX
          const ty = y + floating.offsetY
          if (!isInside(tx, ty)) continue
          shiftedMask[ty * FRAME_SIZE + tx] = 1
          const srcIdx = (y * FRAME_SIZE + x) * 4
          const dstIdx = (ty * FRAME_SIZE + tx) * 4
          shiftedPixels.set(floating.pixels.subarray(srcIdx, srcIdx + 4), dstIdx)
        }
      }
      pixelClipboard.value = { pixels: shiftedPixels, mask: shiftedMask }
      return true
    }

    const mask = selectionMask.value
    if (!mask) return false

    const data = doc.value.layers[activeLayer.value][activeFrame.value]
    const pixels = new Uint8Array(FRAME_SIZE * FRAME_SIZE * 4)
    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        if (!mask[y * FRAME_SIZE + x]) continue
        const idx = (y * FRAME_SIZE + x) * 4
        pixels.set(data.subarray(idx, idx + 4), idx)
      }
    }
    pixelClipboard.value = { pixels, mask: mask.slice() }
    return true
  }

  function cutSelection(): boolean {
    if (!copySelection()) return false
    return deleteSelection()
  }

  function pasteSelection(): boolean {
    if (isActiveLayerLocked()) return false
    const clip = pixelClipboard.value
    if (!clip) return false
    if (floatingSelection.value) commitFloatingSelection()

    history.push(doc.value)
    floatingSelection.value = {
      pixels: clip.pixels.slice(),
      mask: clip.mask.slice(),
      offsetX: 0,
      offsetY: 0
    }
    selectionMask.value = clip.mask.slice()
    touch()
    return true
  }

  function shiftActiveLayer(dx: number, dy: number): void {
    if (isActiveLayerLocked()) return
    if (floatingSelection.value) {
      moveFloatingSelection(dx, dy)
      return
    }
    if (selectionMask.value) {
      if (liftSelection()) moveFloatingSelection(dx, dy)
      return
    }
    history.push(doc.value)
    shiftLayerFrame(doc.value, activeLayer.value, activeFrame.value, dx, dy)
    touch()
  }

  function shiftActiveFrame(dx: number, dy: number): void {
    if (floatingSelection.value) commitFloatingSelection()
    history.push(doc.value)
    shiftFrame(doc.value, activeFrame.value, dx, dy)
    touch()
  }

  function mirrorActiveLayer(axis: 'horizontal' | 'vertical'): void {
    if (isActiveLayerLocked()) return
    if (floatingSelection.value) commitFloatingSelection()
    history.push(doc.value)
    mirrorLayerFrame(doc.value, activeLayer.value, activeFrame.value, axis)
    touch()
  }

  function mirrorActiveFrame(axis: 'horizontal' | 'vertical'): void {
    if (floatingSelection.value) commitFloatingSelection()
    history.push(doc.value)
    mirrorFrame(doc.value, activeFrame.value, axis)
    touch()
  }

  function rotateActiveLayer(direction: 'cw' | 'ccw'): void {
    if (isActiveLayerLocked()) return
    if (floatingSelection.value) commitFloatingSelection()
    history.push(doc.value)
    rotateLayerFrame(doc.value, activeLayer.value, activeFrame.value, direction)
    touch()
  }

  function clearActiveLayerFrame(): void {
    if (isActiveLayerLocked()) return
    if (floatingSelection.value) floatingSelection.value = null
    history.push(doc.value)
    clearFrame(doc.value, activeFrame.value, activeLayer.value)
    touch()
  }

  function clearActiveFrame(): void {
    if (floatingSelection.value) floatingSelection.value = null
    history.push(doc.value)
    clearFrame(doc.value, activeFrame.value)
    touch()
  }

  function copyActiveCel(): void {
    if (floatingSelection.value) commitFloatingSelection()
    clipboardCel.value =
      doc.value.layers[activeLayer.value][activeFrame.value].slice()
  }

  function pasteActiveCel(): boolean {
    if (isActiveLayerLocked() || !clipboardCel.value) return false
    if (floatingSelection.value) commitFloatingSelection()
    history.push(doc.value)
    doc.value.layers[activeLayer.value][activeFrame.value].set(clipboardCel.value)
    touch()
    return true
  }

  function duplicateCelToNext(): boolean {
    if (activeFrame.value >= FRAME_COUNT - 1) return false
    if (floatingSelection.value) commitFloatingSelection()
    history.push(doc.value)
    copyLayerFrame(
      doc.value,
      activeLayer.value,
      activeFrame.value,
      activeFrame.value + 1
    )
    activeFrame.value++
    touch()
    return true
  }

  function copyActiveFrame(): void {
    if (floatingSelection.value) commitFloatingSelection()
    const snapshot = {} as Record<Layer, Uint8Array>
    for (const layer of LAYERS) {
      snapshot[layer] = doc.value.layers[layer][activeFrame.value].slice()
    }
    clipboardFrame.value = snapshot
  }

  function pasteActiveFrame(): boolean {
    if (!clipboardFrame.value) return false
    if (floatingSelection.value) commitFloatingSelection()
    history.push(doc.value)
    for (const layer of LAYERS) {
      doc.value.layers[layer][activeFrame.value].set(clipboardFrame.value[layer])
    }
    touch()
    return true
  }

  function fixBodyGrayscale(): void {
    if (floatingSelection.value) commitFloatingSelection()
    history.push(doc.value)
    desaturateLayer(doc.value, 'body')
    touch()
  }

  function importActiveLayerStrip(png: Uint8Array): void {
    if (isActiveLayerLocked()) return
    if (floatingSelection.value) commitFloatingSelection()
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

  function applySpriteRecipe(
    recipe: SpriteRecipe,
    mode: 'overlay' | 'replace' = 'replace'
  ): void {
    if (floatingSelection.value) commitFloatingSelection()
    selectionMask.value = null
    history.push(doc.value)
    try {
      if (mode === 'replace') {
        const next = documentFromRecipe(
          recipe,
          createDocument(recipe.name ?? doc.value.name)
        )
        doc.value = next
      } else {
        applyRecipe(doc.value, recipe)
      }
    } catch (cause) {
      const previous = history.undo(doc.value)
      if (previous) doc.value = previous
      throw cause
    }
    touch()
  }

  function exportRecipe(): SpriteRecipe {
    return documentToRecipe(doc.value)
  }

  function undo(): void {
    floatingSelection.value = null
    const previous = history.undo(doc.value)
    if (!previous) return
    doc.value = previous
    touch()
  }

  function redo(): void {
    floatingSelection.value = null
    const next = history.redo(doc.value)
    if (!next) return
    doc.value = next
    touch()
  }

  function saveFrameAndNext(): boolean {
    if (activeFrame.value >= FRAME_COUNT - 1) return false
    if (floatingSelection.value) commitFloatingSelection()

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
    visibleLayers.value = createLayerFlags(true)
    lockedLayers.value = createLayerFlags(false)
    selectionMask.value = null
    floatingSelection.value = null
    isStroking.value = false
    strokeBaseline = null
    strokePoints = []
    touch()
  }

  return {
    doc,
    revision,
    activeLayer,
    activeFrame,
    tool,
    brushSize,
    pixelPerfect,
    fillContiguous,
    shapeFilled,
    shadingStep,
    symmetryX,
    symmetryY,
    symmetryAxisX,
    symmetryAxisY,
    palette,
    activePresetId,
    secondaryColor,
    onionSkin,
    onionSkinNext,
    onionSkinTint,
    showGrid,
    showCollider,
    tiledPreview,
    visibleLayers,
    lockedLayers,
    selectionMask,
    selectionBounds,
    floatingSelection,
    hasClipboardFrame,
    hasClipboardCel,
    hasPixelClipboard,
    previewMode,
    previewFps,
    isPlaying,
    issues,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    setLayer,
    setCel,
    toggleLayerVisibility,
    soloLayer,
    toggleLayerLock,
    setLayerColor,
    setFrame,
    stepFrame,
    setTool,
    setBrushSize,
    setName,
    setColor,
    setSecondaryColor,
    swapColors,
    addColor,
    applyPalettePreset,
    extractPaletteFromSprite,
    beginStroke,
    endStroke,
    paint,
    paintLine,
    erase,
    eraseLine,
    pickColorAt,
    paintShape,
    selectRect,
    selectWand,
    selectAll,
    clearSelection,
    isPointSelected,
    liftSelection,
    moveFloatingSelection,
    commitFloatingSelection,
    deleteSelection,
    copySelection,
    cutSelection,
    pasteSelection,
    shiftActiveLayer,
    shiftActiveFrame,
    mirrorActiveLayer,
    mirrorActiveFrame,
    rotateActiveLayer,
    clearActiveLayerFrame,
    clearActiveFrame,
    copyActiveCel,
    pasteActiveCel,
    duplicateCelToNext,
    copyActiveFrame,
    pasteActiveFrame,
    fixBodyGrayscale,
    importActiveLayerStrip,
    applySpriteRecipe,
    exportRecipe,
    undo,
    redo,
    saveFrameAndNext,
    replaceDocument
  }
}
