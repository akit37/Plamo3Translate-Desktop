import { useEffect, useRef, useState } from 'react'
import { LANGUAGES, languageByCode } from '../lib/languages'
import { translateText } from '../lib/ollama'
import { speak, speechRecognitionAvailable, startLiveListen, stopSpeaking } from '../lib/speech'

type Side = 'guest' | 'host'

type Bubble = {
  id: string
  from: Side
  source: string
  translation: string
  at: number
}

export function ChatView() {
  const [guestLang, setGuestLang] = useState('en')
  const [hostLang, setHostLang] = useState('ja')
  const [guestDraft, setGuestDraft] = useState('')
  const [hostDraft, setHostDraft] = useState('')
  const [bubbles, setBubbles] = useState<Bubble[]>([])
  const [tts, setTts] = useState(true)
  const [busySide, setBusySide] = useState<Side | null>(null)
  const [listening, setListening] = useState<Side | null>(null)
  const [error, setError] = useState<string | null>(null)
  const listenRef = useRef<ReturnType<typeof startLiveListen>>(null)

  useEffect(() => () => listenRef.current?.stop(), [])

  async function send(side: Side) {
    const draft = side === 'guest' ? guestDraft : hostDraft
    const text = draft.trim()
    if (!text || busySide) return

    const fromLang = side === 'guest' ? guestLang : hostLang
    const toLang = side === 'guest' ? hostLang : guestLang
    setBusySide(side)
    setError(null)
    try {
      const translation = await translateText({
        text,
        sourceLang: fromLang,
        targetLang: toLang,
        form: toLang === 'ja' ? 'polite' : null,
      })
      setBubbles((prev) => [
        ...prev,
        { id: crypto.randomUUID(), from: side, source: text, translation, at: Date.now() },
      ])
      if (side === 'guest') setGuestDraft('')
      else setHostDraft('')
      if (tts) {
        const speech = languageByCode(toLang)?.speechBcp47 ?? 'en-US'
        speak(translation, speech)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusySide(null)
    }
  }

  function toggleListen(side: Side) {
    if (listening === side) {
      listenRef.current?.stop()
      listenRef.current = null
      setListening(null)
      return
    }
    if (!speechRecognitionAvailable()) {
      setError('音声入力はこのブラウザでは使えません（Chrome 推奨）')
      return
    }
    listenRef.current?.stop()
    const lang = languageByCode(side === 'guest' ? guestLang : hostLang)?.speechBcp47 ?? 'en-US'
    const draftRef = { value: side === 'guest' ? guestDraft : hostDraft }
    listenRef.current = startLiveListen({
      lang,
      onUpdate: ({ finalDelta, interim }) => {
        if (finalDelta) {
          draftRef.value = `${draftRef.value} ${finalDelta}`.replace(/\s+/g, ' ').trim()
        }
        const shown = `${draftRef.value}${interim ? ` ${interim}` : ''}`.replace(/\s+/g, ' ').trim()
        if (side === 'guest') setGuestDraft(shown)
        else setHostDraft(shown)
      },
      onError: (message) => setError(message),
    })
    setListening(side)
  }

  return (
    <div className="chat-layout">
      <header className="panel-header compact">
        <div>
          <h1>会話（隣席）</h1>
          <p>左が相手、右が自分。向かい合わせではなく、並んで使う想定です。</p>
        </div>
        <div className="row gap">
          <label className="check">
            <input type="checkbox" checked={tts} onChange={(e) => setTts(e.target.checked)} />
            読み上げ
          </label>
          <button
            type="button"
            onClick={() => {
              stopSpeaking()
              setBubbles([])
            }}
            disabled={bubbles.length === 0}
          >
            クリア
          </button>
        </div>
      </header>

      {error && <p className="error">{error}</p>}

      <div className="chat-panes">
        <SideColumn
          title="相手"
          langLabelMode="english"
          languages={LANGUAGES.filter((l) => l.code !== 'ja')}
          lang={guestLang}
          onLang={setGuestLang}
          draft={guestDraft}
          onDraft={setGuestDraft}
          busy={busySide === 'guest'}
          listening={listening === 'guest'}
          onListen={() => toggleListen('guest')}
          onSend={() => void send('guest')}
          bubbles={bubbles}
          self="guest"
          placeholder="Type here… ⌘↵ to send"
        />
        <SideColumn
          title="自分"
          langLabelMode="local"
          languages={LANGUAGES}
          lang={hostLang}
          onLang={setHostLang}
          draft={hostDraft}
          onDraft={setHostDraft}
          busy={busySide === 'host'}
          listening={listening === 'host'}
          onListen={() => toggleListen('host')}
          onSend={() => void send('host')}
          bubbles={bubbles}
          self="host"
          placeholder="ここに入力… ⌘↵ で送信"
        />
      </div>
    </div>
  )
}

function SideColumn(props: {
  title: string
  langLabelMode: 'english' | 'local'
  languages: typeof LANGUAGES
  lang: string
  onLang: (code: string) => void
  draft: string
  onDraft: (v: string) => void
  busy: boolean
  listening: boolean
  onListen: () => void
  onSend: () => void
  bubbles: Bubble[]
  self: Side
  placeholder: string
}) {
  const threadEnd = useRef<HTMLDivElement>(null)
  useEffect(() => {
    threadEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [props.bubbles.length])

  return (
    <section className="chat-side">
      <div className="chat-side-top">
        <strong>{props.title}</strong>
        <select value={props.lang} onChange={(e) => props.onLang(e.target.value)}>
          {props.languages.map((l) => (
            <option key={l.code} value={l.code}>
              {props.langLabelMode === 'english' ? l.englishName : l.name}
            </option>
          ))}
        </select>
      </div>

      <div className="chat-thread">
        {props.bubbles.length === 0 && <p className="muted">ここに会話が並びます。</p>}
        {props.bubbles.map((b) => {
          const mine = b.from === props.self
          return (
            <div key={b.id} className={`bubble ${mine ? 'out' : 'in'}`}>
              <div className="bubble-primary">{mine ? b.source : b.translation}</div>
              <div className="bubble-secondary">{mine ? b.translation : b.source}</div>
            </div>
          )
        })}
        <div ref={threadEnd} />
      </div>

      <div className="chat-compose">
        <textarea
          rows={3}
          value={props.draft}
          onChange={(e) => props.onDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              props.onSend()
            }
          }}
          placeholder={props.placeholder}
        />
        <div className="row gap">
          <button type="button" className={props.listening ? 'danger' : ''} onClick={props.onListen}>
            {props.listening ? '音声停止' : '音声入力'}
          </button>
          <button type="button" className="primary grow" disabled={props.busy || !props.draft.trim()} onClick={props.onSend}>
            {props.busy ? '翻訳中…' : '送信'}
          </button>
        </div>
      </div>
    </section>
  )
}
