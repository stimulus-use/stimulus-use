import { Controller } from '@hotwired/stimulus'
import { TransitionComposableController } from './transition-controller'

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

export interface TransitionDefinition extends Omit<TransitionOptions, 'element'> {
  name: string
}

type TransitionState = Pick<TransitionComposableController, 'transitioned' | 'enter' | 'leave' | 'toggleTransition'>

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
  const definitions = (controller.constructor as any).transitions as (string | TransitionDefinition)[] | undefined

  if (definitions && !options.element) return transitionTargets(controller, definitions, options)

  const targetName = (controller.element as HTMLElement).dataset.transitionTarget
  let targetFromAttribute

  if (targetName) {
    targetFromAttribute =
      controller.targets.findAll(targetName).find(element => element !== controller.element) ||
      (controller as any)[`${targetName}Target`]
  }

  return transitionElement(controller, options?.element || targetFromAttribute || controller.element, options)
}

function transitionElement(
  controller: TransitionState,
  targetElement: Element,
  options: TransitionOptions,
  preferAttributes = false
) {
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

  let running = Promise.resolve(true)

  function enter(event?: Event): Promise<boolean> {
    if (!controller.transitioned) running = runEnter(event)

    return running
  }

  function leave(event?: Event): Promise<boolean> {
    if (controller.transitioned) running = runLeave(event)

    return running
  }

  async function runEnter(event?: Event) {
    controller.transitioned = true
    controllerEnter && controllerEnter(event)
    cancelTransition(targetElement)

    const enterFromClasses = getAttribute('enterFrom', options, dataset, preferAttributes)
    const enterActiveClasses = getAttribute('enterActive', options, dataset, preferAttributes)
    const enterToClasses = getAttribute('enterTo', options, dataset, preferAttributes)
    const leaveToClasses = getAttribute('leaveTo', options, dataset, preferAttributes)

    if (!!hiddenClass) {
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
        leave(event)
      }, leaveAfter)
      runningTransitions.set(targetElement, () => clearTimeout(timeout))
    }

    return completed
  }

  async function runLeave(event?: Event) {
    controller.transitioned = false
    controllerLeave && controllerLeave(event)
    cancelTransition(targetElement)

    const leaveFromClasses = getAttribute('leaveFrom', options, dataset, preferAttributes)
    const leaveActiveClasses = getAttribute('leaveActive', options, dataset, preferAttributes)
    const leaveToClasses = getAttribute('leaveTo', options, dataset, preferAttributes)
    const enterToClasses = getAttribute('enterTo', options, dataset, preferAttributes)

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

    return completed
  }

  function toggleTransition(event?: Event) {
    controllerToggleTransition && controllerToggleTransition(event)

    return controller.transitioned ? leave() : enter()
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
      if (!!hiddenClass) {
        targetElement.classList.remove(hiddenClass)
      }
      enter()
    } else {
      if (!!hiddenClass) {
        targetElement.classList.add(hiddenClass)
      }
      leave()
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

function transitionTargets(
  controller: TransitionComposableController,
  definitions: (string | TransitionDefinition)[],
  options: TransitionOptions
) {
  const methods = controller as any

  const groups = definitions.map(definition => {
    const { name, ...overrides } = typeof definition === 'string' ? { name: definition } : definition
    const groupOptions: TransitionOptions = { ...options, ...overrides }
    const suffix = `${name[0].toUpperCase()}${name.slice(1)}`

    return {
      name,
      suffix,
      options: groupOptions,
      transitioned: !!groupOptions.transitioned,
      states: new WeakMap<Element, TransitionState>(),
      controllerEnter: originalMethod(methods[`enter${suffix}`])?.bind(controller),
      controllerLeave: originalMethod(methods[`leave${suffix}`])?.bind(controller),
      controllerTargetConnected: originalMethod(methods[`${name}TargetConnected`])?.bind(controller)
    }
  })

  type Group = (typeof groups)[number]

  const controllerEnter = originalMethod(controller.enter)?.bind(controller)
  const controllerLeave = originalMethod(controller.leave)?.bind(controller)
  const controllerToggleTransition = originalMethod(controller.toggleTransition)?.bind(controller)

  function connectElement(group: Group, element: Element) {
    const state: TransitionState = {
      transitioned: group.transitioned,
      // leaveAfter makes an element leave on its own, the group follows once all its elements have left
      leave(event) {
        if (!group.transitioned || statesFor(group).some(state => state.transitioned)) return

        const others = groups.filter(other => other !== group)
        change([group], false, event, !others.some(other => other.transitioned))
      }
    }

    group.states.set(element, state)
    transitionElement(state, element, { ...group.options, transitioned: group.transitioned }, true)

    return state
  }

  function statesFor(group: Group) {
    return controller.targets
      .findAll(group.name)
      .map(element => group.states.get(element) || connectElement(group, element))
  }

  async function change(changing: Group[], transitioned: boolean, event?: Event, all = false) {
    const pending = changing.filter(group => group.transitioned !== transitioned)

    // elements added since the last change need to start from the current state
    changing.forEach(statesFor)
    pending.forEach(group => (group.transitioned = transitioned))
    controller.transitioned = groups.some(group => group.transitioned)

    if (all && pending.length > 0) {
      const callback = transitioned ? controllerEnter : controllerLeave
      callback && callback(event)
    }

    pending.forEach(group => {
      const callback = transitioned ? group.controllerEnter : group.controllerLeave
      callback && callback(event)
    })

    const completed = await Promise.all(
      changing
        .filter(group => group.transitioned === transitioned)
        .flatMap(statesFor)
        .map(state => (transitioned ? state.enter?.(event) : state.leave?.(event)))
    )

    return !completed.includes(false) && changing.every(group => group.transitioned === transitioned)
  }

  const enter = (event?: Event) => change(groups, true, event, true)
  const leave = (event?: Event) => change(groups, false, event, true)
  const toggleTransition = (event?: Event) => {
    controllerToggleTransition && controllerToggleTransition(event)

    return controller.transitioned ? leave() : enter()
  }

  const install = (name: string, method: Function, original?: Function) => {
    originalMethods.set(method, original)
    methods[name] = method
  }

  groups.forEach(group => {
    const { name, suffix, states, controllerTargetConnected } = group

    statesFor(group)

    install(`enter${suffix}`, (event?: Event) => change([group], true, event), group.controllerEnter)
    install(`leave${suffix}`, (event?: Event) => change([group], false, event), group.controllerLeave)
    install(
      `${name}TargetConnected`,
      (element: Element) => {
        if (states.get(element)?.transitioned !== group.transitioned) connectElement(group, element)
        controllerTargetConnected && controllerTargetConnected(element)
      },
      controllerTargetConnected
    )
  })

  install('enter', enter, controllerEnter)
  install('leave', leave, controllerLeave)
  install('toggleTransition', toggleTransition, controllerToggleTransition)
  controller.transitioned = groups.some(group => group.transitioned)

  return [enter, leave, toggleTransition]
}

function getAttribute(
  name: string,
  options: TransitionOptions,
  dataset: DOMStringMap,
  preferAttributes: boolean
): string[] {
  const datasetName = `transition${name[0].toUpperCase()}${name.substr(1)}`
  const option = (options as any)[name]
  const attribute = dataset[datasetName] || dataset[alpineNames[name]]
  const classes = (preferAttributes ? attribute || option : option || attribute) || ' '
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
