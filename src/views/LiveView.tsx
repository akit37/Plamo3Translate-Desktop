import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  commonNormalizedPrefix,
  normalizeSource,
  novelSource,
  sliceAfterNormalizedPrefix,
} from '../lib/dedupe'
import { LANGUAGES, languageByCode } from '../lib/languages'
import { translateText } from '../lib/ollama'
import {
  LIVE_CHUNK,
  isWorthTranslating,
  leadingPhrase,
  takeCommitable,
} from '../lib/segment'
import { speechRecognitionAvailable, startLiveListen } from '../lib/speech'

type Caption = {
  id: string
  source: string
  translation: string
  status: 'pending' | 'done' | 'error'
}

type QueueItem = {
  id: string
  text: string
}

function paint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
}

export function LiveView() {
  const [listenLang, setListenLang] = useState('en')
  const [running, setRunning] = useState(false)
  const [committed, setCommitted] = useState('')
  const [pending, setPending] = useState('')
  const [interim, setInterim] = useState('')
  const [captions, setCaptions] = useState<Caption[]>([])
  const [queueDepth, setQueueDepth] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const listenRef = useRef<ReturnType<typeof startLiveListen>>(null)
  const pendingRef = useRef('')
  const interimConsumedRef = useRef('')
  const interimLiveRef = useRef('')
  const stablePrefixRef = useRef('')
  const stablePrefixSinceRef = useRef(0)
  const pauseTimer = useRef<number | null>(null)
  const queueRef = useRef<QueueItem[]>([])
  const emittedRef = useRef(new Set<string>())
  const drainingRef = useRef(false)
  const runIdRef = useRef(0)
  const committedEnd = useRef<HTMLDivElement>(null)
  const captionEnd = useRef<HTMLDivElement>(null)
  const listenLangRef = useRef(listenLang)

  useEffect(() => {
    listenLangRef.current = listenLang
  }, [listenLang])

  useEffect(() => {
    committedEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [committed])

  useEffect(() => {
    captionEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [captions])

  useEffect(
    () => () => {
      listenRef.current?.stop()
      if (pauseTimer.current) window.clearTimeout(pauseTimer.current)
    },
    [],
  )

  function enqueue(chunks: string[], opts: { force?: boolean } = {}): string[] {
    const accepted: QueueItem[] = []
    const acceptedTexts: string[] = []
    for (const raw of chunks) {
      if (!isWorthTranslating(raw, opts.force)) continue
      const novel = novelSource(raw, emittedRef.current)
      if (!novel) continue
      if (!isWorthTranslating(novel, opts.force)) continue
      const key = normalizeSource(novel)
      if (!key) continue
      if (queueRef.current.some((q) => normalizeSource(q.text) === key)) continue
      emittedRef.current.add(key)
      const fullKey = normalizeSource(raw)
      if (fullKey) emittedRef.current.add(fullKey)
      const item = { id: crypto.randomUUID(), text: novel }
      accepted.push(item)
      acceptedTexts.push(novel)
    }
    if (accepted.length === 0) return []

    queueRef.current.push(...accepted)
    setQueueDepth(queueRef.current.length)
    flushSync(() => {
      setCaptions((prev) => [
        ...prev,
        ...accepted.map((item) => ({
          id: item.id,
          source: item.text,
          translation: '',
          status: 'pending' as const,
        })),
      ])
    })
    void drain()
    return acceptedTexts
  }

  async function drain() {
    if (drainingRef.current) return
    drainingRef.current = true
    const runId = runIdRef.current
    setBusy(true)
    while (queueRef.current.length > 0) {
      if (runId !== runIdRef.current) break
      const next = queueRef.current.shift()!
      setQueueDepth(queueRef.current.length)
      try {
        const translation = await translateText({
          text: next.text,
          sourceLang: listenLangRef.current,
          targetLang: 'ja',
          form: 'polite',
        })
        if (runId !== runIdRef.current) break
        flushSync(() => {
          setCaptions((prev) =>
            prev.map((c) => (c.id === next.id ? { ...c, translation, status: 'done' as const } : c)),
          )
        })
      } catch (e) {
        if (runId !== runIdRef.current) break
        flushSync(() => {
          setCaptions((prev) =>
            prev.map((c) =>
              c.id === next.id
                ? { ...c, translation: '（訳せませんでした）', status: 'error' as const }
                : c,
            ),
          )
        })
        setError(e instanceof Error ? e.message : String(e))
      }
      await paint()
    }
    drainingRef.current = false
    if (runId === runIdRef.current) {
      setBusy(false)
      setQueueDepth(queueRef.current.length)
    }
  }

  function appendCommitted(parts: string[]) {
    if (parts.length === 0) return
    flushSync(() => {
      setCommitted((prev) => {
        const joined = parts.join(' ')
        return prev ? `${prev} ${joined}` : joined
      })
    })
  }

  function showInterim(text: string) {
    interimLiveRef.current = text
    setInterim(text)
  }

  function clearAll() {
    runIdRef.current += 1
    if (pauseTimer.current) window.clearTimeout(pauseTimer.current)
    pauseTimer.current = null
    queueRef.current = []
    emittedRef.current = new Set()
    pendingRef.current = ''
    interimConsumedRef.current = ''
    interimLiveRef.current = ''
    stablePrefixRef.current = ''
    stablePrefixSinceRef.current = 0
    setQueueDepth(0)
    setCaptions([])
    setCommitted('')
    setPending('')
    setInterim('')
    setBusy(false)
    setError(null)
    drainingRef.current = false
  }

  function commitFromPending(forceAll: boolean) {
    const current = pendingRef.current.trim()
    if (!current) return
    const { finished, rest } = takeCommitable(current, { forceAll })
    const accepted = enqueue(finished, { force: forceAll })
    appendCommitted(accepted)
    pendingRef.current = rest
    setPending(rest)
  }

  function markInterimConsumed(accepted: string[]) {
    if (accepted.length === 0) return
    const added = normalizeSource(accepted.join(' '))
    const prev = interimConsumedRef.current
    interimConsumedRef.current = prev ? `${prev} ${added}`.trim() : added
  }

  function alignConsumed(hypNorm: string) {
    let consumed = interimConsumedRef.current
    if (consumed && !hypNorm.startsWith(consumed)) {
      consumed = commonNormalizedPrefix(consumed, hypNorm)
      interimConsumedRef.current = consumed
    }
    return consumed
  }

  /** Cut only when the leading phrase stops changing — avoids growing repeats. */
  function considerStablePrefixCut(hyp: string) {
    const hypNorm = normalizeSource(hyp)
    if (!hypNorm) {
      interimConsumedRef.current = ''
      stablePrefixRef.current = ''
      showInterim('')
      return
    }

    const consumed = alignConsumed(hypNorm)
    const remainder = sliceAfterNormalizedPrefix(hyp, consumed)
    showInterim(remainder)
    if (!remainder) {
      stablePrefixRef.current = ''
      return
    }

    const phrase = leadingPhrase(remainder, LIVE_CHUNK.targetWords)
    if (!phrase) {
      stablePrefixRef.current = ''
      return
    }

    const phraseNorm = normalizeSource(phrase)
    const now = Date.now()
    if (phraseNorm !== stablePrefixRef.current) {
      stablePrefixRef.current = phraseNorm
      stablePrefixSinceRef.current = now
      return
    }

    if (now - stablePrefixSinceRef.current < LIVE_CHUNK.prefixStableMs) return

    // Always advance past this stable prefix so STT growth/loops can't reslice it.
    const accepted = enqueue([phrase])
    markInterimConsumed([phrase])
    appendCommitted(accepted)
    stablePrefixRef.current = ''
    stablePrefixSinceRef.current = 0
    showInterim(sliceAfterNormalizedPrefix(hyp, interimConsumedRef.current))
  }

  function flushInterimPause() {
    const hyp = interimLiveRef.current.trim()
    if (!hyp) {
      interimConsumedRef.current = ''
      stablePrefixRef.current = ''
      showInterim('')
      return
    }
    const { finished } = takeCommitable(hyp, { forceAll: true })
    const accepted = enqueue(finished, { force: true })
    appendCommitted(accepted)
    interimConsumedRef.current = ''
    stablePrefixRef.current = ''
    stablePrefixSinceRef.current = 0
    showInterim('')
  }

  function bumpPauseTimer() {
    if (pauseTimer.current) window.clearTimeout(pauseTimer.current)
    pauseTimer.current = window.setTimeout(() => {
      commitFromPending(true)
      flushInterimPause()
    }, LIVE_CHUNK.pauseFlushMs)
  }

  function resetLiveScratch() {
    if (pauseTimer.current) window.clearTimeout(pauseTimer.current)
    pauseTimer.current = null
    pendingRef.current = ''
    interimConsumedRef.current = ''
    interimLiveRef.current = ''
    stablePrefixRef.current = ''
    stablePrefixSinceRef.current = 0
    setPending('')
    setInterim('')
    setError(null)
  }

  function start() {
    if (!speechRecognitionAvailable()) {
      setError('音声認識はこのブラウザでは使えません（Chrome 推奨）')
      return
    }
    // Keep listening/translation history; only Clear (or fresh page load) wipes logs.
    resetLiveScratch()

    const lang = languageByCode(listenLang)?.speechBcp47 ?? 'en-US'
    listenRef.current = startLiveListen({
      lang,
      onUpdate: ({ finalDelta, interim: hyp }) => {
        if (finalDelta) {
          interimConsumedRef.current = ''
          stablePrefixRef.current = ''
          stablePrefixSinceRef.current = 0
          showInterim('')
          const novelFinal = novelSource(finalDelta, emittedRef.current)
          if (novelFinal) {
            const pendingNorm = normalizeSource(pendingRef.current)
            const nextNorm = normalizeSource(novelFinal)
            let mergedPending: string
            if (!pendingNorm) mergedPending = novelFinal
            else if (nextNorm.startsWith(pendingNorm)) mergedPending = novelFinal
            else if (pendingNorm.startsWith(nextNorm)) mergedPending = pendingRef.current
            else mergedPending = `${pendingRef.current} ${novelFinal}`.replace(/\s+/g, ' ').trim()
            pendingRef.current = mergedPending
            setPending(mergedPending)
            commitFromPending(false)
          }
          bumpPauseTimer()
          return
        }

        if (hyp) {
          considerStablePrefixCut(hyp)
          bumpPauseTimer()
        } else {
          interimConsumedRef.current = ''
          stablePrefixRef.current = ''
          showInterim('')
        }
      },
      onError: (message) => setError(message),
    })
    setRunning(true)
  }

  function stop() {
    listenRef.current?.stop()
    listenRef.current = null
    if (pauseTimer.current) window.clearTimeout(pauseTimer.current)
    commitFromPending(true)
    flushInterimPause()
    setRunning(false)
  }

  const pendingDisplay =
    pending || interim || (running ? '聞き取り中…' : '認識中の文はここに出ます。')
  const translating = busy || captions.some((c) => c.status === 'pending')

  return (
    <div className="live-layout">
      <header className="panel-header compact">
        <h1>逐次通訳</h1>
        <div className="row gap toolbar">
          <select value={listenLang} disabled={running} onChange={(e) => setListenLang(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
          {queueDepth > 0 && <span className="badge">待ち {queueDepth}</span>}
          <button
            type="button"
            className={`toolbar-btn ${running ? 'danger' : 'primary'}`}
            onClick={running ? stop : start}
          >
            {running ? '停止' : '開始'}
          </button>
          <button
            type="button"
            className="toolbar-btn"
            disabled={captions.length === 0 && !committed && !pending && !interim}
            onClick={clearAll}
          >
            クリア
          </button>
        </div>
      </header>

      {error && <p className="error">{error}</p>}

      <div className="live-panes">
        <section className="live-source">
          <h2>聞き取り</h2>
          <div className="live-committed">
            {committed || <span className="muted">確定した原文がここに溜まっていきます。</span>}
            <div ref={committedEnd} />
          </div>
          <div className={`live-pending${interim && !pending ? ' is-interim' : ''}`}>{pendingDisplay}</div>
        </section>
        <section className="live-translation">
          <h2>日本語訳 {translating && <span className="spin">翻訳中</span>}</h2>
          <div className="live-captions">
            {captions.length === 0 && (
              <p className="muted">文が区切られるたびに、原文と訳がここに足されていきます。</p>
            )}
            {captions.map((c) => (
              <article key={c.id} className="caption">
                <div className="caption-source">{c.source}</div>
                <div className={`caption-text${c.status === 'pending' ? ' muted' : ''}`}>
                  {c.status === 'pending' ? '翻訳中…' : c.translation}
                </div>
              </article>
            ))}
            <div ref={captionEnd} />
          </div>
        </section>
      </div>
    </div>
  )
}
