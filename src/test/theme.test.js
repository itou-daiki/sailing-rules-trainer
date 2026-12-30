// @vitest-environment node
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { expect, it } from 'vitest'

// Run the distributed script in a fresh window so listeners cannot leak across tests.
const source = readFileSync('public/dit-theme.js', 'utf8')
const key = 'dit-lab-theme'

it.each(['system', 'stored', 'denied'])('明暗の初期化と後から表示した切替ボタンを同期する（%s）', async mode => {
  const { window } = new JSDOM('<html lang="ja"><body></body></html>', {
    url: 'https://example.test/', runScripts: 'outside-only',
  })
  const { document } = window
  const media = new window.EventTarget()
  media.matches = true
  window.matchMedia = () => media
  if (mode === 'stored') window.localStorage.setItem(key, 'light')
  if (mode === 'denied') {
    Object.defineProperty(window, 'localStorage', { get() { throw new window.DOMException('Denied') } })
  }

  try {
    window.eval(source)
    const root = document.documentElement
    expect(root.dataset.theme).toBe(mode === 'stored' ? 'light' : 'dark')
    const button = document.createElement('button')
    button.dataset.ditThemeToggle = ''
    document.body.append(button)
    await Promise.resolve()
    expect(button.getAttribute('aria-pressed')).toBe(String(mode !== 'stored'))

    media.matches = false
    media.dispatchEvent(new window.Event('change'))
    expect(root.dataset.theme).toBe('light')
    button.click()
    expect(root.dataset.theme).toBe('dark')
    expect(button.getAttribute('aria-pressed')).toBe('true')
    if (mode !== 'denied') expect(window.localStorage.getItem(key)).toBe('dark')
    window.dispatchEvent(new window.StorageEvent('storage', { key, newValue: 'light' }))
    expect(button.getAttribute('aria-pressed')).toBe('false')
  } finally {
    window.close()
  }
})
