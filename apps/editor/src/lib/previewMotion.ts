import { frameAt, frameAtTag } from '@twirapp/dudes-sprite'
import type { FrameTag } from '@twirapp/dudes-sprite'

export type PreviewMode =
  | 'all'
  | 'walk-left'
  | 'walk-right'
  | 'jump-loop'
  | FrameTag

export interface PreviewVisualState {
  frame: number
  flipX: boolean
  /** Vertical offset in sprite pixels (negative = up in the air). */
  offsetY: number
  /** Ground scroll offset in sprite pixels for walk modes. */
  groundOffsetX: number
}

const JUMP_APEX_PX = 9

/**
 * Computes frame index, flip, vertical bounce, and ground scroll for preview playback.
 */
export function resolvePreviewState(
  mode: PreviewMode,
  elapsedMs: number,
  fps: number
): PreviewVisualState {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 8

  if (mode === 'all') {
    return {
      frame: frameAt(elapsedMs),
      flipX: false,
      offsetY: 0,
      groundOffsetX: 0
    }
  }

  if (mode === 'walk-right' || mode === 'walk-left') {
    const flipX = mode === 'walk-left'
    const speedPxPerSec = safeFps * 2.5
    const rawShift = ((elapsedMs / 1000) * speedPxPerSec) % 32
    return {
      frame: frameAtTag('run', elapsedMs, safeFps),
      flipX,
      offsetY: 0,
      groundOffsetX: flipX ? rawShift : -rawShift
    }
  }

  if (mode === 'jump-loop') {
    // Full cycle scales gently with FPS (at default 8 fps -> ~1600ms per jump cycle)
    const cycleMs = Math.max(700, (1600 * 8) / safeFps)
    const t = (((elapsedMs % cycleMs) + cycleMs) % cycleMs) / cycleMs

    // 0.00..0.15: idle anticipation on ground
    if (t < 0.15) {
      return { frame: 0, flipX: false, offsetY: 0, groundOffsetX: 0 }
    }

    // 0.15..0.80: airborne parabolic arc (first half = jump frame 3, second half = fall frame 4)
    if (t < 0.8) {
      const airT = (t - 0.15) / (0.8 - 0.15)
      const height = 4 * airT * (1 - airT) * JUMP_APEX_PX
      return {
        frame: airT < 0.5 ? 3 : 4,
        flipX: false,
        offsetY: -Math.round(height),
        groundOffsetX: 0
      }
    }

    // 0.80..1.00: landing crouch (land frame 5)
    return { frame: 5, flipX: false, offsetY: 0, groundOffsetX: 0 }
  }

  return {
    frame: frameAtTag(mode, elapsedMs, safeFps),
    flipX: false,
    offsetY: 0,
    groundOffsetX: 0
  }
}
