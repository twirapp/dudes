import { Text } from 'pixi.js'

import { SPRITE_SIZE } from '../constants.js'
import type { DudesTypes } from '../types.js'
import type { DudeSettings } from './dude-settings.js'

export class DudeNameBox {
  readonly view: Text

  constructor(
    name: string,
    private readonly settings: DudeSettings,
    private readonly styles?: DudesTypes.IndividualNameBoxStyles
  ) {
    this.view = new Text({ text: name })
    this.view.anchor.set(0.5, 1)
    this.view.zIndex = 100
  }

  update(scale: number): void {
    this.view.visible = this.settings.settings.name.enabled
    this.view.position.y = -((SPRITE_SIZE * scale) / 2)

    const styles = this.styles
      ? { ...this.settings.settings.name, ...this.styles }
      : this.settings.settings.name

    this.updateParams(styles)
  }

  private updateParams(styles: Record<string, any>): void {
    const {
      enabled: _enabled,
      fillGradientStops,
      fillGradientType: _fillGradientType,
      strokeThickness,
      dropShadow,
      dropShadowAlpha,
      dropShadowAngle,
      dropShadowBlur,
      dropShadowDistance,
      dropShadowColor,
      lineJoin,
      stroke,
      ...textStyle
    } = styles

    if (Array.isArray(textStyle.fill) && Array.isArray(fillGradientStops)) {
      textStyle.fillGradientStops = fillGradientStops
    }

    if (strokeThickness != null) {
      textStyle.stroke = {
        color: stroke,
        width: strokeThickness,
        join: lineJoin
      }
    } else if (stroke) {
      textStyle.stroke = stroke
    }

    textStyle.dropShadow = dropShadow
      ? {
          alpha: dropShadowAlpha,
          angle: dropShadowAngle,
          blur: dropShadowBlur,
          color: dropShadowColor,
          distance: dropShadowDistance
        }
      : null

    this.view.style = {
      ...textStyle,
      align: 'center'
    }
  }
}
