# useCookie

Adds getters and setters to easily read, write and clear cookies.

Simply list at the top of your controller the list of cookie names you need (`static cookieNames = []`)

Accessors are then automatically defined by the mixin.
- Accessor name is a camelized conversion of the cookie name with an optional `Cookie` suffix. `user_id` becomes `userIdCookie`
- Names and values are URI-encoded when written and decoded when read, so values can contain characters like `=`, `;` or spaces
- Getters return the value as a string, or `undefined` if the cookie is not set

**Options:**

| Option| Description | Default value |
|-----------------------|-------------|---------------------|
| `expires` | Number of days until the cookie expires. Can be overridden per cookie when assigning an object. |30|
| `path` | Path the cookie is written to and cleared from. Can be overridden per cookie when assigning an object. |`'/'`|
| `suffix` | append or not `Cookie` to the accessor's name. Default is true to remain consistent with `Value` and `Class` API |true|


**Example**
```js
useCookie(this, { expires: 30, path: '/', suffix: true }) // Same as useCookie(this)
```

## Usage

**Composing**

```js
import { Controller } from '@hotwired/stimulus'
import { useCookie } from 'stimulus-use'

export default class extends Controller {
  static cookieNames = ['dessert', 'colorScheme']

  connect() {
    useCookie(this)
    // Or pass an object to change the defaults:
    // useCookie(this, { expires: 7, path: '/admin' })

    // Getters are defined for the declared cookieNames.
    // For a cookie with name 'colorScheme' and value 'dark'
    this.colorSchemeCookie // 'dark'

    // Save a cookie with the [name]Cookie setter
    this.dessertCookie = 'cake'
    this.dessertCookie // 'cake'

    // Assign an object to override expires or path for this cookie
    this.dessertCookie = {
      value: 'pancakes',
      expires: 12, // days
      path: '/kitchen'
    }

    // Assign null (or undefined) to clear a cookie
    this.dessertCookie = null
    this.dessertCookie // undefined
  }
}
```

A cookie can only be cleared from the path it was written to. If you write a cookie with a custom `path`, clear it from the same `path` (set the `path` option, or clear it with `document.cookie` directly).
