import type { ColliderBox, Colors, Layer } from '../types.js'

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
  collider?: ColliderBox
  palette?: Record<string, string>
  ops: SpriteRecipeOp[]
}
