/** Phrase-sized cuts for live interpret. Prefer stable phrases over tiny scraps. */
export const LIVE_CHUNK = {
  /** Commit when this many leading words stay unchanged briefly. */
  targetWords: 18,
  /** Do not stable-cut below this. */
  minWords: 12,
  /** Hard cap for a single force cut. */
  maxWords: 28,
  /** Drop scraps shorter than this (except stop flush). */
  minEnqueueWords: 8,
  /** Leading words must stay unchanged this long before a cut (ms). */
  prefixStableMs: 420,
  /** After a pause, flush leftover interim (ms). */
  pauseFlushMs: 750,
}

export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0
}

export function takeFinishedSentences(pending: string): { finished: string[]; rest: string } {
  const text = pending.trim()
  if (!text) return { finished: [], rest: '' }

  const finished: string[] = []
  let lastCut = 0
  const re = /[.?!。？！]/gu
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null) {
    const end = match.index + match[0].length
    const chunk = text.slice(lastCut, end).trim()
    if (chunk) finished.push(chunk)
    lastCut = end
  }
  return { finished, rest: text.slice(lastCut).trim() }
}

function forceCutOnce(text: string): { chunk: string; rest: string } | null {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length < LIVE_CHUNK.maxWords) return null

  const leave = Math.max(LIVE_CHUNK.minWords, 4)
  const idx = Math.min(LIVE_CHUNK.targetWords, words.length - leave)
  if (idx < LIVE_CHUNK.minWords) return null
  return {
    chunk: words.slice(0, idx).join(' '),
    rest: words.slice(idx).join(' '),
  }
}

/**
 * Pull translate-ready pieces from text that is already considered commitable
 * (finals, or a stable interim prefix / pause flush).
 */
export function takeCommitable(
  pending: string,
  opts: { forceAll?: boolean } = {},
): { finished: string[]; rest: string } {
  let { finished, rest } = takeFinishedSentences(pending)

  while (true) {
    const cut = forceCutOnce(rest)
    if (!cut) break
    finished.push(cut.chunk)
    rest = cut.rest
  }

  if (opts.forceAll) {
    const trimmed = rest.trim()
    if (trimmed) finished.push(trimmed)
    return { finished, rest: '' }
  }

  return { finished, rest }
}

/** Leading phrase candidate for stable-prefix cutting. */
export function leadingPhrase(text: string, words = LIVE_CHUNK.targetWords): string {
  const list = text.trim().split(/\s+/).filter(Boolean)
  if (list.length < LIVE_CHUNK.minWords) return ''
  const n = Math.min(words, list.length)
  if (n < LIVE_CHUNK.minWords) return ''
  return list.slice(0, n).join(' ')
}

export function isWorthTranslating(text: string, force = false): boolean {
  if (!text.trim()) return false
  if (force) return wordCount(text) >= 4
  return wordCount(text) >= LIVE_CHUNK.minEnqueueWords
}
