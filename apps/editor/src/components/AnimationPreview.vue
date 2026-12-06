<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import type { FunctionalComponent, SVGAttributes } from 'vue'

import { FRAME_TAG_NAMES, renderFrame } from '@twirapp/dudes-sprite'
import IconArrowLeft from '~icons/lucide/arrow-left'
import IconArrowRight from '~icons/lucide/arrow-right'
import IconArrowUp from '~icons/lucide/arrow-up'
import IconPause from '~icons/lucide/pause'
import IconPlay from '~icons/lucide/play'
import type { Editor, PreviewMode } from '../composables/useEditor.js'
import {
  resolvePreviewState,
  type PreviewVisualState
} from '../lib/previewMotion.js'

const props = defineProps<{ editor: Editor }>()

const canvas = ref<HTMLCanvasElement | null>(null)

const quickAnimations: {
  mode: PreviewMode
  label: string
  title: string
  icon: FunctionalComponent<SVGAttributes>
  iconAfter?: boolean
}[] = [
  { mode: 'walk-left', label: 'Идёт', title: 'Зацикленная ходьба влево', icon: IconArrowLeft },
  {
    mode: 'walk-right',
    label: 'Идёт',
    title: 'Зацикленная ходьба вправо',
    icon: IconArrowRight,
    iconAfter: true
  },
  { mode: 'jump-loop', label: 'Прыгает', title: 'Зацикленный прыжок (jump → fall → land)', icon: IconArrowUp }
]

let rafId = 0
let startedAt = 0
let lastState: PreviewVisualState = {
  frame: 0,
  flipX: false,
  offsetY: 0,
  groundOffsetX: 0
}
let offscreen: HTMLCanvasElement | null = null

const PREVIEW_CELLS = 32

function drawChecker(
  context: CanvasRenderingContext2D,
  cell: number
): void {
  for (let y = 0; y < PREVIEW_CELLS; y++) {
    for (let x = 0; x < PREVIEW_CELLS; x++) {
      context.fillStyle = (x + y) % 2 === 0 ? '#24242c' : '#16161c'
      context.fillRect(x * cell, y * cell, cell, cell)
    }
  }
}

function drawToContext(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: PreviewVisualState,
  showGround: boolean
): void {
  const cell = width / PREVIEW_CELLS
  context.imageSmoothingEnabled = false
  context.clearRect(0, 0, width, height)
  drawChecker(context, cell)

  if (showGround) {
    const groundY = 28 * cell
    context.fillStyle = 'rgba(255, 255, 255, 0.14)'
    context.fillRect(0, groundY, width, Math.max(1, cell / 2))

    if (state.groundOffsetX !== 0) {
      context.fillStyle = 'rgba(255, 255, 255, 0.25)'
      const step = 8
      for (let gx = -step; gx < PREVIEW_CELLS + step; gx += step) {
        const px = Math.round(
          (((gx + state.groundOffsetX) % PREVIEW_CELLS + PREVIEW_CELLS) %
            PREVIEW_CELLS) *
            cell
        )
        context.fillRect(px, groundY, cell * 2, Math.max(1, cell / 2))
      }
    }
  }

  context.save()
  const dy = state.offsetY * cell
  if (state.flipX) {
    context.translate(width, dy)
    context.scale(-1, 1)
    context.drawImage(offscreen!, 0, 0, width, height)
  } else {
    context.drawImage(offscreen!, 0, dy, width, height)
  }
  context.restore()
}

function draw(state: PreviewVisualState): void {
  const element = canvas.value
  if (!element) return
  const context = element.getContext('2d')
  if (!context) return

  if (!offscreen) {
    offscreen = document.createElement('canvas')
    offscreen.width = 32
    offscreen.height = 32
  }

  lastState = state
  const image = new ImageData(
    new Uint8ClampedArray(
      renderFrame(
        props.editor.doc.value,
        state.frame,
        props.editor.doc.value.colors,
        props.editor.visibleLayers.value
      )
    ),
    32,
    32
  )
  offscreen.getContext('2d')!.putImageData(image, 0, 0)

  const mode = props.editor.previewMode.value
  const showGround =
    mode === 'walk-left' || mode === 'walk-right' || mode === 'jump-loop'

  drawToContext(context, element.width, element.height, state, showGround)
}

