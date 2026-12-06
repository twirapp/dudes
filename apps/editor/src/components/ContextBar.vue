<script setup lang="ts">
import { computed } from 'vue'

import IconFlipHorizontal2 from '~icons/lucide/flip-horizontal-2'
import IconFlipVertical2 from '~icons/lucide/flip-vertical-2'
import IconRedo2 from '~icons/lucide/redo-2'
import IconRotateCw from '~icons/lucide/rotate-cw'
import IconUndo2 from '~icons/lucide/undo-2'
import type { Editor } from '../composables/useEditor.js'

const props = defineProps<{ editor: Editor }>()

const showBrushSize = computed(() =>
  ['brush', 'eraser', 'shading'].includes(props.editor.tool.value)
)
const showPixelPerfect = computed(() =>
  ['brush', 'eraser'].includes(props.editor.tool.value)
)
const showContiguous = computed(() =>
  ['fill', 'wand'].includes(props.editor.tool.value)
)
const showFilled = computed(() =>
  ['rect', 'ellipse'].includes(props.editor.tool.value)
)
const showShading = computed(() => props.editor.tool.value === 'shading')
const hasSelection = computed(() => Boolean(props.editor.selectionMask.value))
</script>

<template>
  <div class="context-bar" data-tour="context">
    <!-- Tool-specific options -->
    <div v-if="showBrushSize" class="ctx-group">
      <span class="ctx-label">Size</span>
      <button
        v-for="size in [1, 2, 3, 4, 5]"
        :key="size"
        type="button"
        class="ctx-btn"
        :class="{ active: props.editor.brushSize.value === size }"
        @click="props.editor.setBrushSize(size)"
      >
        {{ size }}
      </button>
    </div>

    <label v-if="showPixelPerfect" class="ctx-check" title="Remove L-corners on 1px freehand strokes">
      <input
        type="checkbox"
        :checked="props.editor.pixelPerfect.value"
        :disabled="props.editor.brushSize.value !== 1"
        @change="props.editor.pixelPerfect.value = ($event.target as HTMLInputElement).checked"
      />
      Pixel-Perfect
    </label>

    <label v-if="showContiguous" class="ctx-check" title="Only match connected pixels">
      <input
        type="checkbox"
        :checked="props.editor.fillContiguous.value"
        @change="props.editor.fillContiguous.value = ($event.target as HTMLInputElement).checked"
      />
      Contiguous
    </label>

    <label v-if="showFilled" class="ctx-check">
      <input
        type="checkbox"
        :checked="props.editor.shapeFilled.value"
        @change="props.editor.shapeFilled.value = ($event.target as HTMLInputElement).checked"
      />
      Filled
    </label>

    <label v-if="showShading" class="ctx-range">
      <span class="ctx-label">Step {{ props.editor.shadingStep.value }}</span>
      <input
        v-model.number="props.editor.shadingStep.value"
        type="range"
        min="8"
        max="64"
        step="4"
      />
    </label>

    <span class="ctx-divider" />

    <!-- Symmetry -->
    <div class="ctx-group">
      <button
        type="button"
        class="ctx-btn"
        :class="{ active: props.editor.symmetryX.value }"
        title="Зеркальная симметрия по горизонтали (лево ↔ право)"
        @click="props.editor.symmetryX.value = !props.editor.symmetryX.value"
      >
        <IconFlipHorizontal2 class="ico" aria-hidden="true" />
        Зеркало
      </button>
      <button
        type="button"
        class="ctx-btn"
        :class="{ active: props.editor.symmetryY.value }"
        title="Зеркальная симметрия по вертикали (верх ↕ низ)"
        @click="props.editor.symmetryY.value = !props.editor.symmetryY.value"
      >
        <IconFlipVertical2 class="ico" aria-hidden="true" />
        Зеркало
      </button>
    </div>

    <span class="ctx-divider" />

    <!-- Transform / Selection -->
    <div class="ctx-group">
      <button
        type="button"
        class="ctx-btn"
        title="Flip active layer horizontally"
        @click="props.editor.mirrorActiveLayer('horizontal')"
      >
        Flip H
      </button>
      <button
        type="button"
        class="ctx-btn"
        title="Flip active layer vertically"
        @click="props.editor.mirrorActiveLayer('vertical')"
      >
        Flip V
      </button>
      <button
        type="button"
        class="ctx-btn"
        title="Rotate active layer 90° clockwise"
        @click="props.editor.rotateActiveLayer('cw')"
      >
        <IconRotateCw class="ico" aria-hidden="true" />
        90°
      </button>
      <button
        v-if="hasSelection"
        type="button"
        class="ctx-btn accent"
        title="Clear selection (Esc)"
        @click="props.editor.clearSelection()"
      >
        Deselect
      </button>
      <button
        v-if="hasSelection"
        type="button"
        class="ctx-btn"
        title="Delete selected pixels (Del)"
        @click="props.editor.deleteSelection()"
      >
        Del
      </button>
    </div>

    <div class="ctx-group right">
      <button
        type="button"
        class="ctx-btn"
        :class="{ active: props.editor.showGrid.value }"
        title="Toggle pixel grid"
        @click="props.editor.showGrid.value = !props.editor.showGrid.value"
      >
        Grid
      </button>
      <button
        type="button"
        class="ctx-btn"
        :class="{ active: props.editor.showCollider.value }"
        title="Toggle Twir collider guide (8,3 16×22)"
        @click="props.editor.showCollider.value = !props.editor.showCollider.value"
      >
        Collider
      </button>
      <span class="ctx-divider" />
      <button
        type="button"
        class="ctx-btn"
        :disabled="!props.editor.canUndo.value"
        title="Undo (Ctrl+Z)"
        aria-label="Undo"
        @click="props.editor.undo()"
      >
        <IconUndo2 class="ico" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="ctx-btn"
        :disabled="!props.editor.canRedo.value"
        title="Redo (Ctrl+Shift+Z)"
        aria-label="Redo"
        @click="props.editor.redo()"
      >
        <IconRedo2 class="ico" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.context-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--border);
  background: #101118;
  font-size: 13px;
}

.ctx-group {
  display: flex;
  align-items: center;
  gap: 5px;
}

.ctx-group.right {
  margin-left: auto;
}

.ctx-label {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted);
  text-transform: uppercase;
  margin-right: 2px;
}

.ctx-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 9px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--mono);
  font-size: 12px;
  cursor: pointer;
}

.ctx-btn:hover:not(:disabled) {
  border-color: var(--muted);
}

.ctx-btn.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.ctx-btn.accent {
  border-color: rgb(250 204 21 / 50%);
  color: var(--accent-strong);
}

.ctx-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.ctx-check {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--text);
  font-size: 11px;
  cursor: pointer;
}

.ctx-check input {
  accent-color: var(--accent);
}

.ctx-range {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ctx-range input {
  width: 72px;
  accent-color: var(--accent);
}

.ctx-divider {
  width: 1px;
  height: 16px;
  background: var(--border);
}
</style>
