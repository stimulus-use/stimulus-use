import { Controller, type Context } from '@hotwired/stimulus'
import { useIntersection, type IntersectionOptions } from './use-intersection'

export class IntersectionComposableController extends Controller {
  declare appear?: (entry: IntersectionObserverEntry, observer: IntersectionObserver) => void
  declare disappear?: (entry: IntersectionObserverEntry, observer: IntersectionObserver) => void
  declare intersectionElements: Element[]
  declare isVisible: () => boolean
  declare noneVisible: () => boolean
  declare oneVisible: () => boolean
  declare atLeastOneVisible: () => boolean
  declare allVisible: () => boolean
}

export class IntersectionController extends IntersectionComposableController {
  options?: IntersectionOptions

  constructor(context: Context) {
    super(context)
    requestAnimationFrame(() => {
      const [observe, unobserve] = useIntersection(this, this.options)
      Object.assign(this, { observe, unobserve })
    })
  }

  declare observe: () => void
  declare unobserve: () => void
}
