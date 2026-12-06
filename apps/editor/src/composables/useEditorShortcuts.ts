import { onMounted, onUnmounted } from 'vue'

import type { Editor, EditorTool } from './useEditor.js'

const TOOL_KEY_MAP: Record<string, EditorTool> = {
  m: 'marquee',
  w: 'wand',
  v: 'move',
  b: 'brush',
  e: 'eraser',
  g: 'fill',
  i: 'eyedropper',
  l: 'line',
  u: 'rect',
  o: 'ellipse',
  d: 'shading'
}

export interface EditorShortcutsOptions {
  editor: Editor
  isBlocked: () => boolean
  onEscapeBlocked?: () => void
}

export function useEditorShortcuts({
  editor,
  isBlocked,
  onEscapeBlocked
}: EditorShortcutsOptions): void {
  function onKeydown(event: KeyboardEvent): void {
    if (isBlocked()) {
      if (event.key === 'Escape') onEscapeBlocked?.()
      return
    }

    const target = event.target as HTMLElement | null
    if (
      target &&
      (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
        target.getAttribute('role') === 'separator')
    ) {
      return
    }

    const key = event.key.toLowerCase()

    if (event.ctrlKey || event.metaKey) {
      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) editor.redo()
        else editor.undo()
      } else if (key === 'y') {
        event.preventDefault()
        editor.redo()
      } else if (key === 'a') {
        event.preventDefault()
        editor.selectAll()
      } else if (key === 'd') {
        event.preventDefault()
        editor.clearSelection()
      } else if (key === 'c') {
        event.preventDefault()
        if (!editor.copySelection()) editor.copyActiveCel()
      } else if (key === 'x') {
        event.preventDefault()
        editor.cutSelection()
      } else if (key === 'v') {
        event.preventDefault()
        if (!editor.pasteSelection()) editor.pasteActiveCel()
      }
      return
    }

    if (event.key === 'Escape') {
      editor.clearSelection()
      return
    }

    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (editor.selectionMask.value || editor.floatingSelection.value) {
        event.preventDefault()
        editor.deleteSelection()
      }
      return
    }

    if (event.key === 'Enter') {
      if (editor.floatingSelection.value) {
        event.preventDefault()
        editor.commitFloatingSelection()
        return
      }
      event.preventDefault()
      editor.isPlaying.value = !editor.isPlaying.value
      return
    }

    if (
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowRight' ||
      event.key === 'ArrowUp' ||
      event.key === 'ArrowDown'
    ) {
      const dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
      const dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
      if (
        editor.selectionMask.value ||
        editor.floatingSelection.value ||
        event.altKey
      ) {
        event.preventDefault()
        if (event.shiftKey) editor.shiftActiveFrame(dx, dy)
        else editor.shiftActiveLayer(dx, dy)
      }
      return
    }

    const mappedTool = TOOL_KEY_MAP[key]
    if (mappedTool) {
      editor.setTool(mappedTool)
    } else if (key === 'x') {
      editor.swapColors()
    } else if (event.key === '[') {
      editor.setBrushSize(editor.brushSize.value - 1)
    } else if (event.key === ']') {
      editor.setBrushSize(editor.brushSize.value + 1)
    } else if (event.key === ',') {
      editor.stepFrame(-1)
    } else if (event.key === '.') {
      editor.stepFrame(1)
    }
  }

  onMounted(() => window.addEventListener('keydown', onKeydown))
  onUnmounted(() => window.removeEventListener('keydown', onKeydown))
}
