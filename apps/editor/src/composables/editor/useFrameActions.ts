import { computed, shallowRef } from 'vue'

import {
  applyRecipe,
  clearFrame,
  copyFrame,
  copyLayerFrame,
  createDocument,
  desaturateLayer,
  documentFromRecipe,
  documentToRecipe,
  FRAME_COUNT,
  LAYERS,
  mirrorFrame,
  mirrorLayerFrame,
  rotateLayerFrame,
  shiftFrame,
  shiftLayerFrame,
  stripToLayer
} from '@twirapp/dudes-sprite'
import type { Layer, SpriteRecipe } from '@twirapp/dudes-sprite'

import type { EditorCoreContext } from './types.js'
import type { SelectionController } from './useSelection.js'

export function useFrameActions(
  ctx: EditorCoreContext,
  selection: SelectionController
) {
  const clipboardFrame = shallowRef<Record<Layer, Uint8Array> | null>(null)
  const clipboardCel = shallowRef<Uint8Array | null>(null)
  const hasClipboardFrame = computed(() => clipboardFrame.value !== null)
  const hasClipboardCel = computed(() => clipboardCel.value !== null)

  function shiftActiveLayer(dx: number, dy: number): void {
    if (ctx.isActiveLayerLocked()) return
    if (selection.floatingSelection.value) {
      selection.moveFloatingSelection(dx, dy)
      return
    }
    if (selection.selectionMask.value) {
      if (selection.liftSelection()) selection.moveFloatingSelection(dx, dy)
      return
    }
    ctx.history.push(ctx.doc.value)
    shiftLayerFrame(
      ctx.doc.value,
      ctx.activeLayer.value,
      ctx.activeFrame.value,
      dx,
      dy
    )
    ctx.touch()
  }

  function shiftActiveFrame(dx: number, dy: number): void {
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    ctx.history.push(ctx.doc.value)
    shiftFrame(ctx.doc.value, ctx.activeFrame.value, dx, dy)
    ctx.touch()
  }

  function mirrorActiveLayer(axis: 'horizontal' | 'vertical'): void {
    if (ctx.isActiveLayerLocked()) return
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    ctx.history.push(ctx.doc.value)
    mirrorLayerFrame(
      ctx.doc.value,
      ctx.activeLayer.value,
      ctx.activeFrame.value,
      axis
    )
    ctx.touch()
  }

  function mirrorActiveFrame(axis: 'horizontal' | 'vertical'): void {
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    ctx.history.push(ctx.doc.value)
    mirrorFrame(ctx.doc.value, ctx.activeFrame.value, axis)
    ctx.touch()
  }

  function rotateActiveLayer(direction: 'cw' | 'ccw'): void {
    if (ctx.isActiveLayerLocked()) return
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    ctx.history.push(ctx.doc.value)
    rotateLayerFrame(
      ctx.doc.value,
      ctx.activeLayer.value,
      ctx.activeFrame.value,
      direction
    )
    ctx.touch()
  }

  function clearActiveLayerFrame(): void {
    if (ctx.isActiveLayerLocked()) return
    if (selection.floatingSelection.value) selection.floatingSelection.value = null
    ctx.history.push(ctx.doc.value)
    clearFrame(ctx.doc.value, ctx.activeFrame.value, ctx.activeLayer.value)
    ctx.touch()
  }

  function clearActiveFrame(): void {
    if (selection.floatingSelection.value) selection.floatingSelection.value = null
    ctx.history.push(ctx.doc.value)
    clearFrame(ctx.doc.value, ctx.activeFrame.value)
    ctx.touch()
  }

  function copyActiveCel(): void {
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    clipboardCel.value =
      ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value].slice()
  }

  function pasteActiveCel(): boolean {
    if (ctx.isActiveLayerLocked() || !clipboardCel.value) return false
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    ctx.history.push(ctx.doc.value)
    ctx.doc.value.layers[ctx.activeLayer.value][ctx.activeFrame.value].set(
      clipboardCel.value
    )
    ctx.touch()
    return true
  }

  function duplicateCelToNext(): boolean {
    if (ctx.activeFrame.value >= FRAME_COUNT - 1) return false
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    ctx.history.push(ctx.doc.value)
    copyLayerFrame(
      ctx.doc.value,
      ctx.activeLayer.value,
      ctx.activeFrame.value,
      ctx.activeFrame.value + 1
    )
    ctx.activeFrame.value++
    ctx.touch()
    return true
  }

  function copyActiveFrame(): void {
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    const snapshot = {} as Record<Layer, Uint8Array>
    for (const layer of LAYERS) {
      snapshot[layer] = ctx.doc.value.layers[layer][ctx.activeFrame.value].slice()
    }
    clipboardFrame.value = snapshot
  }

  function pasteActiveFrame(): boolean {
    if (!clipboardFrame.value) return false
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    ctx.history.push(ctx.doc.value)
    for (const layer of LAYERS) {
      ctx.doc.value.layers[layer][ctx.activeFrame.value].set(
        clipboardFrame.value[layer]
      )
    }
    ctx.touch()
    return true
  }

  function saveFrameAndNext(): boolean {
    if (ctx.activeFrame.value >= FRAME_COUNT - 1) return false
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    ctx.history.push(ctx.doc.value)
    copyFrame(ctx.doc.value, ctx.activeFrame.value, ctx.activeFrame.value + 1)
    ctx.activeFrame.value++
    ctx.touch()
    return true
  }

  function fixBodyGrayscale(): void {
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    ctx.history.push(ctx.doc.value)
    desaturateLayer(ctx.doc.value, 'body')
    ctx.touch()
  }

  function importActiveLayerStrip(png: Uint8Array): void {
    if (ctx.isActiveLayerLocked()) return
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    ctx.history.push(ctx.doc.value)
    try {
      stripToLayer(ctx.doc.value, ctx.activeLayer.value, png)
    } catch (cause) {
      const previous = ctx.history.undo(ctx.doc.value)
      if (previous) ctx.doc.value = previous
      throw cause
    }
    ctx.touch()
  }

  function applySpriteRecipe(
    recipe: SpriteRecipe,
    mode: 'overlay' | 'replace' = 'replace'
  ): void {
    if (selection.floatingSelection.value) selection.commitFloatingSelection()
    selection.selectionMask.value = null
    ctx.history.push(ctx.doc.value)
    try {
      if (mode === 'replace') {
        ctx.doc.value = documentFromRecipe(
          recipe,
          createDocument(recipe.name ?? ctx.doc.value.name)
        )
      } else {
        applyRecipe(ctx.doc.value, recipe)
      }
    } catch (cause) {
      const previous = ctx.history.undo(ctx.doc.value)
      if (previous) ctx.doc.value = previous
      throw cause
    }
    ctx.touch()
  }

  function exportRecipe(): SpriteRecipe {
    return documentToRecipe(ctx.doc.value)
  }

  return {
    hasClipboardFrame,
    hasClipboardCel,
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
    saveFrameAndNext,
    fixBodyGrayscale,
    importActiveLayerStrip,
    applySpriteRecipe,
    exportRecipe
  }
}
