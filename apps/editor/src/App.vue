<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import { createDocument, FRAME_TAGS } from '@twirapp/dudes-sprite'

import AnimationPreview from './components/AnimationPreview.vue'
import ContextBar from './components/ContextBar.vue'
import EditorTour from './components/EditorTour.vue'
import IssuesPanel from './components/IssuesPanel.vue'
import PalettePanel from './components/PalettePanel.vue'
import PixelCanvas from './components/PixelCanvas.vue'
import ProjectBar from './components/ProjectBar.vue'
import TemplatePicker from './components/TemplatePicker.vue'
import TimelinePanel from './components/TimelinePanel.vue'
import ToolDock from './components/ToolDock.vue'
import { useEditor } from './composables/useEditor.js'
import { useProjects } from './composables/useProjects.js'
import { idbStorage } from './lib/storage.js'
import { loadTemplate } from './lib/templates.js'
import type { TemplateId } from './lib/templates.js'
import { hasSeenTour, markTourSeen } from './lib/tour.js'

const editor = useEditor(createDocument('Untitled'))
const projects = useProjects(idbStorage)
const showTemplates = ref(false)
const showTour = ref(false)
const templateLoading = ref(false)
const templateError = ref('')

const currentTag = computed(
  () =>
    FRAME_TAGS.find(
      (tag) =>
        editor.activeFrame.value >= tag.from &&
        editor.activeFrame.value <= tag.to
    )?.name ?? 'idle'
)

onMounted(async () => {
  await projects.refresh()
  const latest = projects.projects.value[0]
  if (latest) {
    const doc = await projects.open(latest.id)
    if (doc) {
      editor.replaceDocument(doc)
      if (!hasSeenTour()) showTour.value = true
      return
    }
  }

  showTemplates.value = true
})

function openTour(): void {
  showTour.value = true
}

function closeTour(): void {
  showTour.value = false
  markTourSeen()
}

function maybeStartTour(): void {
  if (!hasSeenTour()) showTour.value = true
}

function openTemplates(): void {
  templateError.value = ''
  showTemplates.value = true
}

async function ensureProject(): Promise<void> {
  if (projects.currentId.value) return
  await projects.create(editor.doc.value.name, editor.doc.value)
}

async function closeTemplates(): Promise<void> {
  showTemplates.value = false
  await ensureProject()
  maybeStartTour()
}

async function startBlank(): Promise<void> {
  templateError.value = ''

  if (!(await projects.flush(editor.doc.value))) {
    templateError.value =
      projects.error.value ?? 'Could not save the current project'
    return
  }

  const doc = createDocument('Untitled')
  if (!(await projects.create(doc.name, doc))) {
    templateError.value =
      projects.error.value ?? 'Could not create the project'
    return
  }

  showTemplates.value = false
  editor.replaceDocument(doc)
  maybeStartTour()
}

async function selectTemplate(id: TemplateId): Promise<void> {
  templateLoading.value = true
  templateError.value = ''

  try {
    const doc = await loadTemplate(id)

    if (!(await projects.flush(editor.doc.value))) {
      throw new Error(projects.error.value ?? 'Could not save the current project')
    }
    if (!(await projects.create(doc.name, doc))) {
      throw new Error(projects.error.value ?? 'Could not create the project')
    }

    editor.replaceDocument(doc)
    showTemplates.value = false
    maybeStartTour()
  } catch (cause) {
    templateError.value =
      cause instanceof Error ? cause.message : String(cause)
  } finally {
    templateLoading.value = false
  }
}

watch(
  () => editor.revision.value,
  () => {
    if (!projects.currentId.value) return
    projects.scheduleAutosave(editor.doc.value)
  }
)

function flushPending(): void {
  if (!projects.currentId.value) return
  void projects.flush(editor.doc.value)
}

function onVisibilityChange(): void {
  if (document.visibilityState === 'hidden') flushPending()
}

function onKeydown(event: KeyboardEvent): void {
  if (showTour.value || showTemplates.value) return
  const target = event.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
    return
  }

  const key = event.key.toLowerCase()

  if (event.ctrlKey || event.metaKey) {
    if (key === 'z') {
      event.preventDefault()
      if (event.shiftKey) editor.redo()
      else editor.undo()
      return
    }
    if (key === 'y') {
      event.preventDefault()
      editor.redo()
      return
    }
    if (key === 'a') {
      event.preventDefault()
      editor.selectAll()
      return
    }
    if (key === 'd') {
      event.preventDefault()
      editor.clearSelection()
      return
    }
    if (key === 'c') {
      event.preventDefault()
      if (!editor.copySelection()) editor.copyActiveCel()
      return
    }
    if (key === 'x') {
      event.preventDefault()
      editor.cutSelection()
      return
    }
    if (key === 'v') {
      event.preventDefault()
      if (!editor.pasteSelection()) editor.pasteActiveCel()
      return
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
    if (editor.selectionMask.value || editor.floatingSelection.value || event.altKey) {
      event.preventDefault()
      if (event.shiftKey) editor.shiftActiveFrame(dx, dy)
      else editor.shiftActiveLayer(dx, dy)
    }
    return
  }

  if (key === 'm') editor.setTool('marquee')
  else if (key === 'w') editor.setTool('wand')
  else if (key === 'v') editor.setTool('move')
  else if (key === 'b') editor.setTool('brush')
  else if (key === 'e') editor.setTool('eraser')
  else if (key === 'g') editor.setTool('fill')
  else if (key === 'i') editor.setTool('eyedropper')
  else if (key === 'l') editor.setTool('line')
  else if (key === 'u') editor.setTool('rect')
  else if (key === 'o') editor.setTool('ellipse')
  else if (key === 'd') editor.setTool('shading')
  else if (key === 'x') editor.swapColors()
  else if (event.key === '[') editor.setBrushSize(editor.brushSize.value - 1)
  else if (event.key === ']') editor.setBrushSize(editor.brushSize.value + 1)
  else if (event.key === ',') editor.stepFrame(-1)
  else if (event.key === '.') editor.stepFrame(1)
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  flushPending()
})
</script>

<template>
  <div class="app">
    <header class="topbar">
      <div class="brand">dudes <span>studio</span></div>
      <ProjectBar :editor="editor" :projects="projects" />
      <button type="button" class="templates-button" @click="openTemplates">
        Templates
      </button>
      <button type="button" class="tour-trigger" title="Краткий тур по редактору" @click="openTour">
        ? Тур
      </button>
      <div class="topbar-meta">
        {{ editor.activeLayer.value }} · {{ currentTag }} #{{ editor.activeFrame.value }} · 32×32
      </div>
    </header>

    <ContextBar :editor="editor" />

    <p v-if="projects.error.value" class="save-error">
      Autosave failed: {{ projects.error.value }}. Export a backup.
      <button type="button" @click="projects.clearError()">×</button>
    </p>

    <main class="studio-body">
      <ToolDock :editor="editor" />

      <section class="stage" data-tour="canvas">
        <PixelCanvas :editor="editor" />
      </section>

      <aside class="inspector">
        <AnimationPreview :editor="editor" />
        <PalettePanel :editor="editor" />
        <IssuesPanel :editor="editor" />
      </aside>
    </main>

    <TimelinePanel :editor="editor" />

    <TemplatePicker
      :open="showTemplates"
      :loading="templateLoading"
      :error="templateError"
      @select="selectTemplate"
      @blank="startBlank"
      @close="closeTemplates"
    />

    <EditorTour :open="showTour" @close="closeTour" />
  </div>
</template>
