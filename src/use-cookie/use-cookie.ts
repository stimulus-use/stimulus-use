import type { Controller } from '@hotwired/stimulus'
import { camelize } from '../support/index'

export interface CookieOptions {
  expires?: number
  path?: string
  suffix?: boolean
}

export interface CookieAttributes {
  value: string
  expires?: number
  path?: string
}

const defaultOptions: CookieOptions = {
  expires: 30,
  path: '/',
  suffix: true
}

const DAY_IN_MS = 24 * 60 * 60 * 1000

export const useCookie = (controller: Controller, options: CookieOptions = {}) => {
  const { expires, path, suffix } = Object.assign({}, defaultOptions, options)

  const getAccessorName = (cookieName: string) => {
    return suffix ? `${camelize(cookieName)}Cookie` : camelize(cookieName)
  }

  const defineCookieAccessors = (cookieName: string) => {
    const accessorName = getAccessorName(cookieName)

    Object.defineProperty(controller, accessorName, {
      configurable: true,
      get(): string | undefined {
        return readCookie(cookieName)
      },
      set(newValue: string | CookieAttributes | null | undefined) {
        if (newValue === null || newValue === undefined) {
          clearCookie(cookieName, path!)
          return
        }

        const attributes: CookieAttributes = typeof newValue === 'object' ? newValue : { value: String(newValue) }

        writeCookie(cookieName, String(attributes.value), {
          expires: attributes.expires ?? expires!,
          path: attributes.path ?? path!
        })
      }
    })
  }

  const constructor = controller.constructor as any
  constructor.cookieNames?.forEach((cookieName: string) => {
    defineCookieAccessors(cookieName)
  })
}

function readCookie(cookieName: string): string | undefined {
  const prefix = `${encodeURIComponent(cookieName)}=`

  const cookie = document.cookie
    .split(';')
    .map(cookie => cookie.trim())
    .find(cookie => cookie.startsWith(prefix))

  if (cookie === undefined) return undefined

  const value = cookie.slice(prefix.length)

  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function writeCookie(cookieName: string, value: string, { expires, path }: { expires: number; path: string }) {
  const expiresAt = new Date(Date.now() + expires * DAY_IN_MS).toUTCString()

  document.cookie = `${encodeURIComponent(cookieName)}=${encodeURIComponent(value)}; expires=${expiresAt}; path=${path}`
}

function clearCookie(cookieName: string, path: string) {
  document.cookie = `${encodeURIComponent(cookieName)}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=${path}`
}
