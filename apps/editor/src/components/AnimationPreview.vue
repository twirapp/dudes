<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'

import {
  FRAME_TAG_NAMES,
  frameAt,
  frameAtTag,
  renderFrame
} from '@twirapp/dudes-sprite'
import type { Editor } from '../composables/useEditor.js'

const props = defineProps<{ editor: Editor }>()

const canvas = ref<HTMLCanvasElement | null>(null)
const actualCanvas = ref<HTMLCanvasElement | null>(null)

let rafId = 0
let startedAt = 0
let lastFrame = 0
let offscreen: HTMLCanvasElement | null = null

function resolveFrame(elapsedMs: number): number {
  const mode = props.editor.previewMode.value
  if (mode === 'all') return frameAt(elapsedMs)
  return frameAtTag(mode, elapsedMs, props.editor.previewFps.value)
}

function draw(frame: number): void {
  const element = canvas.value
  if (!element) return
  const context = element.getContext('2d')
  if (!context) return

  if (!offscreen) {
    offscreen = document.createElement('canvas')
    offscreen.width = 32
    offscreen.height = 32
  }

  lastFrame = frame
  const image = new ImageData(
    new Uint8ClampedArray(
      renderFrame(
        props.editor.doc.value,
        frame,
        props.editor.doc.value.colors,
        props.editor.visibleLayers.value
      )
    ),
    32,
    32
  )
  offscreen.getContext('2d')!.putImageData(image, 0, 0)

  context.imageSmoothingEnabled = false
  context.clearRect(0, 0, element.width, element.height)
  context.drawImage(offscreen, 0, 0, element.width, element.height)

  const mini = actualCanvas.value?.getContext('2d')
  if (mini) {
    mini.imageSmoothingEnabled = false
    mini.clearRect(0, 0, 32, 32)
    mini.drawImage(offscreen, 0, 0, 32, 32)
  }
}

function loop(now: number): void {
  if (!startedAt) startedAt = now
  draw(resolveFrame(now - startedAt))
  rafId = requestAnimationFrame(loop)
}

function start(): void {
  if (rafId) return
  startedAt = 0
  rafId = requestAnimationFrame(loop)
}

function stop(): void {
  if (!rafId) return
  cancelAnimationFrame(rafId)
  rafId = 0
}

watch(
  () => props.editor.isPlaying.value,
  (playing) => {
    if (playing) start()
    else {
      stop()
      draw(props.editor.activeFrame.value)
    }
  }
)

watch(
  [
    () => props.editor.revision.value,
    () => props.editor.visibleLayers.value,
    () => props.editor.activeFrame.value
  ],
  () => {
    if (props.editor.isPlaying.value && startedAt) {
      draw(resolveFrame(performance.now() - startedAt))
    } else {
      draw(props.editor.isPlaying.value ? lastFrame : props.editor.activeFrame.value)
    }
  }
)

watch(
  [() => props.editor.previewMode.value, () => props.editor.previewFps.value],
  () => {
    startedAt = 0
    draw(resolveFrame(0))
  }
)

onMounted(() => {
  if (props.editor.isPlaying.value) start()
  else draw(props.editor.activeFrame.value)
})
onUnmounted(stop)
</script>

<template>
  <div class="panel-block">
    <div class="preview-header">
      <h2>Preview</h2>
      <button
        type="button"
        class="play-toggle"
        @click="props.editor.isPlaying.value = !props.editor.isPlaying.value"
      >
        {{ props.editor.isPlaying.value ? 'Pause' : 'Play' }}
      </button>
    </div>

    <div class="preview-row">
      <div class="preview-frame">
        <canvas ref="canvas" :width="128" :height="128" />
      </div>
      <div class="actual-box" title="Actual size 1:1 (32×32)">
        <canvas ref="actualCanvas" :width="32" :height="32" />
        <span>1:1</span>
      </div>
    </div>

    <div class="preview-controls">
      <select
        v-model="props.editor.previewMode.value"
        class="tag-select"
        aria-label="Animation tag"
      >
        <option value="all">all (engine)</option>
        <option v-for="tag in FRAME_TAG_NAMES" :key="tag" :value="tag">
          {{ tag }}
        </option>
      </select>

      <label v-if="props.editor.previewMode.value !== 'all'" class="fps-row">
        <span>{{ props.editor.previewFps.value }} fps</span>
        <input
          v-model.number="props.editor.previewFps.value"
          type="range"
          min="1"
          max="24"
          step="1"
        />
      </label>
    </div>
  </div>
</template>

<style scoped>
.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.preview-header h2 {
  margin: 0;
}

.play-toggle {
  padding: 2px 7px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--muted);
  font-family: var(--mono);
  font-size: 10px;
  cursor: pointer;
}

.play-toggle:hover {
  border-color: var(--muted);
  color: var(--text);
}

.preview-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.preview-frame {
  flex: 1;
  display: grid;
  place-items: center;
  padding: 6px;
  border-radius: 8px;
  background: repeating-conic-gradient(
      #24242c 0% 25%,
      #16161c 0% 50%
    )
    50% / 14px 14px;
}

.preview-frame canvas {
  width: 100%;
  max-width: 128px;
  aspect-ratio: 1;
  image-rendering: pixelated;
}

.actual-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px;
  border-radius: 6px;
  background: repeating-conic-gradient(
      #24242c 0% 25%,
      #16161c 0% 50%
    )
    50% / 8px 8px;
}

.actual-box canvas {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}

.actual-box span {
  font-family: var(--mono);
  font-size: 9px;
  color: var(--muted);
}

.preview-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}

.tag-select {
  width: 100%;
  padding: 5px 7px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--mono);
  font-size: 11px;
}

.fps-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--mono);
  font-size: 10px;
  color: var(--muted);
}

.fps-row input {
  flex: 1;
  accent-color: var(--accent);
}
</style>
