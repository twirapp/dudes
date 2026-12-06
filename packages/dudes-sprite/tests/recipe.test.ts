import { describe, expect, it } from 'vitest'

import {
  applyRecipe,
  createDocument,
  documentFromRecipe,
  documentToRecipe,
  getPixel,
  parseHexColor,
  parseRecipe,
  SPRITE_RECIPE_GUIDE,
  TRANSPARENT,
  validateDocument
} from '../src/index.js'

describe('SpriteRecipe', () => {
  it('parses fenced JSON and builds a valid document from primitives and grid ops', () => {
    const raw = [
      '```json',
      JSON.stringify({
        version: 1,
        name: 'Knight',
        colors: { body: '#A0A0A0' },
        palette: {
          K: '#000000',
          G: '#969696',
          R: '#E11D48',
          _: 'transparent'
        },
        ops: [
          {
            op: 'rect',
            layer: 'body',
            frame: 0,
            x: 10,
            y: 10,
            width: 12,
            height: 14,
            color: 'G',
            filled: true
          },
          {
            op: 'grid',
            layer: 'hat',
            frame: 0,
            x: 12,
            y: 6,
            rows: ['..RR..', '.RRRR.', 'RRRRRR']
          },
          {
            op: 'pixel',
            layer: 'eyes',
            frame: 0,
            x: 14,
            y: 14,
            color: 'K'
          },
          { op: 'copy_frame', from: 0, to: 1 },
          { op: 'shift_frame', frame: 1, dx: 0, dy: 1 },
          { op: 'mirror_frame', frame: 1, axis: 'horizontal', layer: 'eyes' },
          { op: 'pixel', layer: 'body', frame: 0, x: 10, y: 10, color: '_' }
        ]
      }),
      '```'
    ].join('\n')

    const recipe = parseRecipe(raw)
    const doc = documentFromRecipe(recipe)

    expect(doc.name).toBe('Knight')
    expect(doc.colors.body).toBe('#A0A0A0')
    expect(getPixel(doc, 'body', 0, 10, 10)).toBe(TRANSPARENT)
    expect(getPixel(doc, 'body', 0, 11, 10)).toBe(parseHexColor('#969696'))
    expect(getPixel(doc, 'hat', 0, 14, 6)).toBe(parseHexColor('#E11D48'))
    // frame 1 shifted down by 1, eyes mirrored horizontally (x=14 -> x=17)
    expect(getPixel(doc, 'eyes', 1, 17, 15)).toBe(parseHexColor('#000000'))
    expect(validateDocument(doc)).toEqual([])
  })

  it('round-trips a document through documentToRecipe and back without pixel loss', () => {
    const doc = createDocument('RoundTrip')
    applyRecipe(doc, {
      version: 1,
      palette: { K: '#111111', W: '#FFFFFF', B: '#38BDF8' },
      ops: [
        { op: 'rect', layer: 'body', frame: 0, x: 8, y: 8, width: 10, height: 10, color: 'W' },
        { op: 'copy_frame', from: 0, to: 1, layer: 'body' },
        { op: 'ellipse', layer: 'cosmetics', frame: 2, x: 4, y: 4, width: 6, height: 6, color: 'B' },
        { op: 'line', layer: 'mouth', frame: 0, x0: 11, y0: 14, x1: 14, y1: 14, color: 'K' }
      ]
    })

    const exported = documentToRecipe(doc)
    // Frame 1 body should deduplicate to copy_frame
    expect(exported.ops.some((op) => op.op === 'copy_frame' && op.layer === 'body' && op.to === 1)).toBe(true)

    const reparsed = parseRecipe(JSON.stringify(exported))
    const rebuilt = documentFromRecipe(reparsed)

    for (const layer of ['body', 'eyes', 'mouth', 'hat', 'cosmetics'] as const) {
      for (let frame = 0; frame < 9; frame++) {
        expect(rebuilt.layers[layer][frame]).toEqual(doc.layers[layer][frame])
      }
    }
  })

  it('rejects invalid recipe versions, unknown symbols, and out-of-range frames', () => {
    expect(() => parseRecipe({ version: 2, ops: [] })).toThrow(/unsupported recipe version/)
    expect(() =>
      parseRecipe({
        version: 1,
        ops: [{ op: 'grid', layer: 'body', frame: 0, rows: ['X'] }]
      })
    ).toThrow(/unknown palette symbol/)
    expect(() =>
      parseRecipe({
        version: 1,
        ops: [{ op: 'clear_frame', frame: 99 }]
      })
    ).toThrow()
  })

  it('parses, applies, round-trips, and validates custom colliders', () => {
    const custom = { x: 7, y: 4, width: 25, height: 21 }
    const parsed = parseRecipe({
      version: 1,
      name: 'Nyan',
      collider: custom,
      palette: { G: '#969696' },
      ops: [{ op: 'pixel', layer: 'body', frame: 0, x: 10, y: 10, color: 'G' }]
    })

    const doc = documentFromRecipe(parsed)
    expect(doc.collider).toEqual(custom)

    const serialized = documentToRecipe(doc)
    expect(serialized.collider).toEqual(custom)

    const defaultDoc = createDocument('Standard')
    expect(documentToRecipe(defaultDoc).collider).toBeUndefined()

    expect(() =>
      parseRecipe({
        version: 1,
        collider: { x: 20, y: 4, width: 20, height: 10 },
        ops: []
      })
    ).toThrow(/recipe\.collider must fit inside/)
  })

  it('exports a non-empty AI guide', () => {
    expect(SPRITE_RECIPE_GUIDE).toContain('"version": 1')
    expect(SPRITE_RECIPE_GUIDE).toContain('grayscale')
  })
})
