import { formatHexColor, parseHexColor, TRANSPARENT } from './color.js'
import {
  COLLIDER,
  FRAME_COUNT,
  FRAME_SIZE,
  FRAME_TAGS,
  LAYERS
} from './constants.js'
import {
  assertFrame,
  assertLayer,
  cloneDocument,
  createDocument,
  isInside,
  readPixel,
  writePixel
} from './document.js'
import {
  desaturateLayer,
  drawEllipse,
  drawLine,
  drawRect,
  fillArea
} from './draw.js'
import {
  clearFrame,
  copyFrame,
  copyLayerFrame,
  isCelEmpty,
  mirrorFrame,
  mirrorLayerFrame,
  shiftFrame,
  shiftLayerFrame
} from './frames.js'
import type { Colors, Layer, Rgba, SpriteDocument } from './types.js'

export const MAX_RECIPE_OPS = 2000

export type SpriteRecipeOp =
  | {
      op: 'pixel'
      layer: Layer
      frame: number
      x: number
      y: number
      color: string
    }
  | {
      op: 'line'
      layer: Layer
      frame: number
      x0: number
      y0: number
      x1: number
      y1: number
      color: string
    }
  | {
      op: 'rect'
      layer: Layer
      frame: number
      x: number
      y: number
      width: number
      height: number
      color: string
      filled?: boolean
    }
  | {
      op: 'ellipse'
      layer: Layer
      frame: number
      x: number
      y: number
      width: number
      height: number
      color: string
      filled?: boolean
    }
  | {
      op: 'fill'
      layer: Layer
      frame: number
      x: number
      y: number
      color: string
    }
  | {
      op: 'grid'
      layer: Layer
      frame: number
      x?: number
      y?: number
      palette?: Record<string, string>
      rows: string[]
    }
  | {
      op: 'copy_frame'
      from: number
      to: number
      layer?: Layer
    }
  | {
      op: 'shift_frame'
      frame: number
      dx: number
      dy: number
      layer?: Layer
    }
  | {
      op: 'mirror_frame'
      frame: number
      axis: 'horizontal' | 'vertical'
      layer?: Layer
    }
  | {
      op: 'clear_frame'
      frame: number
      layer?: Layer
    }
  | {
      op: 'desaturate_layer'
      layer: Layer
    }

export interface SpriteRecipe {
  version: 1
  name?: string
  colors?: Partial<Colors>
  palette?: Record<string, string>
  ops: SpriteRecipeOp[]
}

export const SPRITE_RECIPE_GUIDE = [
  'Format: Twir Dudes sprite — 32×32 px canvas (x: 0..31, y: 0..31, origin top-left), 9 frames, 5 layers.',
  `Collider box: x=${COLLIDER.x}..${COLLIDER.x + COLLIDER.width - 1}, y=${COLLIDER.y}..${COLLIDER.y + COLLIDER.height - 1} (feet sit around y=${COLLIDER.y + COLLIDER.height - 1}).`,
  `Layers bottom-to-top: ${LAYERS.join(', ')}.`,
  `Frames: ${FRAME_TAGS.map((t) => `${t.name} ${t.from === t.to ? t.from : `${t.from}–${t.to}`}`).join(', ')}.`,
  'Rules:',
  '- Layer "body" MUST use grayscale colors only (R=G=B, e.g. #000000, #969696, #D6D6D6, #FFFFFF) so the overlay can tint it per viewer.',
  '- Other layers (eyes, mouth, hat, cosmetics) may use any #RRGGBB colors.',
  '- Use opaque pixels (#RRGGBB) or "transparent" to erase; avoid partial alpha.',
  '- Draw frame 0 first, then use copy_frame + shift_frame/grid edits for frames 1..8.',
  '',
  'Return ONLY valid JSON matching SpriteRecipe v1:',
  '{',
  '  "version": 1,',
  '  "name": "My Dude",',
  '  "palette": { "K": "#000000", "G": "#969696", "W": "#FFFFFF", "R": "#E11D48" },',
  '  "ops": [',
  '    { "op": "rect", "layer": "body", "frame": 0, "x": 10, "y": 10, "width": 12, "height": 14, "color": "G", "filled": true },',
  '    { "op": "grid", "layer": "hat", "frame": 0, "x": 10, "y": 4, "rows": ["..RRRR..", ".RRRRRR.", "RRRRRRRR"] },',
  '    { "op": "copy_frame", "from": 0, "to": 1 },',
  '    { "op": "shift_frame", "frame": 1, "dx": 0, "dy": 1 }',
  '  ]',
  '}',
  '',
  'Supported ops: pixel, line, rect, ellipse, fill, grid ("." or space skips pixel), copy_frame, shift_frame, mirror_frame, clear_frame, desaturate_layer.'
].join('\n')

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim()
  const match = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i.exec(trimmed)
  return match ? match[1].trim() : trimmed
}

