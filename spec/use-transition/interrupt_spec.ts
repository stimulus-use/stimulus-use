import { Application, Controller } from '@hotwired/stimulus'
import { useTransition } from '../../src'
import { cleanupFixture, delay, nextFrame, setFixture } from '../helpers'

const classes = {
  enterActive: 'enter-active',
  enterFrom: 'enter-from',
  enterTo: 'enter-to',
  leaveActive: 'leave-active',
  leaveFrom: 'leave-from',
  leaveTo: 'leave-to'
}

describe('useTransition interrupted transitions', function () {
  let application: Application

  const element = () => document.querySelector('#element') as HTMLElement

  const start = async (controllerClass: any, attributes = '', content = '') => {
    setFixture(
      `<div id="element" data-controller="transition" style="transition-duration: 30ms" ${attributes}>${content}</div>`
    )
    application = Application.start()
    application.register('transition', controllerClass)
    await delay(60)
    return application.getControllerForElementAndIdentifier(element(), 'transition') as any
  }

  afterEach(async function () {
    cleanupFixture()
    await application.stop()
    await nextFrame()
  })

  class InterruptController extends Controller {
    connect() {
      useTransition(this, classes)
    }
  }

  it('ends visible when the last call is enter', async function () {
    const controller = await start(InterruptController)
    controller.enter()
    await delay(5)
    controller.leave()
    await delay(5)
    controller.enter()
    await delay(150)

    expect(controller.transitioned).to.equal(true)
    expect(element().className).to.equal('')
  })

  it('ends hidden when the last call is leave', async function () {
    const controller = await start(InterruptController)
    controller.enter()
    await delay(45)
    controller.leave()
    await delay(150)

    expect(controller.transitioned).to.equal(false)
    expect(element().className).to.equal('hidden')
  })

  it('keeps the original classes that overlap with the transition', async function () {
    const controller = await start(InterruptController, 'class="enter-active"')
    controller.enter()
    controller.leave()
    controller.enter()
    await delay(150)

    expect(element().className).to.equal('enter-active')
  })

  it('restarts the leaveAfter delay when entering again', async function () {
    class LeaveAfterController extends Controller {
      connect() {
        useTransition(this, { ...classes, leaveAfter: 200 })
      }
    }

    const controller = await start(LeaveAfterController)
    controller.enter()
    await delay(150)
    controller.leave()
    controller.enter()
    await delay(170)
    expect(controller.transitioned).to.equal(true)

    await delay(250)
    expect(controller.transitioned).to.equal(false)
  })
})
