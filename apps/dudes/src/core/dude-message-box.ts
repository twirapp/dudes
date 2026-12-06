import { gsap } from 'gsap'
import { CanvasTextMetrics, Container, Graphics, Text } from 'pixi.js'

import {
  ANIMATION_TIME,
  ARROW_HALF_WIDTH,
  ARROW_HEIGHT,
  DELTA_TIME
} from '../constants.js'
import type { DudesTypes } from '../types.js'
import type { DudeSettings } from './dude-settings.js'

export class DudeMessageBox {
  readonly view = new Container()

  private container = new Container()
  private box?: Graphics
  private text?: Text
  private showAnimation: gsap.core.Timeline
  private hideAnimation?: gsap.core.Tween

  private currentAnimationTime = 0
  private currentShowTime = 0
  private messageQueue: string[] = []

  constructor(
    private readonly settings: DudeSettings,
    private readonly styles?: DudesTypes.IndividualMessageBoxStyles
  ) {
    this.view.zIndex = 3
    this.view.addChild(this.container)

    const timeline = gsap.timeline({
      paused: true
    })

    timeline.to(this.container, {
      duration: 0.5,
      alpha: 1,
      ease: 'sine.in'
    })

    timeline.to(this.container, {
      duration: 1.5,
      y: -20,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut'
    })

    this.showAnimation = timeline
  }

  private mergeStyles(): DudesTypes.MessageBoxStyles {
    return this.styles
      ? { ...this.settings.settings.message, ...this.styles }
      : this.settings.settings.message
  }

  update(): void {
    if (this.currentAnimationTime >= 0) {
      this.currentAnimationTime -= DELTA_TIME
    }

    if (this.currentShowTime <= 0) {
      if (
        this.container.children.length > 0 &&
        !this.hideAnimation?.isActive()
      ) {
        this.showNextMessage()
      }

      this.showMessage()
    } else {
      this.currentShowTime -= DELTA_TIME
    }
  }

  add(message: string): void {
    if (!message.length || !this.settings.settings.message.enabled) return
    this.messageQueue.push(message.trim())
  }

  destroy(): void {
    this.showAnimation?.kill()
    this.hideAnimation?.kill()
  }

  private setText(text: string): void {
    if (!this.text) return

    const metrics = CanvasTextMetrics.measureText(text, this.text.style)

    this.text.text =
      metrics.lines.length > 4
        ? metrics.lines.slice(0, 4).join(' ').slice(0, -3) + '...'
        : text
  }

  private showMessage(): void {
    if (this.messageQueue.length !== 1 || this.showAnimation.isActive()) return

    const message = this.messageQueue.shift()
    if (message) {
      this.show(message)
      this.showAnimation.play(0)
    }

    this.container.alpha = 0
    this.currentShowTime = this.settings.settings.message.showTime
    this.currentAnimationTime = ANIMATION_TIME
  }

  private showNextMessage(): void {
    if (this.messageQueue.length > 0 && this.text) {
      const message = this.messageQueue.shift()
      if (message) {
        this.container.removeChildren()
        this.show(message)
        this.currentShowTime = this.settings.settings.message.showTime
        this.currentAnimationTime = ANIMATION_TIME
      }
    } else {
      this.hideAnimation = gsap.to(this.container, {
        alpha: 0,
        duration: 0.5,
        ease: 'sine.out',
        onComplete: () => {
          this.hideAnimation?.kill()
          this.showAnimation.pause()
          this.container.removeChildren()
        }
      })
    }
  }

  private show(message: string): void {
    const styles = this.mergeStyles()

    this.text = new Text({
      text: '',
      style: {
        ...styles,
        align: 'left',
        breakWords: true,
        wordWrap: true,
        wordWrapWidth: 200
      }
    })

    this.text.anchor.set(0.5, 1)
    this.text.position.set(0, -styles.padding)
    this.setText(message)

    const metrics = CanvasTextMetrics.measureText(this.text.text, this.text.style)
    const textWidth = metrics.width
    const textHeight = metrics.height

    this.box = new Graphics()

    const arrowX = this.box.x + this.box.width / 2
    const arrowY = this.box.y + this.box.height

    const isShortMessage = message.length < 6
    const paddingLeft = isShortMessage
      ? styles.padding + ARROW_HALF_WIDTH
      : styles.padding
    const paddingRight = isShortMessage
      ? styles.padding + ARROW_HALF_WIDTH
      : styles.padding

    this.box
      .poly([
        0,
        0,
        arrowX,
        arrowY + ARROW_HEIGHT,
        arrowX + ARROW_HALF_WIDTH,
        arrowY
      ])
      .roundRect(
        this.text.x - paddingLeft - textWidth * this.text.anchor.x,
        this.text.y - styles.padding - textHeight * this.text.anchor.y,
        textWidth + paddingRight * 2,
        textHeight + styles.padding * 2,
        styles.borderRadius
      )
      .fill({ color: styles.boxColor })

    this.container.addChild(this.box, this.text)
  }
}