function assertInt(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new TypeError(`${field} must be an integer`)
  }
  return value
}

function assertOptInt(
  value: unknown,
  field: string,
  fallback: number
): number {
  if (value === undefined) return fallback
  return assertInt(value, field)
}

function assertLayerValue(value: unknown, field: string): Layer {
  if (typeof value !== 'string' || !(LAYERS as readonly string[]).includes(value)) {
    throw new RangeError(`${field} must be one of: ${LAYERS.join(', ')}`)
  }
  return value as Layer
}

function assertFrameValue(value: unknown, field: string): number {
  const frame = assertInt(value, field)
  assertFrame(frame)
  return frame
}

function resolveColorToken(
  token: string,
  opPalette?: Record<string, string>,
  rootPalette?: Record<string, string>
): Rgba {
  const resolved = opPalette?.[token] ?? rootPalette?.[token] ?? token
  const normalized = resolved.trim().toLowerCase()
  if (normalized === 'transparent' || normalized === 'none') {
    return TRANSPARENT
  }
  return parseHexColor(resolved)
}

function parsePaletteMap(
  value: unknown,
  field: string
): Record<string, string> | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) {
    throw new TypeError(`${field} must be an object mapping keys to colors`)
  }
  const result: Record<string, string> = {}
  for (const [key, rawColor] of Object.entries(value)) {
    if (typeof rawColor !== 'string') {
      throw new TypeError(`${field}.${key} must be a color string`)
    }
    const lower = rawColor.trim().toLowerCase()
    if (lower !== 'transparent' && lower !== 'none') {
      parseHexColor(rawColor)
    }
    result[key] = rawColor
  }
  return result
}

