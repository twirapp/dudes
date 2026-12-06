<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import {
  cloneDocument,
  createDocument,
  documentFromRecipe,
  FRAME_TAGS
} from '@twirapp/dudes-sprite'
import type { SpriteDocument, SpriteRecipe } from '@twirapp/dudes-sprite'
import IconX from '~icons/lucide/x'

import AnimationPreview from './components/AnimationPreview.vue'
import ContextBar from './components/ContextBar.vue'
import EditorTour from './components/EditorTour.vue'
import IssuesPanel from './components/IssuesPanel.vue'
import PalettePanel from './components/PalettePanel.vue'
import PixelCanvas from './components/PixelCanvas.vue'
import ProjectBar from './components/ProjectBar.vue'
import RecipeModal from './components/RecipeModal.vue'
import TemplatePicker from './components/TemplatePicker.vue'
import TimelinePanel from './components/TimelinePanel.vue'
import ToolDock from './components/ToolDock.vue'
import { useEditor } from './composables/useEditor.js'
import { useEditorShortcuts } from './composables/useEditorShortcuts.js'
import { usePanelLayout } from './composables/usePanelLayout.js'
import { useProjects } from './composables/useProjects.js'
import { idbStorage } from './lib/storage.js'
import { loadTemplate } from './lib/templates.js'
import type { TemplateId } from './lib/templates.js'
import { hasSeenTour, markTourSeen } from './lib/tour.js'

export interface DudesEditorProps {
  /** Embed inside a host layout (e.g. Twir dashboard) instead of standalone full-page mode. */
  embedded?: boolean
  /** Optional initial sprite document to open immediately. */
  initialDocument?: SpriteDocument | null
  /** Optional initial AI/JSON SpriteRecipe to build and open immediately. */
  initialRecipe?: SpriteRecipe | null
  /** Enable local IndexedDB multi-project autosave (defaults to `!embedded`). */
  persistProjects?: boolean
  /** Show the Templates picker button. */
  showTemplates?: boolean
  /** Show the interactive Tour button / onboarding. */
  showTour?: boolean
  /** Show the AI / JSON recipe modal button. */
  showAiRecipe?: boolean
  /** Optional host save button label (emits `save` with doc, recipe, and zipBytes). */
  saveLabel?: string
  /** Base URL where `templates/{dude,cat,devil}.{zip,png}` are served when embedded. */
  templatesBaseUrl?: string
}

const props = withDefaults(defineProps<DudesEditorProps>(), {
  embedded: false,
  initialDocument: null,
  initialRecipe: null,
  persistProjects: undefined,
  showTemplates: true,
  showTour: true,
  showAiRecipe: true,
  saveLabel: undefined,
  templatesBaseUrl: undefined
})

const emit = defineEmits<{
  save: [payload: { doc: SpriteDocument; recipe: SpriteRecipe; zipBytes: Uint8Array }]
  exportZip: [payload: { doc: SpriteDocument; zipBytes: Uint8Array }]
  change: [doc: SpriteDocument]
}>()

const useLocalProjects = computed(() =>
  props.persistProjects !== undefined ? props.persistProjects : !props.embedded
)

function buildInitialDoc(): SpriteDocument {
  if (props.initialDocument) return cloneDocument(props.initialDocument)
  if (props.initialRecipe) return documentFromRecipe(props.initialRecipe)
  return createDocument('Untitled')
}

const editor = useEditor(buildInitialDoc())
const projects = useProjects(idbStorage)
const layout = usePanelLayout()

const showTemplatesModal = ref(false)
const showTourModal = ref(false)
const showRecipeModal = ref(false)
const templateLoading = ref(false)
const templateError = ref('')

useEditorShortcuts({
  editor,
  isBlocked: () =>
    showTourModal.value || showTemplatesModal.value || showRecipeModal.value,
  onEscapeBlocked: () => {
    if (showRecipeModal.value) showRecipeModal.value = false
  }
})

const currentTag = computed(
  () =>
    FRAME_TAGS.find(
      (tag) =>
        editor.activeFrame.value >= tag.from &&
        editor.activeFrame.value <= tag.to
    )?.name ?? 'idle'
)

