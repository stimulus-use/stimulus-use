import { Controller, Context } from '@hotwired/stimulus'
import { useTransition, TransitionOptions } from './use-transition'

export class TransitionComposableController extends Controller {
  transitioned: boolean = false

  declare enter?: (event?: Event) => void | Promise<boolean>
  declare leave?: (event?: Event) => void | Promise<boolean>
  declare toggleTransition?: (event?: Event) => void | Promise<boolean>
}

export class TransitionController extends TransitionComposableController {
  options?: TransitionOptions

  constructor(context: Context) {
    super(context)
    requestAnimationFrame(() => {
      useTransition(this, this.options)
    })
  }
}