function validateOp(
  raw: unknown,
  index: number,
  rootPalette?: Record<string, string>
): SpriteRecipeOp {
  const prefix = `ops[${index}]`
  if (!isRecord(raw)) {
    throw new TypeError(`${prefix} must be an object`)
  }
  const op = raw.op
  if (typeof op !== 'string') {
    throw new TypeError(`${prefix}.op must be a string`)
  }

  switch (op) {
    case 'pixel': {
      const layer = assertLayerValue(raw.layer, `${prefix}.layer`)
      const frame = assertFrameValue(raw.frame, `${prefix}.frame`)
      const x = assertInt(raw.x, `${prefix}.x`)
      const y = assertInt(raw.y, `${prefix}.y`)
      if (typeof raw.color !== 'string') {
        throw new TypeError(`${prefix}.color must be a string`)
      }
      resolveColorToken(raw.color, undefined, rootPalette)
      return { op, layer, frame, x, y, color: raw.color }
    }

    case 'line': {
      const layer = assertLayerValue(raw.layer, `${prefix}.layer`)
      const frame = assertFrameValue(raw.frame, `${prefix}.frame`)
      const x0 = assertInt(raw.x0, `${prefix}.x0`)
      const y0 = assertInt(raw.y0, `${prefix}.y0`)
      const x1 = assertInt(raw.x1, `${prefix}.x1`)
      const y1 = assertInt(raw.y1, `${prefix}.y1`)
      if (typeof raw.color !== 'string') {
        throw new TypeError(`${prefix}.color must be a string`)
      }
      resolveColorToken(raw.color, undefined, rootPalette)
      return { op, layer, frame, x0, y0, x1, y1, color: raw.color }
    }

    case 'rect':
    case 'ellipse': {
      const layer = assertLayerValue(raw.layer, `${prefix}.layer`)
      const frame = assertFrameValue(raw.frame, `${prefix}.frame`)
      const x = assertInt(raw.x, `${prefix}.x`)
      const y = assertInt(raw.y, `${prefix}.y`)
      const width = assertInt(raw.width, `${prefix}.width`)
      const height = assertInt(raw.height, `${prefix}.height`)
      if (width <= 0 || height <= 0) {
        throw new RangeError(`${prefix} width and height must be positive`)
      }
      if (typeof raw.color !== 'string') {
        throw new TypeError(`${prefix}.color must be a string`)
      }
      resolveColorToken(raw.color, undefined, rootPalette)
      const filled = raw.filled === undefined ? true : Boolean(raw.filled)
      return { op, layer, frame, x, y, width, height, color: raw.color, filled }
    }

    case 'fill': {
      const layer = assertLayerValue(raw.layer, `${prefix}.layer`)
      const frame = assertFrameValue(raw.frame, `${prefix}.frame`)
      const x = assertInt(raw.x, `${prefix}.x`)
      const y = assertInt(raw.y, `${prefix}.y`)
      if (typeof raw.color !== 'string') {
        throw new TypeError(`${prefix}.color must be a string`)
      }
      resolveColorToken(raw.color, undefined, rootPalette)
      return { op, layer, frame, x, y, color: raw.color }
    }

    case 'grid': {
      const layer = assertLayerValue(raw.layer, `${prefix}.layer`)
      const frame = assertFrameValue(raw.frame, `${prefix}.frame`)
      const x = assertOptInt(raw.x, `${prefix}.x`, 0)
      const y = assertOptInt(raw.y, `${prefix}.y`, 0)
      const palette = parsePaletteMap(raw.palette, `${prefix}.palette`)
      if (!Array.isArray(raw.rows) || raw.rows.length === 0) {
        throw new TypeError(`${prefix}.rows must be a non-empty string array`)
      }
      if (raw.rows.length > FRAME_SIZE) {
        throw new RangeError(`${prefix}.rows cannot exceed ${FRAME_SIZE} rows`)
      }
      const rows: string[] = []
      for (let r = 0; r < raw.rows.length; r++) {
        const row: unknown = raw.rows[r]
        if (typeof row !== 'string') {
          throw new TypeError(`${prefix}.rows[${r}] must be a string`)
        }
        if (row.length > FRAME_SIZE) {
          throw new RangeError(
            `${prefix}.rows[${r}] length cannot exceed ${FRAME_SIZE}`
          )
        }
        for (let c = 0; c < row.length; c++) {
          const ch = row[c]
          if ((ch === '.' || ch === ' ') && !palette?.[ch] && !rootPalette?.[ch]) {
            continue
          }
          if (!palette?.[ch] && !rootPalette?.[ch]) {
            throw new RangeError(
              `${prefix}.rows[${r}][${c}]: unknown palette symbol "${ch}"`
            )
          }
        }
        rows.push(row)
      }
      return { op, layer, frame, x, y, palette, rows }
    }

    case 'copy_frame': {
      const from = assertFrameValue(raw.from, `${prefix}.from`)
      const to = assertFrameValue(raw.to, `${prefix}.to`)
      const layer =
        raw.layer === undefined
          ? undefined
          : assertLayerValue(raw.layer, `${prefix}.layer`)
      return { op, from, to, layer }
    }

    case 'shift_frame': {
      const frame = assertFrameValue(raw.frame, `${prefix}.frame`)
      const dx = assertInt(raw.dx, `${prefix}.dx`)
      const dy = assertInt(raw.dy, `${prefix}.dy`)
      const layer =
        raw.layer === undefined
          ? undefined
          : assertLayerValue(raw.layer, `${prefix}.layer`)
      return { op, frame, dx, dy, layer }
    }

    case 'mirror_frame': {
      const frame = assertFrameValue(raw.frame, `${prefix}.frame`)
      if (raw.axis !== 'horizontal' && raw.axis !== 'vertical') {
        throw new RangeError(`${prefix}.axis must be "horizontal" or "vertical"`)
      }
      const layer =
        raw.layer === undefined
          ? undefined
          : assertLayerValue(raw.layer, `${prefix}.layer`)
      return { op, frame, axis: raw.axis, layer }
    }

    case 'clear_frame': {
      const frame = assertFrameValue(raw.frame, `${prefix}.frame`)
      const layer =
        raw.layer === undefined
          ? undefined
          : assertLayerValue(raw.layer, `${prefix}.layer`)
      return { op, frame, layer }
    }

    case 'desaturate_layer': {
      const layer = assertLayerValue(raw.layer, `${prefix}.layer`)
      return { op, layer }
    }

    default:
      throw new RangeError(`${prefix}.op "${op}" is not supported`)
  }
}

