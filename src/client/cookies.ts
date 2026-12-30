/**
 * What the server needs to know to get the first response right: the language, the theme, and how many groups this
 * browser has. Which groups they are stays in localStorage.
 */
export type Cookie = 'lang' | 'theme' | 'groups'

export function setCookie(name: Cookie, value: string): void {
  // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is missing in some browsers
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`
}