watch(
  () => props.initialDocument,
  (next) => {
    if (next) editor.replaceDocument(cloneDocument(next))
  }
)

watch(
  () => props.initialRecipe,
  (next) => {
    if (next) editor.replaceDocument(documentFromRecipe(next))
  }
)

function openTour(): void {
  showTourModal.value = true
}

function closeTour(): void {
  showTourModal.value = false
  markTourSeen()
}

function maybeStartTour(): void {
  if (props.showTour && !hasSeenTour()) showTourModal.value = true
}

function openTemplates(): void {
  templateError.value = ''
  showTemplatesModal.value = true
}

async function ensureProject(): Promise<void> {
  if (!useLocalProjects.value || projects.currentId.value) return
  await projects.create(editor.doc.value.name, editor.doc.value)
}

async function closeTemplates(): Promise<void> {
  showTemplatesModal.value = false
  await ensureProject()
  maybeStartTour()
}

async function startBlank(): Promise<void> {
  templateError.value = ''

  if (useLocalProjects.value) {
    if (!(await projects.flush(editor.doc.value))) {
      templateError.value =
        projects.error.value ?? 'Could not save the current project'
      return
    }
  }

  const doc = createDocument('Untitled')
  if (useLocalProjects.value) {
    if (!(await projects.create(doc.name, doc))) {
      templateError.value =
        projects.error.value ?? 'Could not create the project'
      return
    }
  }

  showTemplatesModal.value = false
  editor.replaceDocument(doc)
  maybeStartTour()
}

async function selectTemplate(id: TemplateId): Promise<void> {
  templateLoading.value = true
  templateError.value = ''

  try {
    const doc = await loadTemplate(id, props.templatesBaseUrl)

    if (useLocalProjects.value) {
      if (!(await projects.flush(editor.doc.value))) {
        throw new Error(projects.error.value ?? 'Could not save the current project')
      }
      if (!(await projects.create(doc.name, doc))) {
        throw new Error(projects.error.value ?? 'Could not create the project')
      }
    }

    editor.replaceDocument(doc)
    showTemplatesModal.value = false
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
    emit('change', editor.doc.value)
    if (!useLocalProjects.value || !projects.currentId.value) return
    projects.scheduleAutosave(editor.doc.value)
  }
)

function flushPending(): void {
  if (!useLocalProjects.value || !projects.currentId.value) return
  void projects.flush(editor.doc.value)
}

function onVisibilityChange(): void {
  if (document.visibilityState === 'hidden') flushPending()
}

onMounted(async () => {
  document.addEventListener('visibilitychange', onVisibilityChange)

  if (props.initialDocument || props.initialRecipe) {
    maybeStartTour()
    return
  }

  if (useLocalProjects.value) {
    await projects.refresh()
    const latest = projects.projects.value[0]
    if (latest) {
      const doc = await projects.open(latest.id)
      if (doc) {
        editor.replaceDocument(doc)
        maybeStartTour()
        return
      }
    }
  }

  if (props.showTemplates) showTemplatesModal.value = true
  else maybeStartTour()
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  flushPending()
})

defineExpose({
  editor,
  loadDocument(doc: SpriteDocument) {
    editor.replaceDocument(cloneDocument(doc))
  },
  applyRecipe(recipe: SpriteRecipe, mode: 'overlay' | 'replace' = 'replace') {
    editor.applySpriteRecipe(recipe, mode)
  },
  getDocument(): SpriteDocument {
    return cloneDocument(editor.doc.value)
  },
  getRecipe(): SpriteRecipe {
    return editor.exportRecipe()
  }
})
</script>

