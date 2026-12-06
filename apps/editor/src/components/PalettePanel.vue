<script setup lang="ts">
import { computed, ref } from 'vue'

import { parseHexColor } from '@twirapp/dudes-sprite'
import IconArrowRightLeft from '~icons/lucide/arrow-right-left'
import type { Editor } from '../composables/useEditor.js'
import { PALETTE_PRESETS } from '../lib/palettes.js'

const props = defineProps<{ editor: Editor }>()

const custom = ref('#ffffff')
const fgInput = ref<HTMLInputElement | null>(null)
const bgInput = ref<HTMLInputElement | null>(null)

const foreground = computed(() => props.editor.palette.value[0])
const secondary = computed(() => props.editor.secondaryColor.value)
const secondaryIsClear = computed(() => secondary.value === 'transparent')
const secondaryPicker = computed(() =>
  secondaryIsClear.value ? '#000000' : secondary.value
)

const isGrayscale = computed(() => {
  const color = parseHexColor(foreground.value)
  const r = (color >>> 24) & 0xff
  const g = (color >>> 16) & 0xff
  const b = (color >>> 8) & 0xff
  return r === g && g === b
})

const showBodyWarning = computed(
  () => props.editor.activeLayer.value === 'body' && !isGrayscale.value
)

function sameColor(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase()
}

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

function onForegroundInput(event: Event): void {
  props.editor.setColor((event.target as HTMLInputElement).value)
}

function onSecondaryInput(event: Event): void {
  props.editor.setSecondaryColor((event.target as HTMLInputElement).value)
}

function openPicker(input: HTMLInputElement | null): void {
  if (!input) return
  if (typeof input.showPicker === 'function') {
    try {
      input.showPicker()
      return
    } catch {
      // showPicker throws outside a user gesture; fall through to click().
    }
  }
  input.click()
}
</script>

<template>
  <aside class="color-rail" aria-label="Palette" data-tour="palette">
    <div class="rail-head">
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

    <div class="current">
      <div class="swatch-pair">
        <button
          type="button"
          class="bg-swatch"
          :class="{ transparent: secondaryIsClear }"
          :style="secondaryIsClear ? undefined : { background: secondary }"
          title="Background color (RMB)"
          aria-label="Background color"
          @click="openPicker(bgInput)"
        />
        <button
          type="button"
          class="fg-swatch"
          :style="{ background: foreground }"
          title="Foreground color (LMB)"
          aria-label="Foreground color"
          @click="openPicker(fgInput)"
        />
        <input
          ref="bgInput"
          class="swatch-input"
          type="color"
          :value="secondaryPicker.toLowerCase()"
          tabindex="-1"
          aria-hidden="true"
          @input="onSecondaryInput"
        />
        <input
          ref="fgInput"
          class="swatch-input"
          type="color"
          :value="foreground.toLowerCase()"
          tabindex="-1"
          aria-hidden="true"
          @input="onForegroundInput"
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
      <button
        type="button"
        class="erase-btn"
        :class="{ active: secondaryIsClear }"
        title="Use RMB as eraser"
        @click="props.editor.setSecondaryColor('transparent')"
      >
        Erase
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
          active: sameColor(color, foreground),
          secondary: !secondaryIsClear && sameColor(color, secondary)
        }"
        :style="{ background: color }"
        :title="`${color} (LMB primary · RMB secondary)`"
        @click="props.editor.setColor(color)"
        @contextmenu.prevent="onSwatchContext(color)"
      />
    </div>

    <div class="custom-row">
      <input v-model="custom" type="color" aria-label="Custom color" />
      <button type="button" class="add-button" @click="addCustom">Add</button>
    </div>

    <p v-if="showBodyWarning" class="warning">
      Body must be grayscale for tinting — try the Body Grayscale preset.
    </p>
  </aside>
</template>

<style scoped>
.color-rail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 168px;
  min-height: 0;
  padding: 10px;
  border-right: 1px solid var(--border);
  background: var(--surface);
  overflow: hidden;
}

.rail-head,
.current,
.preset-select,
.custom-row {
  flex: none;
}

.rail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.rail-head h2 {
  margin: 0;
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}

.extract-btn,
.erase-btn,
.add-button,
.swap-btn {
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--muted);
  font-family: var(--mono);
  cursor: pointer;
}

.extract-btn,
.erase-btn {
  padding: 4px 8px;
  font-size: 11px;
}

.extract-btn:hover,
.erase-btn:hover,
.add-button:hover,
.swap-btn:hover {
  border-color: var(--muted);
  color: var(--text);
}

.erase-btn.active {
  border-color: var(--accent);
  color: var(--accent-strong);
}

.current {
  display: flex;
  align-items: center;
  gap: 6px;
}

.swatch-pair {
  position: relative;
  flex: none;
  width: 34px;
  height: 34px;
}

.fg-swatch,
.bg-swatch {
  position: absolute;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1.5px solid rgb(255 255 255 / 35%);
  border-radius: 4px;
  cursor: pointer;
}

.fg-swatch:hover,
.bg-swatch:hover {
  border-color: rgb(255 255 255 / 80%);
}

.fg-swatch:focus-visible,
.bg-swatch:focus-visible,
.swap-btn:focus-visible,
.erase-btn:focus-visible,
.extract-btn:focus-visible,
.add-button:focus-visible,
.swatch:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.swatch-input {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  padding: 0;
  border: 0;
  opacity: 0;
  pointer-events: none;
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
  flex: none;
  width: 28px;
  height: 28px;
  padding: 0;
}

.erase-btn {
  flex: 1;
  min-width: 0;
  height: 28px;
}

.preset-select {
  width: 100%;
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
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  align-content: start;
  flex: 0 1 auto;
  min-height: 40px;
  overflow-y: auto;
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

.custom-row {
  display: flex;
  gap: 6px;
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
  font-size: 12px;
  color: var(--text);
}

.warning {
  flex: 0 100 auto;
  min-height: 0;
  overflow: auto;
  margin: 0;
  padding: 7px;
  border: 1px solid rgb(248 113 113 / 35%);
  border-radius: 6px;
  background: rgb(248 113 113 / 10%);
  color: #fca5a5;
  font-size: 11px;
  line-height: 1.35;
}
</style>
