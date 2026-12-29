import type { Controller } from '@hotwired/stimulus'
import { StimulusUse, type StimulusUseOptions } from '../stimulus-use'
import type { HoverComposableController } from './hover-controller'

export interface HoverOptions extends StimulusUseOptions {
  element?: Element
}

export class UseHover extends StimulusUse {
  controller: HoverComposableController

  constructor(controller: HoverComposableController, options: HoverOptions = {}) {
    super(controller, options)
    this.controller = controller
    this.enhanceController()
    this.observe()
  }

  observe = () => {
    this.targetElement.addEventListener('mouseenter', this.onEnter)
    this.targetElement.addEventListener('mouseleave', this.onLeave)
  }

  unobserve = () => {
    this.targetElement.removeEventListener('mouseenter', this.onEnter)
    this.targetElement.removeEventListener('mouseleave', this.onLeave)
  }

  private onEnter = (event: Event) => {
    this.call('mouseEnter', event)
    this.log('mouseEnter', { hover: true })

    this.dispatch('mouseEnter', { hover: false })
  }

  private onLeave = (event: Event) => {
    this.call('mouseLeave', event)
    this.log('mouseLeave', { hover: false })

    this.dispatch('mouseLeave', { hover: false })
  }

  private enhanceController() {
    const controllerDisconnect = this.controller.disconnect.bind(this.controller)

    const disconnect = () => {
      this.unobserve()
      controllerDisconnect()
    }

    Object.assign(this.controller, { disconnect })
  }
}

export const useHover = (composableController: Controller, options: HoverOptions = {}) => {
  const controller = composableController as HoverComposableController
  const observer = new UseHover(controller, options)
  return [observer.observe, observer.unobserve] as const
}
