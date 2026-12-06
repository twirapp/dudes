import { beforeEach, expect, it } from 'vitest'

import {
  createDocument,
  getPixel,
  layerToStrip,
  parseHexColor,
  setPixel
} from '@twirapp/dudes-sprite'

import { useEditor } from '../src/composables/useEditor.js'

let editor: ReturnType<typeof useEditor>

beforeEach(() => {
  editor = useEditor(createDocument('T'))
})

it('starts on body, frame 0 and paints', () => {
  expect(editor.activeLayer.value).toBe('body')
  expect(editor.activeFrame.value).toBe(0)

  editor.setTool('brush')
  editor.beginStroke()
  editor.paint(2, 3)
  editor.endStroke()

  expect(getPixel(editor.doc.value, 'body', 0, 2, 3)).toBe(
    parseHexColor(editor.palette.value[0])
  )
})

it('eraser writes transparent pixels', () => {
  editor.setTool('brush')
  editor.beginStroke()
  editor.paint(1, 1)
  editor.endStroke()

  editor.setTool('eraser')
  editor.beginStroke()
  editor.paint(1, 1)
  editor.endStroke()

  expect(getPixel(editor.doc.value, 'body', 0, 1, 1)).toBe(0)
})

it('fill paints the whole active layer frame', () => {
  editor.setTool('fill')
  editor.beginStroke()
  editor.paint(0, 0)
  editor.endStroke()

  expect(getPixel(editor.doc.value, 'body', 0, 31, 31)).not.toBe(0)
  expect(getPixel(editor.doc.value, 'eyes', 0, 31, 31)).toBe(0)
})

it('picks the color from the active layer', () => {
  setPixel(editor.doc.value, 'eyes', 0, 5, 5, parseHexColor('#123456'))
  editor.setLayer('eyes')
  editor.setTool('eyedropper')
  editor.paint(5, 5)

  expect(editor.palette.value[0]).toBe('#123456')
})

it('saveFrameAndNext copies the frame and advances', () => {
  editor.setTool('brush')
  editor.beginStroke()
  editor.paint(4, 4)
  editor.endStroke()

  expect(editor.saveFrameAndNext()).toBe(true)
  expect(editor.activeFrame.value).toBe(1)
  expect(getPixel(editor.doc.value, 'body', 1, 4, 4)).toBe(
    parseHexColor(editor.palette.value[0])
  )
})

it('does not wrap past the last frame', () => {
  editor.setFrame(8)
  expect(editor.saveFrameAndNext()).toBe(false)
  expect(editor.activeFrame.value).toBe(8)
})

it('undoes and redoes a stroke as one step', () => {
  editor.setTool('brush')
  editor.beginStroke()
  editor.paint(1, 1)
  editor.paint(2, 1)
  editor.endStroke()

  expect(editor.canUndo.value).toBe(true)

  editor.undo()
  expect(getPixel(editor.doc.value, 'body', 0, 1, 1)).toBe(0)
  expect(getPixel(editor.doc.value, 'body', 0, 2, 1)).toBe(0)
  expect(editor.canUndo.value).toBe(false)
  expect(editor.canRedo.value).toBe(true)

  editor.redo()
  expect(getPixel(editor.doc.value, 'body', 0, 2, 1)).not.toBe(0)
  expect(editor.canRedo.value).toBe(false)
})

it('resets history when replacing the document', () => {
  editor.setTool('brush')
  editor.beginStroke()
  editor.paint(1, 1)
  editor.endStroke()

  const next = createDocument('Next')
  editor.replaceDocument(next)

  expect(editor.doc.value.name).toBe('Next')
  expect(editor.canUndo.value).toBe(false)
  expect(editor.canRedo.value).toBe(false)

  editor.undo()
  expect(editor.doc.value.name).toBe('Next')
  expect(getPixel(editor.doc.value, 'body', 0, 1, 1)).toBe(0)
})

it('does not record history for the eyedropper', () => {
  setPixel(editor.doc.value, 'eyes', 0, 5, 5, parseHexColor('#123456'))
  editor.setLayer('eyes')
  editor.setTool('eyedropper')
  editor.beginStroke()
  editor.paint(5, 5)
  editor.endStroke()

  expect(editor.canUndo.value).toBe(false)
  expect(editor.palette.value[0]).toBe('#123456')
})

it('marks a colored body as an error', () => {
  editor.palette.value = ['#FF0000']
  editor.setTool('brush')
  editor.beginStroke()
  editor.paint(1, 1)
  editor.endStroke()

  expect(editor.issues.value).toContainEqual(
    expect.objectContaining({ code: 'body-not-grayscale' })
  )
})

it('draws line, rect, and ellipse shapes with undo support', () => {
  editor.setColor('#FFFFFF')
  editor.shapeFilled.value = false
  editor.paintShape('rect', 2, 2, 5, 5)

  expect(getPixel(editor.doc.value, 'body', 0, 2, 2)).toBe(parseHexColor('#FFFFFF'))
  expect(getPixel(editor.doc.value, 'body', 0, 3, 3)).toBe(0)

  editor.undo()
  expect(getPixel(editor.doc.value, 'body', 0, 2, 2)).toBe(0)
})

it('supports quick erase, layer visibility, and layer tint color', () => {
  editor.setColor('#FFFFFF')
  editor.beginStroke()
  editor.paint(4, 4)
  editor.endStroke()

  editor.beginStroke()
  editor.erase(4, 4)
  editor.endStroke()
  expect(getPixel(editor.doc.value, 'body', 0, 4, 4)).toBe(0)

  editor.toggleLayerVisibility('eyes')
  expect(editor.visibleLayers.value.eyes).toBe(false)

  editor.setLayerColor('body', '#336699')
  expect(editor.doc.value.colors.body).toBe('#336699')
  editor.undo()
  expect(editor.doc.value.colors.body).toBe('#969696')
})

