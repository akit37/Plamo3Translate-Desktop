import { useState } from 'react'
import { LANGUAGES } from '../lib/languages'
import { translateText } from '../lib/ollama'
import { speak, stopSpeaking } from '../lib/speech'

export function TranslateView() {
  const [sourceLang, setSourceLang] = useState<string>('')
  const [targetLang, setTargetLang] = useState('ja')
  const [form, setForm] = useState<'polite' | 'plain'>('polite')
  const [source, setSource] = useState('')
  const [context, setContext] = useState('')
  const [glossary, setGlossary] = useState('')
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function runTranslate() {
    const text = source.trim()
    if (!text || busy) return
    setBusy(true)
    setError(null)
    stopSpeaking()
    try {
      const translation = await translateText({
        text,
        targetLang,
        sourceLang: sourceLang || null,
        form: targetLang === 'ja' ? form : null,
        context,
        glossaryLines: glossary
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      })
      setResult(translation)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const targetSpeech = LANGUAGES.find((l) => l.code === targetLang)?.speechBcp47 ?? 'ja-JP'

  return (
    <div className="panel-stack">
      <header className="panel-header">
        <h1>翻訳</h1>
        <p>Ollama 上の PLaMo 3 Translate で、この Mac の中だけで訳します。</p>
      </header>

      <div className="row gap">
        <label className="field grow">
          <span>原文</span>
          <select value={sourceLang} onChange={(e) => setSourceLang(e.target.value)}>
            <option value="">自動</option>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="icon-btn"
          aria-label="言語を入れ替え"
          onClick={() => {
            if (!sourceLang) return
            setSourceLang(targetLang)
            setTargetLang(sourceLang)
          }}
        >
          ⇄
        </button>
        <label className="field grow">
          <span>訳文</span>
          <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span>原文</span>
        <textarea
          rows={8}
          value={source}
          onChange={(e) => setSource(e.target.value)}
          placeholder="翻訳したい文を入力"
        />
      </label>

      <details className="card soft">
        <summary>文脈・用語集</summary>
        <label className="field">
          <span>文脈</span>
          <textarea rows={2} value={context} onChange={(e) => setContext(e.target.value)} placeholder="状況や前後の説明" />
        </label>
        <label className="field">
          <span>用語集（1行に 原文 =&gt; 訳語）</span>
          <textarea rows={3} value={glossary} onChange={(e) => setGlossary(e.target.value)} placeholder="管理画面 => dashboard" />
        </label>
        {targetLang === 'ja' && (
          <div className="segmented">
            <button type="button" className={form === 'polite' ? 'active' : ''} onClick={() => setForm('polite')}>
              です・ます
            </button>
            <button type="button" className={form === 'plain' ? 'active' : ''} onClick={() => setForm('plain')}>
              だ・である
            </button>
          </div>
        )}
      </details>

      <button type="button" className="primary" disabled={busy || !source.trim()} onClick={runTranslate}>
        {busy ? '翻訳中…' : '翻訳する'}
      </button>

      {error && <p className="error">{error}</p>}

      {(result || busy) && (
        <div className="card">
          <p className="result-text">{result || '翻訳しています…'}</p>
          <div className="row gap">
            <button type="button" disabled={!result} onClick={() => navigator.clipboard.writeText(result)}>
              コピー
            </button>
            <button type="button" disabled={!result} onClick={() => speak(result, targetSpeech)}>
              読み上げ
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
