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
import IconArrowRightLeft from '~icons/lucide/arrow-right-left'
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

    <div class="color-stack">
      <div class="swatch-pair" title="Foreground (LMB) / Background (RMB)">
        <span
          class="bg-swatch"
          :class="{ transparent: props.editor.secondaryColor.value === 'transparent' }"
          :style="
            props.editor.secondaryColor.value !== 'transparent'
              ? { background: props.editor.secondaryColor.value }
              : undefined
          "
        />
        <span
          class="fg-swatch"
          :style="{ background: props.editor.palette.value[0] }"
        />
      </div>
      <button
        type="button"
        class="swap-btn"
        title="Swap FG/BG colors (X)"
        aria-label="Swap FG/BG colors"
        @click="props.editor.swapColors()"
      >
        <IconArrowRightLeft class="ico" aria-hidden="true" />
      </button>
    </div>
  </aside>
</template>

<style scoped>
.tool-dock {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 60px;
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

.color-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--border);
  width: 100%;
}

.swatch-pair {
  position: relative;
  width: 34px;
  height: 34px;
}

.fg-swatch,
.bg-swatch {
  position: absolute;
  width: 22px;
  height: 22px;
  border: 1.5px solid rgb(255 255 255 / 35%);
  border-radius: 4px;
}

.fg-swatch {
  top: 0;
  left: 0;
  z-index: 2;
  box-shadow: 0 2px 6px rgb(0 0 0 / 50%);
}

.bg-swatch {
  right: 0;
  bottom: 0;
  z-index: 1;
}

.bg-swatch.transparent {
  background: repeating-conic-gradient(#555 0% 25%, #222 0% 50%) 50% / 8px 8px;
}

.swap-btn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 22px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface-2);
  color: var(--muted);
  cursor: pointer;
}

.swap-btn:hover {
  border-color: var(--muted);
  color: var(--text);
}
</style>
