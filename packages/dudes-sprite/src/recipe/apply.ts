import { parseCollider } from '../collider.js'
import { parseHexColor } from '../color.js'
import {
  assertFrame,
  assertLayer,
  cloneDocument,
  createDocument,
  isInside,
  writePixel
} from '../document.js'
import {
  desaturateLayer,
  drawEllipse,
  drawLine,
  drawRect,
  fillArea
} from '../draw.js'
import {
  clearFrame,
  copyFrame,
  copyLayerFrame,
  mirrorFrame,
  mirrorLayerFrame,
  shiftFrame,
  shiftLayerFrame
} from '../frames.js'
import type { SpriteDocument } from '../types.js'
import { resolveColorToken } from './parse.js'
import type { SpriteRecipe } from './types.js'

export function applyRecipe(doc: SpriteDocument, recipe: SpriteRecipe): void {
  if (recipe.name) {
    doc.name = recipe.name
  }
  if (recipe.collider) {
    doc.collider = parseCollider(recipe.collider)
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

      case 'line':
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

      case 'rect':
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

      case 'ellipse':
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

      case 'fill':
        fillArea(
          doc,
          op.layer,
          op.frame,
          op.x,
          op.y,
          resolveColorToken(op.color, undefined, recipe.palette)
        )
        break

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

      case 'copy_frame':
        if (op.layer) copyLayerFrame(doc, op.layer, op.from, op.to)
        else copyFrame(doc, op.from, op.to)
        break

      case 'shift_frame':
        if (op.layer) shiftLayerFrame(doc, op.layer, op.frame, op.dx, op.dy)
        else shiftFrame(doc, op.frame, op.dx, op.dy)
        break

      case 'mirror_frame':
        if (op.layer) mirrorLayerFrame(doc, op.layer, op.frame, op.axis)
        else mirrorFrame(doc, op.frame, op.axis)
        break

      case 'clear_frame':
        clearFrame(doc, op.frame, op.layer)
        break

      case 'desaturate_layer':
        desaturateLayer(doc, op.layer)
        break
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