it('shifts, mirrors, copies, pastes, clears, and imports a layer strip', () => {
  editor.setColor('#FFFFFF')
  editor.beginStroke()
  editor.paint(1, 1)
  editor.endStroke()

  editor.shiftActiveFrame(1, 2)
  expect(getPixel(editor.doc.value, 'body', 0, 2, 3)).toBe(parseHexColor('#FFFFFF'))
  expect(getPixel(editor.doc.value, 'body', 0, 1, 1)).toBe(0)

  editor.mirrorActiveFrame('horizontal')
  expect(getPixel(editor.doc.value, 'body', 0, 29, 3)).toBe(parseHexColor('#FFFFFF'))

  editor.copyActiveFrame()
  editor.setFrame(4)
  expect(editor.pasteActiveFrame()).toBe(true)
  expect(getPixel(editor.doc.value, 'body', 4, 29, 3)).toBe(parseHexColor('#FFFFFF'))

  editor.clearActiveLayerFrame()
  expect(getPixel(editor.doc.value, 'body', 4, 29, 3)).toBe(0)

  const sourceDoc = createDocument('Source')
  setPixel(sourceDoc, 'hat', 2, 7, 8, parseHexColor('#FF0000'))
  editor.setLayer('hat')
  editor.importActiveLayerStrip(layerToStrip(sourceDoc, 'hat'))
  expect(getPixel(editor.doc.value, 'hat', 2, 7, 8)).toBe(parseHexColor('#FF0000'))
})

it('supports marquee selection, lift/move/commit, cut/paste, and lock guard', () => {
  editor.setColor('#FFFFFF')
  editor.beginStroke()
  editor.paint(2, 2)
  editor.endStroke()

  editor.selectRect(1, 1, 3, 3)
  expect(editor.selectionBounds.value).toEqual({ x: 1, y: 1, width: 3, height: 3 })

  expect(editor.liftSelection()).toBe(true)
  editor.moveFloatingSelection(4, 5)
  editor.commitFloatingSelection()

  expect(getPixel(editor.doc.value, 'body', 0, 2, 2)).toBe(0)
  expect(getPixel(editor.doc.value, 'body', 0, 6, 7)).toBe(parseHexColor('#FFFFFF'))

  expect(editor.cutSelection()).toBe(true)
  expect(getPixel(editor.doc.value, 'body', 0, 6, 7)).toBe(0)
  expect(editor.pasteSelection()).toBe(true)
  editor.commitFloatingSelection()
  expect(getPixel(editor.doc.value, 'body', 0, 6, 7)).toBe(parseHexColor('#FFFFFF'))

  editor.toggleLayerLock('body')
  editor.beginStroke()
  editor.paint(0, 0)
  editor.endStroke()
  expect(getPixel(editor.doc.value, 'body', 0, 0, 0)).toBe(0)
})

it('supports symmetry, shading, cel ops, and grayscale auto-fix', () => {
  editor.symmetryX.value = true
  editor.setColor('#808080')
  editor.beginStroke()
  editor.paint(2, 4)
  editor.endStroke()
  expect(getPixel(editor.doc.value, 'body', 0, 29, 4)).toBe(parseHexColor('#808080'))

  editor.symmetryX.value = false
  editor.setTool('shading')
  editor.shadingStep.value = 16
  editor.beginStroke('primary')
  editor.paint(2, 4)
  editor.endStroke()
  expect(getPixel(editor.doc.value, 'body', 0, 2, 4)).toBe(parseHexColor('#909090'))

  expect(editor.duplicateCelToNext()).toBe(true)
  expect(editor.activeFrame.value).toBe(1)
  expect(getPixel(editor.doc.value, 'body', 1, 2, 4)).toBe(parseHexColor('#909090'))

  setPixel(editor.doc.value, 'body', 0, 10, 10, parseHexColor('#FF0000'))
  editor.fixBodyGrayscale()
  expect(
    editor.issues.value.some((i) => i.code === 'body-not-grayscale')
  ).toBe(false)
})

it('applies SpriteRecipe in replace and overlay modes with undo support', () => {
  editor.setColor('#FFFFFF')
  editor.beginStroke()
  editor.paint(1, 1)
  editor.endStroke()

  editor.applySpriteRecipe(
    {
      version: 1,
      name: 'Crown',
      palette: { Y: '#FACC15' },
      ops: [{ op: 'pixel', layer: 'hat', frame: 0, x: 15, y: 5, color: 'Y' }]
    },
    'overlay'
  )

  expect(editor.doc.value.name).toBe('Crown')
  expect(getPixel(editor.doc.value, 'body', 0, 1, 1)).toBe(parseHexColor('#FFFFFF'))
  expect(getPixel(editor.doc.value, 'hat', 0, 15, 5)).toBe(parseHexColor('#FACC15'))

  const exported = editor.exportRecipe()
  expect(exported.version).toBe(1)
  expect(exported.ops.length).toBeGreaterThanOrEqual(2)

  editor.undo()
  expect(getPixel(editor.doc.value, 'hat', 0, 15, 5)).toBe(0)

  editor.applySpriteRecipe(
    {
      version: 1,
      name: 'Fresh',
      palette: { G: '#969696' },
      ops: [{ op: 'rect', layer: 'body', frame: 0, x: 10, y: 10, width: 4, height: 4, color: 'G' }]
    },
    'replace'
  )
  expect(getPixel(editor.doc.value, 'body', 0, 1, 1)).toBe(0)
  expect(getPixel(editor.doc.value, 'body', 0, 10, 10)).toBe(parseHexColor('#969696'))
})
