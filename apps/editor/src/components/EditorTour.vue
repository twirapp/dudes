<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { TOUR_STEPS } from '../lib/tour.js'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const stepIndex = ref(0)
const spotRect = ref<{ top: number; left: number; width: number; height: number } | null>(null)

const currentStep = computed(() => TOUR_STEPS[stepIndex.value])
const isFirst = computed(() => stepIndex.value === 0)
const isLast = computed(() => stepIndex.value === TOUR_STEPS.length - 1)

const CARD_WIDTH = 320
const CARD_EST_HEIGHT = 210
const PAD = 6
const GAP = 14

function updatePosition(): void {
  if (!props.open) return
  const step = currentStep.value
  const el = document.querySelector(step.target) as HTMLElement | null
  if (!el) {
    spotRect.value = null
    return
  }

  const rect = el.getBoundingClientRect()
  spotRect.value = {
    top: Math.max(4, rect.top - PAD),
    left: Math.max(4, rect.left - PAD),
    width: Math.min(window.innerWidth - 8, rect.width + PAD * 2),
    height: Math.min(window.innerHeight - 8, rect.height + PAD * 2)
  }
}

const cardStyle = computed<Record<string, string>>(() => {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const rect = spotRect.value

  if (!rect) {
    return {
      top: `${Math.max(16, (vh - CARD_EST_HEIGHT) / 2)}px`,
      left: `${Math.max(16, (vw - CARD_WIDTH) / 2)}px`
    }
  }

  const clampX = (x: number) => Math.max(12, Math.min(vw - CARD_WIDTH - 12, x))
  const clampY = (y: number) => Math.max(12, Math.min(vh - CARD_EST_HEIGHT - 12, y))

  const spaceRight = vw - (rect.left + rect.width)
  const spaceLeft = rect.left
  const spaceBottom = vh - (rect.top + rect.height)
  const spaceTop = rect.top

  if (spaceRight >= CARD_WIDTH + GAP + 12) {
    return {
      top: `${clampY(rect.top)}px`,
      left: `${rect.left + rect.width + GAP}px`
    }
  }

  if (spaceLeft >= CARD_WIDTH + GAP + 12) {
    return {
      top: `${clampY(rect.top)}px`,
      left: `${rect.left - CARD_WIDTH - GAP}px`
    }
  }

  if (spaceBottom >= CARD_EST_HEIGHT + GAP + 12) {
    return {
      top: `${rect.top + rect.height + GAP}px`,
      left: `${clampX(rect.left + (rect.width - CARD_WIDTH) / 2)}px`
    }
  }

  if (spaceTop >= CARD_EST_HEIGHT + GAP + 12) {
    return {
      top: `${Math.max(12, rect.top - CARD_EST_HEIGHT - GAP)}px`,
      left: `${clampX(rect.left + (rect.width - CARD_WIDTH) / 2)}px`
    }
  }

  return {
    top: `${clampY(rect.top + 20)}px`,
    left: `${clampX(rect.left + 20)}px`
  }
})

function next(): void {
  if (isLast.value) {
    emit('close')
    return
  }
  stepIndex.value++
}

function prev(): void {
  if (isFirst.value) return
  stepIndex.value--
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    emit('close')
  } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
    event.preventDefault()
    event.stopPropagation()
    next()
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    event.stopPropagation()
    prev()
  }
}

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    stepIndex.value = 0
    await nextTick()
    updatePosition()
  }
)

watch(stepIndex, async () => {
  await nextTick()
  updatePosition()
})

onMounted(() => {
  window.addEventListener('resize', updatePosition)
  window.addEventListener('keydown', onKeydown, true)
  if (props.open) updatePosition()
})

onUnmounted(() => {
  window.removeEventListener('resize', updatePosition)
  window.removeEventListener('keydown', onKeydown, true)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="props.open" class="tour-root" role="dialog" aria-modal="true" aria-label="Как пользоваться редактором">
      <div class="tour-click-shield" @click="emit('close')" />

      <div
        v-if="spotRect"
        class="tour-spotlight"
        :style="{
          top: `${spotRect.top}px`,
          left: `${spotRect.left}px`,
          width: `${spotRect.width}px`,
          height: `${spotRect.height}px`
        }"
      />

      <div class="tour-card" :style="cardStyle">
        <div class="tour-head">
          <span class="tour-counter">{{ stepIndex + 1 }} / {{ TOUR_STEPS.length }}</span>
          <button type="button" class="tour-skip" @click="emit('close')">
            Пропустить
          </button>
        </div>

        <h3 class="tour-title">{{ currentStep.title }}</h3>
        <p class="tour-body">{{ currentStep.body }}</p>
        <p v-if="currentStep.tip" class="tour-tip">{{ currentStep.tip }}</p>

        <div class="tour-dots">
          <button
            v-for="(step, idx) in TOUR_STEPS"
            :key="step.id"
            type="button"
            class="dot"
            :class="{ active: idx === stepIndex }"
            :aria-label="`Шаг ${idx + 1}`"
            @click="stepIndex = idx"
          />
        </div>

        <div class="tour-actions">
          <button
            type="button"
            class="tour-btn"
            :disabled="isFirst"
            @click="prev"
          >
            Назад
          </button>
          <button
            type="button"
            class="tour-btn primary"
            @click="next"
          >
            {{ isLast ? 'Понятно, погнали!' : 'Далее →' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.tour-root {
  position: fixed;
  inset: 0;
  z-index: 60;
}

.tour-click-shield {
  position: fixed;
  inset: 0;
}

.tour-spotlight {
  position: fixed;
  border: 2px solid var(--accent);
  border-radius: 10px;
  box-shadow:
    0 0 0 9999px rgb(6 7 11 / 74%),
    0 0 24px rgb(250 204 21 / 25%);
  pointer-events: none;
  transition: top 180ms ease, left 180ms ease, width 180ms ease, height 180ms ease;
}

.tour-card {
  position: fixed;
  width: 320px;
  padding: 16px;
  border: 1px solid rgb(250 204 21 / 45%);
  border-radius: 12px;
  background: #14151e;
  box-shadow: 0 20px 50px rgb(0 0 0 / 65%);
  z-index: 61;
  transition: top 180ms ease, left 180ms ease;
}

.tour-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.tour-counter {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--accent);
}

.tour-skip {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.tour-skip:hover {
  color: var(--text);
}

.tour-title {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}

.tour-body {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: #d3d5e2;
}

.tour-tip {
  margin: 10px 0 0;
  padding: 7px 9px;
  border-radius: 7px;
  background: rgb(250 204 21 / 9%);
  border: 1px solid rgb(250 204 21 / 22%);
  font-size: 11px;
  line-height: 1.4;
  color: #fde68a;
}

.tour-dots {
  display: flex;
  justify-content: center;
  gap: 6px;
  margin: 12px 0;
}

.dot {
  width: 7px;
  height: 7px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #353747;
  cursor: pointer;
}

.dot.active {
  background: var(--accent);
  transform: scale(1.2);
}

.tour-actions {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.tour-btn {
  padding: 7px 12px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.tour-btn:hover:not(:disabled) {
  border-color: var(--muted);
}

.tour-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.tour-btn.primary {
  flex: 1;
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-weight: 600;
}

.tour-btn.primary:hover {
  background: rgb(250 204 21 / 20%);
}
</style>
