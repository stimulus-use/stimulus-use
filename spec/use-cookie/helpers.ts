function parseCookie(cookie: string): string[] {
  return cookie.trim().split('=')
}

export function getCookies(): string[][] {
  return document.cookie.split(';').map(cookie => {
    return parseCookie(cookie)
  })
}

export function getCookieValue(cookieName: string): string | undefined {
  const cookies = document.cookie
    .split(';')
    .map(cookie => cookie.trim())
    .filter(cookie => cookie !== '')

  for (const cookie of cookies) {
    const [parsedName, parsedValue] = parseCookie(cookie)
    if (parsedName === cookieName) {
      return decodeURIComponent(parsedValue)
    }
  }

  return undefined
}

export function clearBrowserCookies(): void {
  document.cookie.split(';').forEach(cookie => {
    const [cookieName] = parseCookie(cookie)
    document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`
  })
}

export function setBrowserCookies(cookies: string): void {
  // Discard previous cookies
  clearBrowserCookies()

  cookies
    .split(';')
    .map(cookie => cookie.trim())
    .forEach(cookiePair => {
      document.cookie = cookiePair
    })
}
