import { Application } from '@hotwired/stimulus'
import { TransitionController } from '../../src'
import { cleanupFixture, delay, nextFrame, setFixture } from '../helpers'

describe('useTransition data-transition-target', function () {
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

  it('transitions the element named by data-transition-target', async function () {
    const controller = await start(
      TransitionController,
      'data-transition-target="content"',
      '<p id="content" data-transition-target="content"></p>'
    )
    const content = document.querySelector('#content')!

    expect(content.className).to.equal('hidden')
    expect(element().className).to.equal('')

    controller.enter()
    await delay(100)
    expect(content.className).to.equal('')
  })
})