export function parseRecipe(input: string | unknown): SpriteRecipe {
  const raw =
    typeof input === 'string'
      ? (JSON.parse(stripCodeFences(input)) as unknown)
      : input

  if (!isRecord(raw)) {
    throw new TypeError('recipe must be a JSON object')
  }
  if (raw.version !== 1) {
    throw new RangeError(`unsupported recipe version: ${String(raw.version)}`)
  }

  let name: string | undefined
  if (raw.name !== undefined) {
    if (typeof raw.name !== 'string') {
      throw new TypeError('recipe.name must be a string')
    }
    const trimmed = raw.name.trim()
    if (trimmed) name = trimmed
  }

  let colors: Partial<Colors> | undefined
  if (raw.colors !== undefined) {
    if (!isRecord(raw.colors)) {
      throw new TypeError('recipe.colors must be an object')
    }
    colors = {}
    for (const [key, value] of Object.entries(raw.colors)) {
      const layer = assertLayerValue(key, `recipe.colors.${key}`)
      if (typeof value !== 'string') {
        throw new TypeError(`recipe.colors.${key} must be a hex color string`)
      }
      parseHexColor(value)
      colors[layer] = value
    }
  }

  const palette = parsePaletteMap(raw.palette, 'recipe.palette')

  if (!Array.isArray(raw.ops)) {
    throw new TypeError('recipe.ops must be an array')
  }
  if (raw.ops.length > MAX_RECIPE_OPS) {
    throw new RangeError(`recipe.ops cannot exceed ${MAX_RECIPE_OPS} operations`)
  }

  const ops = raw.ops.map((entry, index) => validateOp(entry, index, palette))

  return {
    version: 1,
    ...(name ? { name } : {}),
    ...(colors ? { colors } : {}),
    ...(palette ? { palette } : {}),
    ops
  }
}

export function applyRecipe(doc: SpriteDocument, recipe: SpriteRecipe): void {
  if (recipe.name) {
    doc.name = recipe.name
  }
  if (recipe.colors) {
    for (const [layer, color] of Object.entries(recipe.colors)) {
      if (!color) continue
      assertLayer(layer)
      parseHexColor(color)
      doc.colors[layer] = color
    }
  }

  for (const op of recipe.ops) {
    switch (op.op) {
      case 'pixel': {
        assertLayer(op.layer)
        assertFrame(op.frame)
        if (isInside(op.x, op.y)) {
          writePixel(
            doc.layers[op.layer][op.frame],
            op.x,
            op.y,
            resolveColorToken(op.color, undefined, recipe.palette)
          )
        }
        break
      }

      case 'line': {
        drawLine(
          doc,
          op.layer,
          op.frame,
          op.x0,
          op.y0,
          op.x1,
          op.y1,
          resolveColorToken(op.color, undefined, recipe.palette)
        )
        break
      }

      case 'rect': {
        drawRect(
          doc,
          op.layer,
          op.frame,
          op.x,
          op.y,
          op.width,
          op.height,
          resolveColorToken(op.color, undefined, recipe.palette),
          op.filled ?? true
        )
        break
      }

      case 'ellipse': {
        drawEllipse(
          doc,
          op.layer,
          op.frame,
          op.x,
          op.y,
          op.width,
          op.height,
          resolveColorToken(op.color, undefined, recipe.palette),
          op.filled ?? true
        )
        break
      }

      case 'fill': {
        fillArea(
          doc,
          op.layer,
          op.frame,
          op.x,
          op.y,
          resolveColorToken(op.color, undefined, recipe.palette)
        )
        break
      }

      case 'grid': {
        assertLayer(op.layer)
        assertFrame(op.frame)
        const baseX = op.x ?? 0
        const baseY = op.y ?? 0
        const data = doc.layers[op.layer][op.frame]
        for (let r = 0; r < op.rows.length; r++) {
          const row = op.rows[r]
          for (let c = 0; c < row.length; c++) {
            const ch = row[c]
            const hasMapping = Boolean(op.palette?.[ch] ?? recipe.palette?.[ch])
            if (!hasMapping && (ch === '.' || ch === ' ')) continue
            const px = baseX + c
            const py = baseY + r
            if (!isInside(px, py)) continue
            writePixel(
              data,
              px,
              py,
              resolveColorToken(ch, op.palette, recipe.palette)
            )
          }
        }
        break
      }

      case 'copy_frame': {
        if (op.layer) {
          copyLayerFrame(doc, op.layer, op.from, op.to)
        } else {
          copyFrame(doc, op.from, op.to)
        }
        break
      }

      case 'shift_frame': {
        if (op.layer) {
          shiftLayerFrame(doc, op.layer, op.frame, op.dx, op.dy)
        } else {
          shiftFrame(doc, op.frame, op.dx, op.dy)
        }
        break
      }

      case 'mirror_frame': {
        if (op.layer) {
          mirrorLayerFrame(doc, op.layer, op.frame, op.axis)
        } else {
          mirrorFrame(doc, op.frame, op.axis)
        }
        break
      }

      case 'clear_frame': {
        clearFrame(doc, op.frame, op.layer)
        break
      }

      case 'desaturate_layer': {
        desaturateLayer(doc, op.layer)
        break
      }
    }
  }
}

