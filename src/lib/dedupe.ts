export function normalizeSource(text: string): string {
  return text
    .toLowerCase()
    .replace(/[“”"'’`]/g, '')
    .replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function commonNormalizedPrefix(a: string, b: string): string {
  const left = normalizeSource(a).split(' ').filter(Boolean)
  const right = normalizeSource(b).split(' ').filter(Boolean)
  const n = Math.min(left.length, right.length)
  let i = 0
  while (i < n && left[i] === right[i]) i += 1
  return left.slice(0, i).join(' ')
}

/** Return the original-text suffix after a normalized word prefix. */
export function sliceAfterNormalizedPrefix(text: string, normalizedPrefix: string): string {
  const approx = text.trim().replace(/\s+/g, ' ')
  if (!normalizedPrefix) return approx
  const words = approx.split(' ').filter(Boolean)
  const prefixWords = normalizedPrefix.split(' ').filter(Boolean)
  if (prefixWords.length === 0) return approx
  if (prefixWords.length >= words.length) return ''

  const head = normalizeSource(words.slice(0, prefixWords.length).join(' '))
  if (head === normalizedPrefix) {
    return words.slice(prefixWords.length).join(' ').trim()
  }

  let matched = 0
  for (let i = 0; i < words.length && matched < prefixWords.length; i += 1) {
    if (normalizeSource(words[i]!) === prefixWords[matched]) matched += 1
    else break
  }
  return matched === prefixWords.length ? words.slice(matched).join(' ').trim() : approx
}

function wordSet(text: string): Set<string> {
  return new Set(normalizeSource(text).split(' ').filter(Boolean))
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1
  let inter = 0
  for (const w of a) if (b.has(w)) inter += 1
  const union = a.size + b.size - inter
  return union === 0 ? 0 : inter / union
}

/**
 * Drop text that was already emitted. Prefer stripping the longest common
 * prefix against prior emits so growing STT hypotheses don't retranslate.
 */
export function novelSource(text: string, emitted: Iterable<string>): string {
  const normalized = normalizeSource(text)
  if (!normalized) return ''
  const emittedList = [...emitted].filter(Boolean)

  for (const prev of emittedList) {
    if (normalized === prev) return ''
    // Already translated a longer string that starts with this — skip short revisit.
    if (prev.startsWith(normalized) && prev.length > normalized.length) return ''
    // This whole phrase is inside an earlier emit.
    if (prev.includes(normalized) && normalized.split(' ').length >= 5) return ''
  }

  let bestPrefix = ''
  for (const prev of emittedList) {
    const cp = commonNormalizedPrefix(prev, normalized)
    const cpWords = cp ? cp.split(' ').length : 0
    if (cpWords >= 4 && cp.length > bestPrefix.length) bestPrefix = cp
    if (normalized.startsWith(prev) && prev.length > bestPrefix.length) bestPrefix = prev
  }

  let candidate = bestPrefix ? sliceAfterNormalizedPrefix(text, bestPrefix) : text.trim()
  const candidateNorm = normalizeSource(candidate)
  if (!candidateNorm) return ''

  // Near-duplicate with small wording drift.
  const candidateWords = wordSet(candidateNorm)
  for (const prev of emittedList) {
    const prevWords = wordSet(prev)
    const score = jaccard(candidateWords, prevWords)
    if (score >= 0.78) {
      // If mostly overlap, only keep words clearly beyond prev length.
      if (candidateNorm.split(' ').length <= prev.split(' ').length + 2) return ''
      const cp = commonNormalizedPrefix(prev, candidateNorm)
      if (cp.split(' ').length >= Math.min(6, prev.split(' ').length - 1)) {
        candidate = sliceAfterNormalizedPrefix(candidate, cp)
        if (!normalizeSource(candidate)) return ''
      }
    }
  }

  return candidate.trim()
}
