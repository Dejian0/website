// The Polyring webring's ← and →: links to the sites before and after this one in the ring's member
// list, which the ring publishes as JSON. The page fills them in once the list has loaded. Without
// JavaScript, if the list doesn't load, or while this site isn't in it, they stay hidden and the
// Polyring link stands alone. The list is someone else's data: only its titles (as text) and its
// http(s) URLs reach the page.

export interface RingSite { title: string; url: string }

const hostOf = (u: URL) => u.hostname.replace(/^www\./, '')

/** A member as a site to link to (and its host), or null for anything that isn't a titled http(s) link. */
function asSite(entry: unknown): (RingSite & { host: string }) | null {
  if (typeof entry !== 'object' || entry === null) return null
  const { title, url } = entry as { title?: unknown; url?: unknown }
  if (typeof title !== 'string' || !title.trim() || typeof url !== 'string') return null
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
  return { title, url, host: hostOf(parsed) }
}

/**
 * The sites before and after `self` in the member list, which wraps around; `self` is matched by
 * its host, with or without www. Null if the list isn't one, or `self` isn't in it or is alone.
 */
export function ringNeighbors(members: unknown, self: string): { prev: RingSite; next: RingSite } | null {
  if (!Array.isArray(members)) return null
  const sites = members.map(asSite).filter((s) => s !== null)
  const host = hostOf(new URL(self))
  const i = sites.findIndex((s) => s.host === host)
  if (i === -1 || sites.length < 2) return null
  const at = (j: number): RingSite => {
    const { title, url } = sites[(j + sites.length) % sites.length]!
    return { title, url }
  }
  return { prev: at(i - 1), next: at(i + 1) }
}

const LABEL = { prev: 'Previous site in Polyring', next: 'Next site in Polyring' }

/** Fills in and shows the ring's `a[data-ring]` arrows in `.ring[data-members]`, from the list at that URL. */
export async function revealRing(self: string, root: ParentNode = document): Promise<void> {
  const ring = root.querySelector<HTMLElement>('.ring[data-members]')
  if (!ring?.dataset.members) return
  let members: unknown
  try {
    const res = await fetch(ring.dataset.members, { credentials: 'omit' })
    if (!res.ok) return
    members = await res.json()
  } catch {
    return // offline, blocked or not JSON: the arrows stay hidden, by design
  }
  const sites = ringNeighbors(members, self)
  if (!sites) return
  for (const side of ['prev', 'next'] as const) {
    const a = ring.querySelector<HTMLAnchorElement>(`a[data-ring="${side}"]`)
    if (!a) continue
    a.href = sites[side].url
    a.title = sites[side].title
    a.setAttribute('aria-label', `${LABEL[side]}: ${sites[side].title}`)
    a.hidden = false
  }
}
