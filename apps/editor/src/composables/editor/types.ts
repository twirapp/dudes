import type { ComputedRef, Ref, ShallowRef } from 'vue'

import type {
  ColliderBox,
  Layer,
  Rgba,
  SpriteDocument,
  SpriteRecipe,
  ValidationIssue
} from '@twirapp/dudes-sprite'

import type { PreviewMode } from '../../lib/previewMotion.js'
import type { History } from '../useHistory.js'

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

export interface EditorCoreContext {
  doc: ShallowRef<SpriteDocument>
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
  history: History
  touch: () => void
  isActiveLayerLocked: () => boolean
  resolveColor: (button?: 'primary' | 'secondary') => Rgba
  setColor: (hex: string) => void
  setSecondaryColor: (hex: string) => void
}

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
  selectRect: (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    additive?: boolean
  ) => void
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
  setCollider: (next: ColliderBox, recordHistory?: boolean) => void
  undo: () => void
  redo: () => void
  saveFrameAndNext: () => boolean
  replaceDocument: (next: SpriteDocument) => void
}
