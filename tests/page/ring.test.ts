import { expect, test } from 'vitest'
import { ringNeighbors } from '../../src/page/ring.ts'

const SELF = 'https://me.example/'
const m = (title: string, url: string) => ({ title, url, feed: null })
const A = m('A', 'https://a.example')
const B = m('B', 'https://b.example/blog/')
const ME = m('Me', 'https://me.example')
const C = m('C', 'http://c.example')

test('the sites before and after this one in the list', () => {
  expect(ringNeighbors([A, ME, B], SELF)).toEqual({ prev: { title: 'A', url: 'https://a.example' }, next: { title: 'B', url: 'https://b.example/blog/' } })
})

test('the ring wraps around: first and last are neighbors', () => {
  expect(ringNeighbors([A, B, ME], SELF)).toEqual({ prev: { title: 'B', url: 'https://b.example/blog/' }, next: { title: 'A', url: 'https://a.example' } })
  expect(ringNeighbors([ME, A, B], SELF)).toEqual({ prev: { title: 'B', url: 'https://b.example/blog/' }, next: { title: 'A', url: 'https://a.example' } })
})

test('this site is found by its host, with or without www., whatever the path or scheme', () => {
  const www = m('Me', 'http://www.me.example/index.html')
  expect(ringNeighbors([A, www, C], SELF)).toEqual({ prev: { title: 'A', url: 'https://a.example' }, next: { title: 'C', url: 'http://c.example' } })
  expect(ringNeighbors([A, ME, C], 'https://www.me.example/')?.next.title).toBe('C')
})

test('not in the list (yet), or alone in it: no neighbors', () => {
  expect(ringNeighbors([A, B, C], SELF)).toBeNull()
  expect(ringNeighbors([ME], SELF)).toBeNull()
  expect(ringNeighbors([], SELF)).toBeNull()
})

test('a host that only contains this one is not this site', () => {
  expect(ringNeighbors([A, m('X', 'https://notme.example'), B], SELF)).toBeNull()
  expect(ringNeighbors([A, m('X', 'https://me.example.evil.test'), B], SELF)).toBeNull()
})

test('an entry that is not a web link is skipped, never linked to', () => {
  const bad = [m('JS', 'javascript:alert(1)'), m('Data', 'data:text/html,x'), m('Broken', 'not a url'), { title: 'No url' }, { url: 'https://untitled.example' }, null, 'x']
  expect(ringNeighbors([...bad, ME, ...bad], SELF)).toBeNull()
  expect(ringNeighbors([A, ...bad, ME, ...bad, B], SELF)).toEqual({ prev: { title: 'A', url: 'https://a.example' }, next: { title: 'B', url: 'https://b.example/blog/' } })
})

test('anything but a list is no list', () => {
  for (const data of [null, undefined, {}, 'x', 3, { members: [A, ME, B] }]) expect(ringNeighbors(data, SELF)).toBeNull()
})
