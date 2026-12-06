import { parseHexColor, TRANSPARENT } from '../color.js'
import { FRAME_SIZE, LAYERS } from '../constants.js'
import { assertFrame } from '../document.js'
import type { ColliderBox, Colors, Layer, Rgba } from '../types.js'
import {
  MAX_RECIPE_OPS,
  type SpriteRecipe,
  type SpriteRecipeOp
} from './types.js'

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
  if (
    typeof value !== 'string' ||
    !(LAYERS as readonly string[]).includes(value)
  ) {
    throw new RangeError(`${field} must be one of: ${LAYERS.join(', ')}`)
  }
  return value as Layer
}

function assertFrameValue(value: unknown, field: string): number {
  const frame = assertInt(value, field)
  assertFrame(frame)
  return frame
}

export function resolveColorToken(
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

function assertColorField(
  raw: Record<string, unknown>,
  prefix: string,
  rootPalette?: Record<string, string>
): string {
  if (typeof raw.color !== 'string') {
    throw new TypeError(`${prefix}.color must be a string`)
  }
  resolveColorToken(raw.color, undefined, rootPalette)
  return raw.color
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
    case 'pixel':
      return {
        op,
        layer: assertLayerValue(raw.layer, `${prefix}.layer`),
        frame: assertFrameValue(raw.frame, `${prefix}.frame`),
        x: assertInt(raw.x, `${prefix}.x`),
        y: assertInt(raw.y, `${prefix}.y`),
        color: assertColorField(raw, prefix, rootPalette)
      }

    case 'line':
      return {
        op,
        layer: assertLayerValue(raw.layer, `${prefix}.layer`),
        frame: assertFrameValue(raw.frame, `${prefix}.frame`),
        x0: assertInt(raw.x0, `${prefix}.x0`),
        y0: assertInt(raw.y0, `${prefix}.y0`),
        x1: assertInt(raw.x1, `${prefix}.x1`),
        y1: assertInt(raw.y1, `${prefix}.y1`),
        color: assertColorField(raw, prefix, rootPalette)
      }

    case 'rect':
    case 'ellipse': {
      const width = assertInt(raw.width, `${prefix}.width`)
      const height = assertInt(raw.height, `${prefix}.height`)
      if (width <= 0 || height <= 0) {
        throw new RangeError(`${prefix} width and height must be positive`)
      }
      return {
        op,
        layer: assertLayerValue(raw.layer, `${prefix}.layer`),
        frame: assertFrameValue(raw.frame, `${prefix}.frame`),
        x: assertInt(raw.x, `${prefix}.x`),
        y: assertInt(raw.y, `${prefix}.y`),
        width,
        height,
        color: assertColorField(raw, prefix, rootPalette),
        filled: raw.filled === undefined ? true : Boolean(raw.filled)
      }
    }

    case 'fill':
      return {
        op,
        layer: assertLayerValue(raw.layer, `${prefix}.layer`),
        frame: assertFrameValue(raw.frame, `${prefix}.frame`),
        x: assertInt(raw.x, `${prefix}.x`),
        y: assertInt(raw.y, `${prefix}.y`),
        color: assertColorField(raw, prefix, rootPalette)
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
          if (
            (ch === '.' || ch === ' ') &&
            !palette?.[ch] &&
            !rootPalette?.[ch]
          ) {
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

    case 'copy_frame':
      return {
        op,
        from: assertFrameValue(raw.from, `${prefix}.from`),
        to: assertFrameValue(raw.to, `${prefix}.to`),
        layer:
          raw.layer === undefined
            ? undefined
            : assertLayerValue(raw.layer, `${prefix}.layer`)
      }

    case 'shift_frame':
      return {
        op,
        frame: assertFrameValue(raw.frame, `${prefix}.frame`),
        dx: assertInt(raw.dx, `${prefix}.dx`),
        dy: assertInt(raw.dy, `${prefix}.dy`),
        layer:
          raw.layer === undefined
            ? undefined
            : assertLayerValue(raw.layer, `${prefix}.layer`)
      }

    case 'mirror_frame': {
      if (raw.axis !== 'horizontal' && raw.axis !== 'vertical') {
        throw new RangeError(`${prefix}.axis must be "horizontal" or "vertical"`)
      }
      return {
        op,
        frame: assertFrameValue(raw.frame, `${prefix}.frame`),
        axis: raw.axis,
        layer:
          raw.layer === undefined
            ? undefined
            : assertLayerValue(raw.layer, `${prefix}.layer`)
      }
    }

    case 'clear_frame':
      return {
        op,
        frame: assertFrameValue(raw.frame, `${prefix}.frame`),
        layer:
          raw.layer === undefined
            ? undefined
            : assertLayerValue(raw.layer, `${prefix}.layer`)
      }

    case 'desaturate_layer':
      return {
        op,
        layer: assertLayerValue(raw.layer, `${prefix}.layer`)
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

  let collider: ColliderBox | undefined
  if (raw.collider !== undefined) {
    if (!isRecord(raw.collider)) {
      throw new TypeError('recipe.collider must be an object')
    }
    const x = assertInt(raw.collider.x, 'recipe.collider.x')
    const y = assertInt(raw.collider.y, 'recipe.collider.y')
    const width = assertInt(raw.collider.width, 'recipe.collider.width')
    const height = assertInt(raw.collider.height, 'recipe.collider.height')
    if (
      x < 0 ||
      y < 0 ||
      width < 1 ||
      height < 1 ||
      x + width > FRAME_SIZE ||
      y + height > FRAME_SIZE
    ) {
      throw new RangeError(
        `recipe.collider must fit inside ${FRAME_SIZE}×${FRAME_SIZE} with positive width and height`
      )
    }
    collider = { x, y, width, height }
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
    ...(collider ? { collider } : {}),
    ...(palette ? { palette } : {}),
    ops
  }
}
