import type { LazyLoadComposableController } from './lazy-load-controller'
import { method } from '../support/index'

export const useLazyLoad = (controller: LazyLoadComposableController, options?: IntersectionObserverInit) => {
  const callback = (entries: IntersectionObserverEntry[]) => {
    const entry = entries[entries.length - 1]
    if (entry.isIntersecting && !controller.isLoaded) {
      handleAppear(entry)
    }
  }

  const handleAppear = (entry: IntersectionObserverEntry) => {
    const src = controller.data.get('src')
    if (!src) return

    const imageElement = <HTMLImageElement>controller.element
    controller.isLoading = true
    method(controller, 'loading').call(controller, src)
    imageElement.onload = () => {
      handleLoaded(src)
    }

    imageElement.src = src
  }

  const handleLoaded = (src: string) => {
    controller.isLoading = false
    controller.isLoaded = true
    method(controller, 'loaded').call(controller, src)
  }

  // keep a copy of the current disconnect() function of the controller to not override it
  const controllerDisconnect = controller.disconnect.bind(controller)

  const observer = new IntersectionObserver(callback, options)

  const observe = () => {
    observer.observe(controller.element)
  }

  const unobserve = () => {
    observer.unobserve(controller.element)
  }

  Object.assign(controller, {
    isVisible: false,
    disconnect() {
      unobserve()
      controllerDisconnect()
    }
  })

  observe()

  return [observe, unobserve] as const
}
