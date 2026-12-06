<script setup lang="ts">
import type { Editor, EditorTool } from '../composables/useEditor.js'

const props = defineProps<{ editor: Editor }>()

interface ToolDef {
  id: EditorTool
  label: string
  shortcut: string
  glyph: string
}

const tools: ToolDef[] = [
  { id: 'marquee', label: 'Rectangular Marquee', shortcut: 'M', glyph: '▭' },
  { id: 'wand', label: 'Magic Wand', shortcut: 'W', glyph: '✦' },
  { id: 'move', label: 'Move Cel / Selection', shortcut: 'V', glyph: '✥' },
  { id: 'brush', label: 'Pencil', shortcut: 'B', glyph: '✎' },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', glyph: '⌫' },
  { id: 'fill', label: 'Paint Bucket', shortcut: 'G', glyph: '◧' },
  { id: 'eyedropper', label: 'Eyedropper (or hold Alt)', shortcut: 'I', glyph: '◉' },
  { id: 'line', label: 'Line (Shift snaps)', shortcut: 'L', glyph: '╱' },
  { id: 'rect', label: 'Rectangle (Shift square)', shortcut: 'U', glyph: '□' },
  { id: 'ellipse', label: 'Ellipse (Shift circle)', shortcut: 'O', glyph: '◯' },
  { id: 'shading', label: 'Shading (LMB lighten / RMB darken)', shortcut: 'D', glyph: '◐' }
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
        <span class="glyph">{{ item.glyph }}</span>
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
        @click="props.editor.swapColors()"
      >
        ⇄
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

.glyph {
  font-size: 19px;
  line-height: 1;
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
  width: 34px;
  padding: 2px 0;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface-2);
  color: var(--muted);
  font-size: 11px;
  cursor: pointer;
}

.swap-btn:hover {
  border-color: var(--muted);
  color: var(--text);
}
</style>
