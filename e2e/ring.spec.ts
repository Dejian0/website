import { expect, test, type Page } from '@playwright/test'
import * as c from '../src/content.ts'

// The ← and → beside the Polyring link: the page fills them in from the ring's member list, the
// sites before and after this one. Only the production build asks for the list (the dev server
// never calls the ring), so these run against the preview.
test.use({ baseURL: 'http://localhost:5181' })

const MEMBERS = c.site.ring.members
const me = { title: c.person.name, url: 'https://dejianzhou.com', feed: null }
const a = { title: 'Site A', url: 'https://a.example', feed: null }
const b = { title: 'Site B', url: 'https://b.example/blog/', feed: 'https://b.example/rss.xml' }

const prev = (page: Page) => page.locator('#site [data-ring="prev"]')
const next = (page: Page) => page.locator('#site [data-ring="next"]')

const serve = (page: Page, list: unknown) =>
  page.route(MEMBERS, (r) => r.fulfill({ json: list, headers: { 'access-control-allow-origin': '*' } }))

test('the arrows link to the sites before and after this one, named for assistive tech', async ({ page }) => {
  await serve(page, [a, me, b])
  await page.goto('/')
  await expect(prev(page)).toBeVisible()
  await expect(prev(page)).toHaveAttribute('href', 'https://a.example')
  await expect(prev(page)).toHaveAttribute('title', 'Site A')
  await expect(page.getByRole('link', { name: 'Previous site in Polyring: Site A' })).toBeVisible()
  await expect(next(page)).toHaveAttribute('href', 'https://b.example/blog/')
  await expect(page.getByRole('link', { name: 'Next site in Polyring: Site B' })).toBeVisible()
  // in order: ← Polyring webring →
  await expect(page.locator('#site .ring a')).toHaveText(['←', c.site.ring.label, '→'])
})

test('the last site in the list links on to the first', async ({ page }) => {
  await serve(page, [a, b, me])
  await page.goto('/')
  await expect(prev(page)).toHaveAttribute('href', 'https://b.example/blog/')
  await expect(next(page)).toHaveAttribute('href', 'https://a.example')
})

test('not in the list yet: no arrows, only the Polyring link', async ({ page }) => {
  await serve(page, [a, b])
  const listed = page.waitForResponse(MEMBERS)
  await page.goto('/')
  await listed
  await page.evaluate(() => new Promise((r) => setTimeout(r, 100)))
  await expect(prev(page)).toBeHidden()
  await expect(next(page)).toBeHidden()
  await expect(page.getByRole('link', { name: c.site.ring.label })).toBeVisible()
})

test('the list does not load: no arrows, only the Polyring link', async ({ page }) => {
  await page.route(MEMBERS, (r) => r.abort())
  const failed = page.waitForEvent('requestfailed', (r) => r.url() === MEMBERS)
  await page.goto('/')
  await failed
  await page.evaluate(() => new Promise((r) => setTimeout(r, 100)))
  await expect(prev(page)).toBeHidden()
  await expect(next(page)).toBeHidden()
  await expect(page.getByRole('link', { name: c.site.ring.label })).toBeVisible()
})

test.describe('on the dev server', () => {
  test.use({ baseURL: 'http://localhost:5180' })

  test('the page never asks the ring for its list', async ({ page }) => {
    const asked: string[] = []
    page.on('request', (r) => {
      if (r.url().startsWith('https://polyring.ch/')) asked.push(r.url())
    })
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-text-flow', 'painted')
    await page.evaluate(() => new Promise((r) => setTimeout(r, 300)))
    expect(asked).toEqual([])
    await expect(prev(page)).toBeHidden()
  })
})
