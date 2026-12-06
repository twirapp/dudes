import { computed, ref, shallowRef } from 'vue'

import {
  colliderEquals,
  formatHexColor,
  FRAME_COUNT,
  FRAME_SIZE,
  LAYERS,
  parseCollider,
  parseHexColor,
  TRANSPARENT,
  validateDocument
} from '@twirapp/dudes-sprite'
import type {
  ColliderBox,
  Layer,
  Rgba,
  SpriteDocument,
  ValidationIssue
} from '@twirapp/dudes-sprite'

import { PALETTE_PRESETS } from '../lib/palettes.js'
import type { PreviewMode } from '../lib/previewMotion.js'
import { useHistory } from './useHistory.js'
import {
  DEFAULT_PALETTE,
  type Editor,
  type EditorCoreContext,
  type EditorTool,
  type FloatingSelection,
  type PixelClipboard,
  type SelectionBounds,
  type ShapeTool
} from './editor/types.js'
import { useDrawing } from './editor/useDrawing.js'
import { useFrameActions } from './editor/useFrameActions.js'
import { useSelection } from './editor/useSelection.js'

export {
  DEFAULT_PALETTE,
  type Editor,
  type EditorTool,
  type FloatingSelection,
  type PixelClipboard,
  type PreviewMode,
  type SelectionBounds,
  type ShapeTool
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
  initial.collider = parseCollider(initial.collider)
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

  const previewMode = ref<PreviewMode>('all')
  const previewFps = ref(8)
  const isPlaying = ref(true)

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

  function setColor(hex: string): void {
    palette.value[0] = normalizeHex(hex)
  }

  function setSecondaryColor(hex: string): void {
    secondaryColor.value = hex === 'transparent' ? 'transparent' : normalizeHex(hex)
  }

  const core: EditorCoreContext = {
    doc,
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
    history,
    touch,
    isActiveLayerLocked,
    resolveColor,
    setColor,
    setSecondaryColor
  }

  const selection = useSelection(core)
  const drawing = useDrawing(core, selection)
  const frameActions = useFrameActions(core, selection)

  function setLayer(layer: Layer): void {
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    activeLayer.value = layer
  }

  function setCel(layer: Layer, frame: number): void {
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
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
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    activeFrame.value = frame
  }

  function stepFrame(delta: number): void {
    setFrame((activeFrame.value + delta + FRAME_COUNT) % FRAME_COUNT)
  }

  function setTool(next: EditorTool): void {
    if (selection.floatingSelection.value && next !== 'marquee' && next !== 'move') {
      selection.commitFloatingSelection()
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

  function setCollider(next: ColliderBox, recordHistory = false): void {
    const normalized = parseCollider(next)
    if (colliderEquals(parseCollider(doc.value.collider), normalized)) return
    if (recordHistory) history.push(doc.value)
    doc.value.collider = normalized
    touch()
  }

  function undo(): void {
    selection.floatingSelection.value = null
    const previous = history.undo(doc.value)
    if (!previous) return
    doc.value = previous
    touch()
  }

  function redo(): void {
    selection.floatingSelection.value = null
    const next = history.redo(doc.value)
    if (!next) return
    doc.value = next
    touch()
  }

  function replaceDocument(next: SpriteDocument): void {
    next.collider = parseCollider(next.collider)
    history.reset()
    doc.value = next
    activeFrame.value = 0
    activeLayer.value = 'body'
    visibleLayers.value = createLayerFlags(true)
    lockedLayers.value = createLayerFlags(false)
    selection.resetSelection()
    drawing.resetStroke()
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
    selectionMask: selection.selectionMask,
    selectionBounds: selection.selectionBounds,
    floatingSelection: selection.floatingSelection,
    hasClipboardFrame: frameActions.hasClipboardFrame,
    hasClipboardCel: frameActions.hasClipboardCel,
    hasPixelClipboard: selection.hasPixelClipboard,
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
    beginStroke: drawing.beginStroke,
    endStroke: drawing.endStroke,
    paint: drawing.paint,
    paintLine: drawing.paintLine,
    erase: drawing.erase,
    eraseLine: drawing.eraseLine,
    pickColorAt: drawing.pickColorAt,
    paintShape: drawing.paintShape,
    selectRect: selection.selectRect,
    selectWand: selection.selectWand,
    selectAll: selection.selectAll,
    clearSelection: selection.clearSelection,
    isPointSelected: selection.isPointSelected,
    liftSelection: selection.liftSelection,
    moveFloatingSelection: selection.moveFloatingSelection,
    commitFloatingSelection: selection.commitFloatingSelection,
    deleteSelection: selection.deleteSelection,
    copySelection: selection.copySelection,
    cutSelection: selection.cutSelection,
    pasteSelection: selection.pasteSelection,
    shiftActiveLayer: frameActions.shiftActiveLayer,
    shiftActiveFrame: frameActions.shiftActiveFrame,
    mirrorActiveLayer: frameActions.mirrorActiveLayer,
    mirrorActiveFrame: frameActions.mirrorActiveFrame,
    rotateActiveLayer: frameActions.rotateActiveLayer,
    clearActiveLayerFrame: frameActions.clearActiveLayerFrame,
    clearActiveFrame: frameActions.clearActiveFrame,
    copyActiveCel: frameActions.copyActiveCel,
    pasteActiveCel: frameActions.pasteActiveCel,
    duplicateCelToNext: frameActions.duplicateCelToNext,
    copyActiveFrame: frameActions.copyActiveFrame,
    pasteActiveFrame: frameActions.pasteActiveFrame,
    fixBodyGrayscale: frameActions.fixBodyGrayscale,
    importActiveLayerStrip: frameActions.importActiveLayerStrip,
    applySpriteRecipe: frameActions.applySpriteRecipe,
    exportRecipe: frameActions.exportRecipe,
    setCollider,
    undo,
    redo,
    saveFrameAndNext: frameActions.saveFrameAndNext,
    replaceDocument
  }
}
