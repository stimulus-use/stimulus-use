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

describe('useCookie cookie attributes and encoding', function () {
  let application: Application
  let controller: any

  beforeEach(async function () {
    currentOptions = defaultOptions
    clearBrowserCookies()

    application = Application.start()
    setFixture(fixtureBase)
    application.register('cookie', UseLogController)
    await nextFrame()
    controller = application.controllers[0]
  })

  afterEach(async function () {
    cleanupFixture()
    application.stop()
    clearBrowserCookies()
    await nextFrame()
  })

  it('uses the per-cookie expires when assigning an object', function () {
    controller.lunchCookie = { value: 'pasta', expires: -1 }
    expect(getCookieValue('lunch')).to.equal(undefined)

    controller.lunchCookie = { value: 'pasta', expires: 1 }
    expect(controller.lunchCookie).to.equal('pasta')
  })

  it('stores non-string values as strings', function () {
    controller.lunchCookie = 42
    expect(controller.lunchCookie).to.equal('42')
  })

  it('round-trips values containing "=", ";" and spaces', function () {
    controller.lunchCookie = 'a=b; c d'
    expect(controller.lunchCookie).to.equal('a=b; c d')
  })

  it('reads values containing "=" set outside of the mixin', function () {
    document.cookie = 'lunch=abc==; path=/'
    expect(controller.lunchCookie).to.equal('abc==')
  })

  describe('cookie path', function () {
    const cookieDescriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')!
    let writes: string[]

    // The test page is served from "/", where the browser's default path is already "/",
    // so record the written cookie strings to check the path attribute itself.
    beforeEach(function () {
      writes = []
      Object.defineProperty(document, 'cookie', {
        configurable: true,
        get: () => cookieDescriptor.get!.call(document),
        set: (value: string) => {
          writes.push(value)
          cookieDescriptor.set!.call(document, value)
        }
      })
    })

    afterEach(function () {
      delete (document as any).cookie
    })

    it('writes and clears cookies on path "/" by default', function () {
      controller.lunchCookie = 'pasta'
      controller.lunchCookie = null

      expect(writes).to.have.length(2)
      writes.forEach(write => expect(write).to.match(/; path=\/$/))
    })

    it('writes to a custom path when assigning an object', function () {
      controller.lunchCookie = { value: 'pasta', path: '/nested' }

      expect(writes[0]).to.match(/; path=\/nested$/)
      // the page is on "/", so a cookie scoped to "/nested" is not visible here
      expect(controller.lunchCookie).to.equal(undefined)
    })

    it('uses the path option', async function () {
      application.stop()
      currentOptions = { ...defaultOptions, path: '/nested' }
      application = Application.start()
      application.register('cookie', UseLogController)
      await nextFrame()

      application.controllers[0].lunchCookie = 'pasta'
      currentOptions = defaultOptions

      expect(writes[0]).to.match(/; path=\/nested$/)
    })
  })

  it('does not match cookies whose name only starts with the declared name', function () {
    document.cookie = 'lunchbox=red; path=/'
    expect(controller.lunchCookie).to.equal(undefined)
  })
})

describe('useCookie global expires option', function () {
  let application: Application
  let controller: any

  beforeEach(async function () {
    currentOptions = { ...defaultOptions, expires: -1 }
    clearBrowserCookies()

    application = Application.start()
    setFixture(fixtureBase)
    application.register('cookie', UseLogController)
    await nextFrame()
    controller = application.controllers[0]
  })

  afterEach(async function () {
    cleanupFixture()
    application.stop()
    clearBrowserCookies()
    currentOptions = defaultOptions
    await nextFrame()
  })

  it('applies the expires option to every cookie', function () {
    controller.lunchCookie = 'pasta'
    expect(getCookieValue('lunch')).to.equal(undefined)
  })

  it('lets a per-cookie expires override the expires option', function () {
    controller.lunchCookie = { value: 'pasta', expires: 1 }
    expect(controller.lunchCookie).to.equal('pasta')
  })
})