function selectQuickAnimation(mode: PreviewMode): void {
  props.editor.previewMode.value = mode
  props.editor.isPlaying.value = true
  startedAt = 0
  draw(resolvePreviewState(mode, 0, props.editor.previewFps.value))
}

function loop(now: number): void {
  if (!startedAt) startedAt = now
  draw(
    resolvePreviewState(
      props.editor.previewMode.value,
      now - startedAt,
      props.editor.previewFps.value
    )
  )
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
      draw({
        frame: props.editor.activeFrame.value,
        flipX: props.editor.previewMode.value === 'walk-left',
        offsetY: 0,
        groundOffsetX: 0
      })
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
      draw(
        resolvePreviewState(
          props.editor.previewMode.value,
          performance.now() - startedAt,
          props.editor.previewFps.value
        )
      )
    } else {
      draw(
        props.editor.isPlaying.value
          ? lastState
          : {
              frame: props.editor.activeFrame.value,
              flipX: props.editor.previewMode.value === 'walk-left',
              offsetY: 0,
              groundOffsetX: 0
            }
      )
    }
  }
)

watch(
  [() => props.editor.previewMode.value, () => props.editor.previewFps.value],
  () => {
    startedAt = 0
    draw(
      resolvePreviewState(
        props.editor.previewMode.value,
        0,
        props.editor.previewFps.value
      )
    )
  }
)

onMounted(() => {
  if (props.editor.isPlaying.value) start()
  else {
    draw({
      frame: props.editor.activeFrame.value,
      flipX: false,
      offsetY: 0,
      groundOffsetX: 0
    })
  }
})
onUnmounted(stop)
</script>

<template>
  <div class="panel-block" data-tour="preview">
    <div class="preview-header">
      <h2>Preview</h2>
      <button
        type="button"
        class="play-toggle"
        :aria-label="props.editor.isPlaying.value ? 'Pause' : 'Play'"
        @click="props.editor.isPlaying.value = !props.editor.isPlaying.value"
      >
        <IconPause v-if="props.editor.isPlaying.value" class="ico" aria-hidden="true" />
        <IconPlay v-else class="ico" aria-hidden="true" />
        {{ props.editor.isPlaying.value ? 'Pause' : 'Play' }}
      </button>
    </div>

    <div class="preview-frame">
      <canvas ref="canvas" :width="128" :height="128" />
    </div>

    <div class="motion-buttons">
      <button
        v-for="item in quickAnimations"
        :key="item.mode"
        type="button"
        class="motion-btn"
        :class="{
          active:
            props.editor.isPlaying.value &&
            props.editor.previewMode.value === item.mode
        }"
        :title="item.title"
        @click="selectQuickAnimation(item.mode)"
      >
        <component :is="item.icon" v-if="!item.iconAfter" class="ico" aria-hidden="true" />
        {{ item.label }}
        <component :is="item.icon" v-if="item.iconAfter" class="ico" aria-hidden="true" />
      </button>
    </div>

    <div class="preview-controls">
      <select
        v-model="props.editor.previewMode.value"
        class="tag-select"
        aria-label="Animation mode"
      >
        <option value="all">all (engine)</option>
        <option value="walk-left">walk left (loop)</option>
        <option value="walk-right">walk right (loop)</option>
        <option value="jump-loop">jump cycle (loop)</option>
        <option v-for="tag in FRAME_TAG_NAMES" :key="tag" :value="tag">
          tag: {{ tag }}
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
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--muted);
  font-family: var(--mono);
  font-size: 12px;
  cursor: pointer;
}

.play-toggle:hover {
  border-color: var(--muted);
  color: var(--text);
}

.preview-frame {
  display: grid;
  place-items: center;
  padding: 8px;
  border-radius: 8px;
  background: #16161c;
}

.preview-frame canvas {
  width: 100%;
  max-width: 300px;
  aspect-ratio: 1;
  image-rendering: pixelated;
}

.motion-buttons {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(72px, 1fr));
  gap: 5px;
  margin-top: 10px;
}

.motion-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 7px 5px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}

.motion-btn:hover {
  border-color: var(--muted);
}

.motion-btn.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.preview-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 6px;
}

.tag-select {
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--mono);
  font-size: 12px;
}

.fps-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted);
}

.fps-row span {
  white-space: nowrap;
}

.fps-row input {
  flex: 1;
  accent-color: var(--accent);
}
</style>
