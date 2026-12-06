import { computed, shallowRef } from 'vue'

import { FRAME_SIZE, isInside } from '@twirapp/dudes-sprite'

import {
  magicWandMask,
  selectionBoundsFromMask
} from '../../lib/pixelPerfect.js'
import type {
  EditorCoreContext,
  FloatingSelection,
  PixelClipboard,
  SelectionBounds
} from './types.js'

export function useSelection(ctx: EditorCoreContext) {
  const selectionMask = shallowRef<Uint8Array | null>(null)
  const selectionBounds = computed<SelectionBounds | null>(() =>
    selectionBoundsFromMask(selectionMask.value)
  )
  const floatingSelection = shallowRef<FloatingSelection | null>(null)
  const pixelClipboard = shallowRef<PixelClipboard | null>(null)
  const hasPixelClipboard = computed(() => pixelClipboard.value !== null)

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

  function commitFloatingSelection(): void {
    const current = floatingSelection.value
    if (!current) return

    const data = ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]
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
    ctx.touch()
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
    ctx.touch()
  }

  function selectWand(x: number, y: number, additive = false): void {
    if (floatingSelection.value) commitFloatingSelection()
    const data = ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]
    const wand = magicWandMask(data, x, y, ctx.fillContiguous.value)

    if (additive && selectionMask.value) {
      const merged = selectionMask.value.slice()
      for (let i = 0; i < merged.length; i++) {
        if (wand[i]) merged[i] = 1
      }
      selectionMask.value = merged
    } else {
      selectionMask.value = wand
    }
    ctx.touch()
  }

  function selectAll(): void {
    if (floatingSelection.value) commitFloatingSelection()
    const mask = new Uint8Array(FRAME_SIZE * FRAME_SIZE)
    mask.fill(1)
    selectionMask.value = mask
    ctx.touch()
  }

  function clearSelection(): void {
    if (floatingSelection.value) commitFloatingSelection()
    if (!selectionMask.value) return
    selectionMask.value = null
    ctx.touch()
  }

  function liftSelection(): boolean {
    if (floatingSelection.value) return true
    if (ctx.isActiveLayerLocked()) return false
    const mask = selectionMask.value
    if (!mask) return false

    ctx.history.push(ctx.doc.value)
    const data = ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]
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
    ctx.touch()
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
    ctx.touch()
  }

  function deleteSelection(): boolean {
    if (ctx.isActiveLayerLocked()) return false
    if (floatingSelection.value) {
      floatingSelection.value = null
      ctx.touch()
      return true
    }

    const mask = selectionMask.value
    if (!mask) return false

    ctx.history.push(ctx.doc.value)
    const data = ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]
    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        if (!mask[y * FRAME_SIZE + x]) continue
        const idx = (y * FRAME_SIZE + x) * 4
        data.fill(0, idx, idx + 4)
      }
    }
    ctx.touch()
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
          shiftedPixels.set(
            floating.pixels.subarray(srcIdx, srcIdx + 4),
            dstIdx
          )
        }
      }
      pixelClipboard.value = { pixels: shiftedPixels, mask: shiftedMask }
      return true
    }

    const mask = selectionMask.value
    if (!mask) return false

    const data = ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value]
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
    if (ctx.isActiveLayerLocked()) return false
    const clip = pixelClipboard.value
    if (!clip) return false
    if (floatingSelection.value) commitFloatingSelection()

    ctx.history.push(ctx.doc.value)
    floatingSelection.value = {
      pixels: clip.pixels.slice(),
      mask: clip.mask.slice(),
      offsetX: 0,
      offsetY: 0
    }
    selectionMask.value = clip.mask.slice()
    ctx.touch()
    return true
  }

  function resetSelection(): void {
    selectionMask.value = null
    floatingSelection.value = null
  }

  return {
    selectionMask,
    selectionBounds,
    floatingSelection,
    hasPixelClipboard,
    isPointSelected,
    canWritePixel,
    selectRect,
    selectWand,
    selectAll,
    clearSelection,
    liftSelection,
    moveFloatingSelection,
    commitFloatingSelection,
    deleteSelection,
    copySelection,
    cutSelection,
    pasteSelection,
    resetSelection
  }
}

export type SelectionController = ReturnType<typeof useSelection>
