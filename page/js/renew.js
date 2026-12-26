/* Opens the page again by itself when the hub on the server was updated, and goes on where it was */
const [TRIED, WAS] = ['meadow renewed', 'meadow was']

/** What was open before the page opened itself again, or {}. */
export function whereItWas(memory = window.sessionStorage) {
  try {
    const was = JSON.parse(memory.getItem(WAS))
    memory.removeItem(WAS)
    return was || {}
  } catch {
    return {}
  }
}

/** Knows which version this page belongs to: the first one that the server says, since the page came from it just before. */
export function createRenewal({ memory = window.sessionStorage, reload = () => window.location.reload() } = {}) {
  let own = null
  return {
    /** Loads the new page when there is one. Only once for each version, so a page that stays old for whatever reason does not do it again and again.
     * @param calm  whether nothing would be lost
     * @param was   what is open now */
    look(version, calm, was) {
      own ||= version
      if (!version || version === own || !calm()) return false
      try {
        if (memory.getItem(TRIED) === version) return false
        memory.setItem(TRIED, version)
        memory.setItem(WAS, JSON.stringify(was()))
      } catch {
        return false // without memory nobody knows that it was tried
      }
      reload()
      return true
    }
  }
}
