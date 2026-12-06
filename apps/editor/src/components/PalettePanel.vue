<script setup lang="ts">
import { computed, ref } from 'vue'

import { parseHexColor } from '@twirapp/dudes-sprite'
import type { Editor } from '../composables/useEditor.js'
import { PALETTE_PRESETS } from '../lib/palettes.js'

const props = defineProps<{ editor: Editor }>()

const custom = ref('#ffffff')

const activeColor = computed(() => props.editor.palette.value[0])

const isGrayscale = computed(() => {
  const color = parseHexColor(activeColor.value)
  const r = (color >>> 24) & 0xff
  const g = (color >>> 16) & 0xff
  const b = (color >>> 8) & 0xff
  return r === g && g === b
})

const showBodyWarning = computed(
  () => props.editor.activeLayer.value === 'body' && !isGrayscale.value
)

function onPresetChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  props.editor.applyPalettePreset(value)
}

function addCustom(): void {
  props.editor.addColor(custom.value)
  props.editor.setColor(custom.value)
}

function onSwatchContext(color: string): void {
  props.editor.setSecondaryColor(color)
}
</script>

<template>
  <div class="panel-block" data-tour="palette">
    <div class="pal-header">
      <h2>Palette</h2>
      <button
        type="button"
        class="extract-btn"
        title="Extract colors from current sprite"
        @click="props.editor.extractPaletteFromSprite()"
      >
        Extract
      </button>
    </div>

    <select
      class="preset-select"
      :value="props.editor.activePresetId.value"
      aria-label="Palette preset"
      @change="onPresetChange"
    >
      <option
        v-for="preset in PALETTE_PRESETS"
        :key="preset.id"
        :value="preset.id"
      >
        {{ preset.name }}
      </option>
      <option v-if="props.editor.activePresetId.value === 'custom'" value="custom">
        Extracted
      </option>
    </select>

    <div class="swatches">
      <button
        v-for="color in props.editor.palette.value"
        :key="color"
        type="button"
        class="swatch"
        :class="{
          active: color === activeColor,
          secondary: color === props.editor.secondaryColor.value
        }"
        :style="{ background: color }"
        :title="`${color} (LMB primary · RMB secondary)`"
        @click="props.editor.setColor(color)"
        @contextmenu.prevent="onSwatchContext(color)"
      />
    </div>

    <div class="rmb-row">
      <span class="rmb-label">RMB:</span>
      <span class="rmb-val">{{ props.editor.secondaryColor.value }}</span>
      <button
        type="button"
        class="rmb-clear"
        :class="{ active: props.editor.secondaryColor.value === 'transparent' }"
        title="Use RMB as eraser"
        @click="props.editor.setSecondaryColor('transparent')"
      >
        Erase
      </button>
    </div>

    <div class="custom-row">
      <input v-model="custom" type="color" aria-label="Custom color" />
      <button type="button" class="add-button" @click="addCustom">Add</button>
    </div>

    <p v-if="showBodyWarning" class="warning">
      Body must be grayscale for tinting — try the Body Grayscale preset.
    </p>
  </div>
</template>

<style scoped>
.pal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.pal-header h2 {
  margin: 0;
}

.extract-btn {
  padding: 4px 9px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--muted);
  font-family: var(--mono);
  font-size: 12px;
  cursor: pointer;
}

.extract-btn:hover {
  border-color: var(--muted);
  color: var(--text);
}

.preset-select {
  width: 100%;
  margin-bottom: 8px;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--mono);
  font-size: 12px;
}

.swatches {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 3px;
}

.swatch {
  aspect-ratio: 1;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 4px;
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 12%);
  cursor: pointer;
}

.swatch.active {
  border-color: var(--accent);
}

.swatch.secondary {
  box-shadow: inset 0 0 0 2px #38bdf8;
}

.rmb-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  font-family: var(--mono);
  font-size: 12px;
}

.rmb-label {
  color: var(--muted);
}

.rmb-val {
  flex: 1;
  color: var(--text);
  text-transform: uppercase;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rmb-clear {
  padding: 3px 8px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface);
  color: var(--muted);
  font-family: var(--mono);
  font-size: 11px;
  cursor: pointer;
}

.rmb-clear.active {
  border-color: var(--accent);
  color: var(--accent-strong);
}

.custom-row {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}

.custom-row input[type='color'] {
  width: 36px;
  height: 28px;
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
}

.add-button {
  flex: 1;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.add-button:hover {
  border-color: var(--muted);
}

.warning {
  margin: 8px 0 0;
  padding: 7px;
  border: 1px solid rgb(248 113 113 / 35%);
  border-radius: 6px;
  background: rgb(248 113 113 / 10%);
  color: #fca5a5;
  font-size: 11px;
  line-height: 1.35;
}
</style>
