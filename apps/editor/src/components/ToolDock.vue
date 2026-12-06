<script setup lang="ts">
import type { FunctionalComponent, SVGAttributes } from 'vue'

import IconSquareDashed from '~icons/lucide/square-dashed'
import IconWandSparkles from '~icons/lucide/wand-sparkles'
import IconMove from '~icons/lucide/move'
import IconPencil from '~icons/lucide/pencil'
import IconEraser from '~icons/lucide/eraser'
import IconPaintBucket from '~icons/lucide/paint-bucket'
import IconPipette from '~icons/lucide/pipette'
import IconSlash from '~icons/lucide/slash'
import IconSquare from '~icons/lucide/square'
import IconCircle from '~icons/lucide/circle'
import IconContrast from '~icons/lucide/contrast'
import type { Editor, EditorTool } from '../composables/useEditor.js'

const props = defineProps<{ editor: Editor }>()

interface ToolDef {
  id: EditorTool
  label: string
  shortcut: string
  icon: FunctionalComponent<SVGAttributes>
}

const tools: ToolDef[] = [
  { id: 'marquee', label: 'Rectangular Marquee', shortcut: 'M', icon: IconSquareDashed },
  { id: 'wand', label: 'Magic Wand', shortcut: 'W', icon: IconWandSparkles },
  { id: 'move', label: 'Move Cel / Selection', shortcut: 'V', icon: IconMove },
  { id: 'brush', label: 'Pencil', shortcut: 'B', icon: IconPencil },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: IconEraser },
  { id: 'fill', label: 'Paint Bucket', shortcut: 'G', icon: IconPaintBucket },
  { id: 'eyedropper', label: 'Eyedropper (or hold Alt)', shortcut: 'I', icon: IconPipette },
  { id: 'line', label: 'Line (Shift snaps)', shortcut: 'L', icon: IconSlash },
  { id: 'rect', label: 'Rectangle (Shift square)', shortcut: 'U', icon: IconSquare },
  { id: 'ellipse', label: 'Ellipse (Shift circle)', shortcut: 'O', icon: IconCircle },
  { id: 'shading', label: 'Shading (LMB lighten / RMB darken)', shortcut: 'D', icon: IconContrast }
]
</script>

<template>
  <aside class="tool-dock" aria-label="Tools" data-tour="tools">
    <div class="tool-list">
      <button
        v-for="item in tools"
        :key="item.id"
        type="button"
        class="dock-btn"
        :class="{ active: props.editor.tool.value === item.id }"
        :title="`${item.label} (${item.shortcut})`"
        :aria-label="item.label"
        @click="props.editor.setTool(item.id)"
      >
        <component :is="item.icon" class="ico glyph" aria-hidden="true" />
        <span class="key">{{ item.shortcut }}</span>
      </button>
    </div>
  </aside>
</template>

<style scoped>
.tool-dock {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 60px;
  min-height: 0;
  padding: 8px 6px;
  border-right: 1px solid var(--border);
  background: var(--surface);
  overflow-y: auto;
}

.tool-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
}

.dock-btn {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 42px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 7px;
  background: var(--surface-2);
  color: var(--text);
  cursor: pointer;
}

.dock-btn:hover {
  border-color: var(--muted);
}

.dock-btn.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.dock-btn .glyph {
  width: 18px;
  height: 18px;
}

.key {
  position: absolute;
  right: 4px;
  bottom: 2px;
  font-family: var(--mono);
  font-size: 10px;
  color: var(--muted);
}

.dock-btn.active .key {
  color: var(--accent-strong);
}
</style>
