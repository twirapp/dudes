import { COLLIDER, FRAME_TAGS, LAYERS } from '../constants.js'

export const SPRITE_RECIPE_GUIDE = [
  'Format: Twir Dudes sprite — 32×32 px canvas (x: 0..31, y: 0..31, origin top-left), 9 frames, 5 layers.',
  `Collider box: x=${COLLIDER.x}..${COLLIDER.x + COLLIDER.width - 1}, y=${COLLIDER.y}..${COLLIDER.y + COLLIDER.height - 1} (feet sit around y=${COLLIDER.y + COLLIDER.height - 1}).`,
  `Layers bottom-to-top: ${LAYERS.join(', ')}.`,
  `Frames: ${FRAME_TAGS.map((t) => `${t.name} ${t.from === t.to ? t.from : `${t.from}–${t.to}`}`).join(', ')}.`,
  'Rules:',
  '- Layer "body" MUST use grayscale colors only (R=G=B, e.g. #000000, #969696, #D6D6D6, #FFFFFF) so the overlay can tint it per viewer.',
  '- Other layers (eyes, mouth, hat, cosmetics) may use any #RRGGBB colors.',
  '- Use opaque pixels (#RRGGBB) or "transparent" to erase; avoid partial alpha.',
  '- Draw frame 0 first, then use copy_frame + shift_frame/grid edits for frames 1..8.',
  '- Optional "collider": { "x", "y", "width", "height" } (inside 32×32) overrides the default physics box when the sprite is wider/taller than normal.',
  '',
  'Return ONLY valid JSON matching SpriteRecipe v1:',
  '{',
  '  "version": 1,',
  '  "name": "My Dude",',
  '  "palette": { "K": "#000000", "G": "#969696", "W": "#FFFFFF", "R": "#E11D48" },',
  '  "ops": [',
  '    { "op": "rect", "layer": "body", "frame": 0, "x": 10, "y": 10, "width": 12, "height": 14, "color": "G", "filled": true },',
  '    { "op": "grid", "layer": "hat", "frame": 0, "x": 10, "y": 4, "rows": ["..RRRR..", ".RRRRRR.", "RRRRRRRR"] },',
  '    { "op": "copy_frame", "from": 0, "to": 1 },',
  '    { "op": "shift_frame", "frame": 1, "dx": 0, "dy": 1 }',
  '  ]',
  '}',
  '',
  'Supported ops: pixel, line, rect, ellipse, fill, grid ("." or space skips pixel), copy_frame, shift_frame, mirror_frame, clear_frame, desaturate_layer.'
].join('\n')
