import type { Controller } from '@hotwired/stimulus'
import type { TransitionComposableController } from './transition-controller'

export interface TransitionOptions {
  element?: Element
  transitioned?: boolean
  enterActive?: string
  enterFrom?: string
  enterTo?: string
  leaveActive?: string
  leaveFrom?: string
  leaveTo?: string
  hiddenClass?: string
  leaveAfter?: number
  preserveOriginalClass?: boolean
  removeToClasses?: boolean
}

const alpineNames: Record<string, string> = {
  enterFrom: 'transitionEnterClass',
  enterActive: 'transitionEnterStartClass',
  enterTo: 'transitionEnterEndClass',
  leaveFrom: 'transitionLeaveClass',
  leaveActive: 'transitionLeaveStartClass',
  leaveTo: 'transitionLeaveEndClass'
}

const defaultOptions = {
  transitioned: false,
  hiddenClass: 'hidden',
  preserveOriginalClass: true,
  removeToClasses: true
}

export const useTransition = (composableController: Controller, options: TransitionOptions = {}) => {
  const controller = composableController as TransitionComposableController
  const targetName = (controller.element as HTMLElement).dataset.transitionTarget
  let targetFromAttribute

  if (targetName) {
    targetFromAttribute =
      controller.targets.findAll(targetName).find(element => element !== controller.element) ||
      (controller as any)[`${targetName}Target`]
  }

  const targetElement = options?.element || targetFromAttribute || controller.element

  // data attributes are only available on HTMLElement and SVGElement
  if (!(targetElement instanceof HTMLElement || targetElement instanceof SVGElement)) return
  const dataset = targetElement.dataset

  const leaveAfter = parseInt(dataset.leaveAfter || '') || options.leaveAfter || 0

  const { transitioned, hiddenClass, preserveOriginalClass, removeToClasses } = Object.assign(
    {},
    defaultOptions,
    options
  )

  const controllerEnter = originalMethod(controller.enter)?.bind(controller)
  const controllerLeave = originalMethod(controller.leave)?.bind(controller)
  const controllerToggleTransition = originalMethod(controller.toggleTransition)?.bind(controller)

  async function enter(event?: Event) {
    if (controller.transitioned) return

    controller.transitioned = true
    controllerEnter && controllerEnter(event)
    cancelTransition(targetElement)

    const enterFromClasses = getAttribute('enterFrom', options, dataset)
    const enterActiveClasses = getAttribute('enterActive', options, dataset)
    const enterToClasses = getAttribute('enterTo', options, dataset)
    const leaveToClasses = getAttribute('leaveTo', options, dataset)

    if (hiddenClass) {
      targetElement.classList.remove(hiddenClass)
    }

    if (!removeToClasses) {
      removeClasses(targetElement, leaveToClasses)
    }
    const completed = await transition(
      targetElement,
      enterFromClasses,
      enterActiveClasses,
      enterToClasses,
      hiddenClass,
      preserveOriginalClass,
      removeToClasses
    )

    if (completed && leaveAfter > 0) {
      const timeout = setTimeout(() => {
        void leave(event)
      }, leaveAfter)
      runningTransitions.set(targetElement, () => clearTimeout(timeout))
    }
  }

  async function leave(event?: Event) {
    if (!controller.transitioned) return
    controller.transitioned = false
    controllerLeave && controllerLeave(event)
    cancelTransition(targetElement)

    const leaveFromClasses = getAttribute('leaveFrom', options, dataset)
    const leaveActiveClasses = getAttribute('leaveActive', options, dataset)
    const leaveToClasses = getAttribute('leaveTo', options, dataset)
    const enterToClasses = getAttribute('enterTo', options, dataset)

    if (!removeToClasses) {
      removeClasses(targetElement, enterToClasses)
    }

    const completed = await transition(
      targetElement,
      leaveFromClasses,
      leaveActiveClasses,
      leaveToClasses,
      hiddenClass,
      preserveOriginalClass,
      removeToClasses
    )

    if (completed && !!hiddenClass) {
      targetElement.classList.add(hiddenClass)
    }
  }

  function toggleTransition(event: Event) {
    controllerToggleTransition && controllerToggleTransition(event)

    if (controller.transitioned) {
      void leave()
    } else {
      void enter()
    }
  }

  async function transition(
    element: Element,
    initialClasses: string[],
    activeClasses: string[],
    endClasses: string[],
    hiddenClass: string,
    preserveOriginalClass: boolean,
    removeEndClasses: boolean
  ): Promise<boolean> {
    // if there's any overlap between the current set of classes and initialClasses/activeClasses/endClasses,
    // we should remove them before we start and add them back at the end
    const stashedClasses: string[] = []
    if (preserveOriginalClass) {
      initialClasses.forEach(cls => element.classList.contains(cls) && cls !== hiddenClass && stashedClasses.push(cls))
      activeClasses.forEach(cls => element.classList.contains(cls) && cls !== hiddenClass && stashedClasses.push(cls))
      endClasses.forEach(cls => element.classList.contains(cls) && cls !== hiddenClass && stashedClasses.push(cls))
    }

    let cancelled = false
    runningTransitions.set(element, () => {
      cancelled = true
      removeClasses(element, [...initialClasses, ...activeClasses, ...endClasses])
      addClasses(element, stashedClasses)
    })

    // Add initial class before element start transition
    addClasses(element, initialClasses)

    // remove the overlapping classes
    removeClasses(element, stashedClasses)

    // Add active class before element start transition and maitain it during the entire transition.
    addClasses(element, activeClasses)
    await nextAnimationFrame()
    if (cancelled) return false

    // remove the initial class on frame after the beginning of the transition
    removeClasses(element, initialClasses)

    // add the endClass on frame after the beginning of the transition
    addClasses(element, endClasses)

    // dynamically comput the duration of the transition from the style of the element
    await afterTransition(element)
    if (cancelled) return false

    runningTransitions.delete(element)

    // remove both activeClasses and endClasses
    removeClasses(element, activeClasses)
    if (removeEndClasses) {
      removeClasses(element, endClasses)
    }

    // restore the overlaping classes
    addClasses(element, stashedClasses)

    return true
  }

  function initialState() {
    cancelTransition(targetElement)
    controller.transitioned = transitioned
    if (transitioned) {
      if (hiddenClass) {
        targetElement.classList.remove(hiddenClass)
      }
      void enter()
    } else {
      if (hiddenClass) {
        targetElement.classList.add(hiddenClass)
      }
      void leave()
    }
  }

  function addClasses(element: Element, classes: string[]) {
    if (classes.length > 0) {
      element.classList.add(...classes)
    }
  }

  function removeClasses(element: Element, classes: string[]) {
    if (classes.length > 0) {
      element.classList.remove(...classes)
    }
  }

  initialState()
  originalMethods.set(enter, controllerEnter)
  originalMethods.set(leave, controllerLeave)
  originalMethods.set(toggleTransition, controllerToggleTransition)
  Object.assign(controller, { enter, leave, toggleTransition })
  return [enter, leave, toggleTransition]
}

function getAttribute(name: string, options: TransitionOptions, dataset: DOMStringMap): string[] {
  const datasetName = `transition${name[0].toUpperCase()}${name.substr(1)}`
  const classes = (options as any)[name] || dataset[datasetName] || dataset[alpineNames[name]] || ' '
  return isEmpty(classes) ? [] : classes.split(' ')
}

const runningTransitions = new WeakMap<Element, () => void>()

function cancelTransition(element: Element) {
  runningTransitions.get(element)?.()
  runningTransitions.delete(element)
}

async function afterTransition(element: Element): Promise<number> {
  return new Promise(resolve => {
    const duration = Number(getComputedStyle(element).transitionDuration.split(',')[0].replace('s', '')) * 1000
    setTimeout(() => {
      resolve(duration)
    }, duration)
  })
}

async function nextAnimationFrame() {
  return new Promise(resolve => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve)
    })
  })
}

function isEmpty(str: string): boolean {
  return str.length === 0 || !str.trim()
}

const originalMethods = new WeakMap<Function, Function | undefined>()

function originalMethod<T extends Function>(method?: T): T | undefined {
  return method && originalMethods.has(method) ? (originalMethods.get(method) as T | undefined) : method
}
