import { Controller, type Context } from '@hotwired/stimulus'
import { useApplication } from './use-application'
import type { DispatchOptions } from '../use-dispatch'

export class ApplicationController<ElementType extends Element = Element> extends Controller<ElementType> {
  options?: DispatchOptions
  readonly isPreview: boolean = false
  readonly isConnected: boolean = false
  readonly csrfToken: string = ''

  constructor(context: Context) {
    super(context)
    useApplication(this, this.options)
  }

  declare metaValue: (name: string) => string
  declare dispatch: (eventName: string, detail: any) => CustomEvent
}
