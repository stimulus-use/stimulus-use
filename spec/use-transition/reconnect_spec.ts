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

describe('useTransition reconnecting', function () {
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

  const reconnect = async () => {
    const node = element()
    const parent = node.parentElement!
    node.remove()
    await nextFrame()
    parent.append(node)
    await delay(20)
  }

  afterEach(async function () {
    cleanupFixture()
    await application.stop()
    await nextFrame()
  })

  it('toggles once and calls the controller methods once', async function () {
    let calls = 0

    class ReconnectController extends Controller {
      connect() {
        useTransition(this, classes)
      }

      enter() {
        calls++
      }
    }

    const controller = await start(ReconnectController)
    await reconnect()
    await reconnect()
    controller.toggleTransition()
    await delay(150)

    expect(controller.transitioned).to.equal(true)
    expect(element().className).to.equal('')
    expect(calls).to.equal(1)
  })
})