<template>
  <div
    class="app dudes-editor"
    :class="{
      'is-embedded': props.embedded,
      'is-resizing-col': layout.resizingPanel.value === 'inspector',
      'is-resizing-row': layout.resizingPanel.value === 'timeline'
    }"
  >
    <header class="topbar">
      <div v-if="!props.embedded" class="brand">dudes <span>studio</span></div>
      <ProjectBar
        :editor="editor"
        :projects="useLocalProjects ? projects : undefined"
        :save-label="props.saveLabel"
        @save="emit('save', $event)"
        @export-zip="emit('exportZip', $event)"
      />
      <button
        v-if="props.showTemplates"
        type="button"
        class="templates-button"
        @click="openTemplates"
      >
        Templates
      </button>
      <button
        v-if="props.showAiRecipe"
        type="button"
        class="templates-button"
        title="Промпт для AI и вставка JSON-рецепта спрайта"
        @click="showRecipeModal = true"
      >
        AI / JSON
      </button>
      <button
        v-if="props.showTour"
        type="button"
        class="tour-trigger"
        title="Краткий тур по редактору"
        @click="openTour"
      >
        ? Тур
      </button>
      <div class="topbar-meta">
        {{ editor.activeLayer.value }} · {{ currentTag }} #{{ editor.activeFrame.value }} · 32×32
      </div>
    </header>

    <ContextBar :editor="editor" />

    <p v-if="useLocalProjects && projects.error.value" class="save-error">
      Autosave failed: {{ projects.error.value }}. Export a backup.
      <button type="button" aria-label="Dismiss" @click="projects.clearError()">
        <IconX class="ico" aria-hidden="true" />
      </button>
    </p>

    <main class="studio-body">
      <ToolDock :editor="editor" />

      <section class="stage">
        <PixelCanvas :editor="editor" />
      </section>

      <div
        class="splitter splitter-vertical"
        :class="{ dragging: layout.resizingPanel.value === 'inspector' }"
        role="separator"
        aria-orientation="vertical"
        aria-label="Ширина правой панели"
        :aria-valuenow="layout.inspectorWidth.value"
        :aria-valuemin="layout.MIN_INSPECTOR_WIDTH"
        :aria-valuemax="layout.MAX_INSPECTOR_WIDTH"
        tabindex="0"
        title="Потяни, чтобы изменить ширину панели (двойной клик — сбросить)"
        @pointerdown="layout.startInspectorResize"
        @dblclick="layout.resetInspectorWidth"
        @keydown="layout.onInspectorSplitterKeydown"
      />

      <aside class="inspector" :style="{ width: `${layout.inspectorWidth.value}px` }">
        <AnimationPreview :editor="editor" />
        <PalettePanel :editor="editor" />
        <IssuesPanel :editor="editor" />
      </aside>
    </main>

    <div
      class="splitter splitter-horizontal"
      :class="{ dragging: layout.resizingPanel.value === 'timeline' }"
      role="separator"
      aria-orientation="horizontal"
      aria-label="Высота таймлайна"
      :aria-valuenow="layout.timelineHeight.value"
      :aria-valuemin="layout.MIN_TIMELINE_HEIGHT"
      :aria-valuemax="layout.MAX_TIMELINE_HEIGHT"
      tabindex="0"
      title="Потяни, чтобы изменить высоту таймлайна (двойной клик — сбросить)"
      @pointerdown="layout.startTimelineResize"
      @dblclick="layout.resetTimelineHeight"
      @keydown="layout.onTimelineSplitterKeydown"
    />

    <TimelinePanel
      :editor="editor"
      :collapsed="layout.timelineCollapsed.value"
      :style="
        layout.timelineCollapsed.value
          ? undefined
          : { height: `${layout.timelineHeight.value}px` }
      "
      @toggle-collapse="layout.toggleTimelineCollapse"
    />

    <TemplatePicker
      v-if="props.showTemplates"
      :open="showTemplatesModal"
      :loading="templateLoading"
      :error="templateError"
      :templates-base-url="props.templatesBaseUrl"
      @select="selectTemplate"
      @blank="startBlank"
      @close="closeTemplates"
    />

    <RecipeModal
      v-if="props.showAiRecipe"
      :open="showRecipeModal"
      :editor="editor"
      @close="showRecipeModal = false"
    />

    <EditorTour
      v-if="props.showTour"
      :open="showTourModal"
      @close="closeTour"
    />
  </div>
</template>
