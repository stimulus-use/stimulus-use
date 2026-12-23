import { Application } from '@hotwired/stimulus'
import { TransitionController } from '../../src'
import { cleanupFixture, delay, nextFrame, setFixture } from '../helpers'

describe('useTransition Alpine directive style', function () {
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

  it('applies the enter and leave classes', async function () {
    const controller = await start(
      TransitionController,
      `data-transition-enter-class="from" data-transition-enter-start-class="active" data-transition-enter-end-class="to" data-transition-leave-class="leave-from" data-transition-leave-start-class="leave-active" data-transition-leave-end-class="leave-to"`
    )
    controller.enter()

    expect(element().className).to.equal('from active')

    await delay(100)
    controller.leave()

    expect(element().className).to.equal('leave-from leave-active')
  })
})
