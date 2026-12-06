import { colliderEquals, defaultCollider } from '../collider.js'
import { formatHexColor } from '../color.js'
import { FRAME_COUNT, FRAME_SIZE, LAYERS } from '../constants.js'
import { readPixel } from '../document.js'
import { isCelEmpty } from '../frames.js'
import type { SpriteDocument } from '../types.js'
import type { SpriteRecipe, SpriteRecipeOp } from './types.js'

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
      idx < PALETTE_SYMBOLS.length
        ? PALETTE_SYMBOLS[idx]
        : String.fromCharCode(0x2500 + idx)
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
          row += (rgba & 0xff) === 0 ? '.' : getSymbol(formatHexColor(rgba))
        }
        rows.push(row)
      }

      ops.push({ op: 'grid', layer, frame, x: minX, y: minY, rows })
    }
  }

  const hasCustomCollider = !colliderEquals(doc.collider, defaultCollider())

  return {
    version: 1,
    name: doc.name,
    colors: { ...doc.colors },
    ...(hasCustomCollider ? { collider: { ...doc.collider } } : {}),
    ...(Object.keys(palette).length > 0 ? { palette } : {}),
    ops
  }
}