export function documentFromRecipe(
  recipe: SpriteRecipe,
  base?: SpriteDocument
): SpriteDocument {
  const doc = base
    ? cloneDocument(base)
    : createDocument(recipe.name ?? 'AI Sprite')
  applyRecipe(doc, recipe)
  return doc
}

const PALETTE_SYMBOLS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*+=-?!:;^~'

function buffersEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

/**
 * Serializes a SpriteDocument into a compact SpriteRecipe (bounding-box grids + copy_frame deduplication).
 */
export function documentToRecipe(doc: SpriteDocument): SpriteRecipe {
  const colorToSymbol = new Map<string, string>()
  const palette: Record<string, string> = {}
  const ops: SpriteRecipeOp[] = []

  const getSymbol = (hex: string): string => {
    const existing = colorToSymbol.get(hex)
    if (existing) return existing
    const idx = colorToSymbol.size
    const symbol =
      idx < PALETTE_SYMBOLS.length ? PALETTE_SYMBOLS[idx] : String.fromCharCode(0x2500 + idx)
    colorToSymbol.set(hex, symbol)
    palette[symbol] = hex
    return symbol
  }

  for (const layer of LAYERS) {
    for (let frame = 0; frame < FRAME_COUNT; frame++) {
      if (isCelEmpty(doc, layer, frame)) continue
      const current = doc.layers[layer][frame]

      let duplicateOf = -1
      for (let prev = 0; prev < frame; prev++) {
        if (buffersEqual(doc.layers[layer][prev], current)) {
          duplicateOf = prev
          break
        }
      }
      if (duplicateOf !== -1) {
        ops.push({ op: 'copy_frame', layer, from: duplicateOf, to: frame })
        continue
      }

      let minX = FRAME_SIZE
      let minY = FRAME_SIZE
      let maxX = -1
      let maxY = -1
      for (let y = 0; y < FRAME_SIZE; y++) {
        for (let x = 0; x < FRAME_SIZE; x++) {
          const rgba = readPixel(current, x, y)
          if ((rgba & 0xff) === 0) continue
          if (x < minX) minX = x
          if (y < minY) minY = y
          if (x > maxX) maxX = x
          if (y > maxY) maxY = y
        }
      }

      const rows: string[] = []
      for (let y = minY; y <= maxY; y++) {
        let row = ''
        for (let x = minX; x <= maxX; x++) {
          const rgba = readPixel(current, x, y)
          if ((rgba & 0xff) === 0) {
            row += '.'
          } else {
            row += getSymbol(formatHexColor(rgba))
          }
        }
        rows.push(row)
      }

      ops.push({
        op: 'grid',
        layer,
        frame,
        x: minX,
        y: minY,
        rows
      })
    }
  }

  return {
    version: 1,
    name: doc.name,
    colors: { ...doc.colors },
    ...(Object.keys(palette).length > 0 ? { palette } : {}),
    ops
  }
}
