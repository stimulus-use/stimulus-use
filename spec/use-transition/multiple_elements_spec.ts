import { Application, Controller } from '@hotwired/stimulus'
import { useTransition } from '../../src'
import { cleanupFixture, delay, nextFrame, setFixture } from '../helpers'

const fixture = `
  <div id="modal" data-controller="modal">
    <div id="backdrop" data-modal-target="backdrop" style="transition-duration: 20ms"
      data-transition-enter-from="fade" data-transition-enter-active="backdrop-active"></div>
    <div id="dialog" data-modal-target="dialog" style="transition-duration: 100ms"
      data-transition-enter-from="zoom"></div>
  </div>
`

describe('useTransition with multiple elements', function () {
  let application: Application

  const find = (id: string) => document.querySelector(`#${id}`) as HTMLElement
  const classes = () => [find('backdrop').className, find('dialog').className]

  const start = async (controllerClass: any, html = fixture) => {
    setFixture(html)
    application = Application.start()
    application.register('modal', controllerClass)
    await nextFrame()
    await nextFrame()
    return application.getControllerForElementAndIdentifier(find('modal'), 'modal') as any
  }

  class ModalController extends Controller {
    static targets = ['backdrop', 'dialog']
    static transitions: any[] = ['backdrop', 'dialog']

    connect() {
      useTransition(this)
    }
  }

  afterEach(async function () {
    cleanupFixture()
    await application.stop()
    await nextFrame()
  })

  describe('all elements', function () {
    it('starts with every element hidden', async function () {
      const controller = await start(ModalController)

      expect(classes()).to.deep.equal(['hidden', 'hidden'])
      expect(controller.transitioned).to.equal(false)
    })

    it('transitions every element with its own classes and waits for the slowest', async function () {
      const controller = await start(ModalController)
      const startedAt = performance.now()
      const entering = controller.enter()

      expect(classes()).to.deep.equal(['fade backdrop-active', 'zoom'])
      expect(controller.transitioned).to.equal(true)

      expect(await entering).to.equal(true)
      expect(performance.now() - startedAt).to.be.greaterThan(95)
      expect(classes()).to.deep.equal(['', ''])

      expect(await controller.leave()).to.equal(true)
      expect(classes()).to.deep.equal(['hidden', 'hidden'])
      expect(controller.transitioned).to.equal(false)
    })

    it('toggles every element', async function () {
      const controller = await start(ModalController)

      await controller.toggleTransition()
      expect(classes()).to.deep.equal(['', ''])

      await controller.toggleTransition()
      expect(classes()).to.deep.equal(['hidden', 'hidden'])
    })

    it('starts visible with the transitioned option', async function () {
      class VisibleController extends ModalController {
        connect() {
          useTransition(this, { transitioned: true })
        }
      }

      const controller = await start(VisibleController)

      expect(classes()).to.deep.equal(['', ''])
      expect(controller.transitioned).to.equal(true)
    })

    it('transitions every target with the same name', async function () {
      class ListController extends Controller {
        static targets = ['item']
        static transitions = ['item']

        connect() {
          useTransition(this)
        }
      }

      const controller = await start(
        ListController,
        `<ul id="modal" data-controller="modal"><li data-modal-target="item"></li><li data-modal-target="item"></li></ul>`
      )
      const items = () => Array.from(document.querySelectorAll('li')).map(item => item.className)

      expect(items()).to.deep.equal(['hidden', 'hidden'])
      await controller.enter()
      expect(items()).to.deep.equal(['', ''])
    })
  })

  describe('a single name', function () {
    it('transitions only that element', async function () {
      const controller = await start(ModalController)

      await controller.enterBackdrop()
      expect(classes()).to.deep.equal(['', 'hidden'])
      expect(controller.transitioned).to.equal(true)

      await controller.enter()
      expect(classes()).to.deep.equal(['', ''])

      await controller.leaveDialog()
      expect(classes()).to.deep.equal(['', 'hidden'])
      expect(controller.transitioned).to.equal(true)

      await controller.leaveBackdrop()
      expect(controller.transitioned).to.equal(false)
    })
  })

  describe('interruptions', function () {
    it('resolves with false when a new transition takes over', async function () {
      const controller = await start(ModalController)
      await controller.enter()

      const leaving = controller.leave()
      await delay(10)
      const entering = controller.enter()

      expect(await leaving).to.equal(false)
      expect(await entering).to.equal(true)
      expect(classes()).to.deep.equal(['', ''])
    })

    it('resolves with false when an element that already finished is entered again', async function () {
      const controller = await start(ModalController)
      await controller.enter()

      const leaving = controller.leave()
      await delay(75)
      expect(find('backdrop').className).to.equal('hidden')
      controller.enterBackdrop()

      expect(await leaving).to.equal(false)
      expect(classes()).to.deep.equal(['', 'hidden'])
    })

    it('returns the running transition when called twice', async function () {
      const controller = await start(ModalController)
      await controller.enter()

      controller.leave()
      expect(await controller.leave()).to.equal(true)
      expect(classes()).to.deep.equal(['hidden', 'hidden'])
    })
  })

  describe('options', function () {
    it('uses the definition as a default that attributes override', async function () {
      class DefaultsController extends ModalController {
        static transitions = [
          { name: 'backdrop', enterFrom: 'default-from', enterActive: 'default-active' },
          { name: 'dialog', enterActive: 'default-active', hiddenClass: 'd-none' }
        ]
      }

      const controller = await start(DefaultsController)
      expect(classes()).to.deep.equal(['hidden', 'd-none'])

      controller.enter()
      expect(classes()).to.deep.equal(['fade backdrop-active', 'zoom default-active'])
    })

    it('updates the state after leaveAfter', async function () {
      const calls: string[] = []

      class LeaveAfterController extends ModalController {
        static transitions = [
          { name: 'backdrop', leaveAfter: 30 },
          { name: 'dialog', leaveAfter: 60 }
        ]

        leave() {
          calls.push('leave')
        }

        leaveBackdrop() {
          calls.push('leaveBackdrop')
        }
      }

      const controller = await start(LeaveAfterController)
      await controller.enter()
      expect(controller.transitioned).to.equal(true)
      expect(calls).to.deep.equal(['leaveBackdrop'])

      await delay(250)
      expect(classes()).to.deep.equal(['hidden', 'hidden'])
      expect(controller.transitioned).to.equal(false)
      expect(calls).to.deep.equal(['leaveBackdrop', 'leave'])
    })
  })

  describe('controller methods', function () {
    it('calls them once per change, also after reconnecting', async function () {
      const calls: string[] = []

      class MethodsController extends ModalController {
        enter() {
          calls.push(`enter ${(this as any).transitioned}`)
        }

        leave() {
          calls.push(`leave ${(this as any).transitioned}`)
        }

        enterDialog() {
          calls.push('enterDialog')
        }

        dialogTargetConnected() {
          calls.push('connected')
        }
      }

      const controller = await start(MethodsController)
      controller.disconnect()
      controller.connect()

      controller.enter()
      await controller.enter()
      await controller.leave()

      expect(calls).to.deep.equal(['connected', 'enter true', 'enterDialog', 'leave false'])
    })
  })

  describe('targets added later', function () {
    const replaceDialog = async () => {
      find('dialog').remove()
      find('modal').insertAdjacentHTML('beforeend', '<div id="dialog" data-modal-target="dialog"></div>')
      await nextFrame()
    }

    it('are visible right away when the others are', async function () {
      const controller = await start(ModalController)
      await controller.enter()
      await replaceDialog()
      expect(find('dialog').className).to.equal('')

      await controller.leave()
      expect(classes()).to.deep.equal(['hidden', 'hidden'])
    })

    it('are hidden right away when the others are', async function () {
      const controller = await start(ModalController)
      await replaceDialog()
      expect(find('dialog').className).to.equal('hidden')

      await controller.enter()
      expect(classes()).to.deep.equal(['', ''])
    })

    it('transition when added in the same task', async function () {
      const controller = await start(ModalController)
      find('modal').insertAdjacentHTML(
        'beforeend',
        '<div id="late" data-modal-target="dialog" data-transition-enter-from="late-from"></div>'
      )
      controller.enter()

      expect(find('late').className).to.equal('late-from')
    })
  })

  it('resolves a single element with whether it completed', async function () {
    class SingleController extends Controller {
      connect() {
        useTransition(this)
      }
    }

    const controller = await start(
      SingleController,
      '<div id="modal" data-controller="modal" style="transition-duration: 20ms"></div>'
    )
    expect(await controller.toggleTransition()).to.equal(true)

    const leaving = controller.leave()
    controller.enter()
    expect(await leaving).to.equal(false)
  })
})
