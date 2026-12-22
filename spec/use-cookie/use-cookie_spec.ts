import { Controller, Application } from '@hotwired/stimulus'
import { useCookie } from '../../src'
import { CookieOptions } from '../../src/use-cookie/use-cookie'
import { nextFrame, setFixture, cleanupFixture } from '../helpers'
import { fixtureBase } from './fixtures'
import { clearBrowserCookies, getCookieValue, setBrowserCookies } from './helpers'

const defaultOptions: CookieOptions = {
  expires: 30,
  suffix: true
}

let currentOptions: CookieOptions = defaultOptions

const declaredCookieNames = ['lunch', 'breakfast']

class UseLogController extends Controller {
  static cookieNames = declaredCookieNames

  connect() {
    useCookie(this, currentOptions)
  }
}

const scenarios: { name: string; options?: CookieOptions; initialCookies: string }[] = [
  {
    name: 'default scenario',
    options: undefined,
    initialCookies: ''
  },
  {
    name: 'scenario with options',
    options: { expires: 100 },
    initialCookies: ''
  },
  {
    name: 'scenario with no suffix',
    options: { suffix: false },
    initialCookies: ''
  },
  {
    name: 'scenario without options',
    options: { suffix: true, expires: 100 },
    initialCookies: `${declaredCookieNames[0]}=pasta; ${declaredCookieNames[1]}=pancakes`
  },
  {
    name: 'scenario with previously set cookies',
    options: undefined,
    initialCookies: `${declaredCookieNames[0]}=pasta; ${declaredCookieNames[1]}=pancakes`
  }
]

scenarios.forEach(scenario => {
  describe(`useCookie tests scenario : ${scenario.name}`, function () {
    let application: Application
    let controller: any
    let suffixValue: string

    beforeEach(async function () {
      currentOptions = Object.assign({}, defaultOptions, scenario.options)

      setBrowserCookies(scenario.initialCookies)

      application = Application.start()
      setFixture(fixtureBase)
      application.register('cookie', UseLogController)
      await nextFrame()
      controller = application.controllers[0]
      suffixValue = currentOptions.suffix ? 'Cookie' : ''
    })

    afterEach(async function () {
      cleanupFixture()
      application.stop()
      clearBrowserCookies()
      await nextFrame()
    })

    describe(`test cookie getters in: ${scenario.name}`, function () {
      it('returns value from browsers cookies', function () {
        UseLogController.cookieNames.forEach(cookieName => {
          const cookieValue = controller[`${cookieName}${suffixValue}`]
          expect(getCookieValue(cookieName)).to.equal(cookieValue)
        })
      })
    })

    describe(`test cookie setters in: ${scenario.name}`, function () {
      it('stores the cookie value on the browser with default assignation', function () {
        UseLogController.cookieNames.forEach(cookieName => {
          controller[`${cookieName}${suffixValue}`] = 'updatedValue'
          expect(getCookieValue(cookieName)).to.equal('updatedValue')
        })
      })

      it('stores the cookie value on the browser with object assignation', function () {
        UseLogController.cookieNames.forEach(cookieName => {
          controller[`${cookieName}${suffixValue}`] = { value: 'updatedValue' }
          expect(getCookieValue(cookieName)).to.equal('updatedValue')
        })
      })

      it('removes the cookie from the browser', function () {
        UseLogController.cookieNames.forEach(cookieName => {
          controller[`${cookieName}${suffixValue}`] = null
          expect(getCookieValue(cookieName)).to.equal(undefined)
        })
      })
    })
  })
})
