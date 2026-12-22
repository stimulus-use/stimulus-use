import { Application, Controller } from '@hotwired/stimulus'
import hotkeys from 'hotkeys-js'
import { useHotkeys } from '../../src/hotkeys'
import { nextFrame, TestLogger, keyDown, keyUp, setFixture } from '../helpers'
import { UseSimpleLogController, UseAdvancedLogController } from './use_log_controller'
import { fixtureBase, fixtureWithFilter } from './fixtures'

const controllers = [
  {
    type: 'simple mixin',
    controller: UseSimpleLogController,
    advanced: false
  },
  {
    type: 'advanced mixin',
    controller: UseAdvancedLogController,
    advanced: true
  }
]

const scenarios = [
  {
    name: 'with single character "/"',
    fixture: fixtureBase,
    keyboardEventInit: { keyCode: 191, which: 191 },
    handler: 'singleKeyHandler',
    triggerCount: 1
  },
  {
    name: 'with meta key and single character "a"',
    fixture: fixtureBase,
    keyboardEventInit: { metaKey: true, keyCode: 65, which: 65 },
    handler: 'metaKeyHandler',
    triggerCount: 1
  },
  {
    name: 'with scope',
    fixture: fixtureBase,
    keyboardEventInit: { keyCode: 70, which: 70 },
    handler: 'scopeHandler',
    scope: 'files',
    advanced: true,
    triggerCount: 1
  },
  {
    name: 'with input filtered out',
    fixture: fixtureBase,
    keyboardEventInit: { keyCode: 66, which: 66 },
    handler: 'inputHandler',
    selector: '#input',
    triggerCount: 0
  },
  {
    name: 'with active input',
    fixture: fixtureWithFilter,
    keyboardEventInit: { keyCode: 66, which: 66 },
    handler: 'inputHandler',
    selector: '#input',
    advanced: true,
    triggerCount: 1
  },
  {
    name: 'on keyup',
    fixture: fixtureBase,
    keyboardEventInit: { keyCode: 67, which: 67 },
    handler: 'keyUpHandler',
    type: 'keyup',
    advanced: true,
    triggerCount: 1
  },
  {
    name: 'with different split key',
    fixture: fixtureBase,
    keyboardEventInit: { ctrlKey: true, keyCode: 68, which: 68 },
    handler: 'splitKeyHandler',
    advanced: true,
    triggerCount: 1
  }
]

scenarios.forEach(scenario => {
  controllers.forEach(Controller => {
    describe(`HotkeysController tests scenario : ${scenario.name} controller type ${Controller.type}`, function () {
      let application
      let testLogger

      beforeAll(async function () {
        application = Application.start()
        testLogger = new TestLogger()
        application.testLogger = testLogger
        setFixture(scenario.fixture)
        application.register('hotkeys', Controller.controller)
        await nextFrame()
      })

      afterAll(async function () {
        await application.stop()
      })

      it('perform a keypress', async function () {
        const {
          keyboardEventInit,
          handler,
          scope,
          selector = 'body',
          triggerCount,
          type = 'keydown',
          advanced = false
        } = scenario

        if (advanced && !Controller.advanced) return

        if (scope) hotkeys.setScope(scope)

        keyDown(selector, keyboardEventInit)
        keyUp(selector, keyboardEventInit)
        expect(testLogger.eventsFilter({ name: [handler], type: [type] }).length).to.equal(triggerCount)

        if (scope) {
          expect(hotkeys.getScope()).to.equal(scope)
        }
      })
    })
  })
})

describe('nullable hotkey options', function () {
  let application
  let events

  beforeAll(async function () {
    events = []
    class NullableOptionsController extends Controller {
      connect() {
        useHotkeys(this, {
          hotkeys: {
            x: {
              handler: event => {
                events.push(event.type)
              },
              options: { element: null, keyup: null }
            },
            z: {
              handler: event => {
                events.push(event.type)
              },
              options: { element: null, keydown: null, keyup: true }
            }
          }
        })
      }
    }

    application = Application.start()
    setFixture('<div data-controller="nullable-options"></div>')
    application.register('nullable-options', NullableOptionsController)
    await nextFrame()
  })

  afterAll(async function () {
    await application.stop()
  })

  it('uses the document and preserves keydown and keyup defaults', function () {
    keyDown('body', { key: 'x', keyCode: 88, which: 88 })
    keyUp('body', { key: 'x', keyCode: 88, which: 88 })
    keyDown('body', { key: 'z', keyCode: 90, which: 90 })
    keyUp('body', { key: 'z', keyCode: 90, which: 90 })

    expect(events).to.deep.equal(['keydown', 'keyup'])
  })
})
