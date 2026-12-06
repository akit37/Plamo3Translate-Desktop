import type { OllamaStatus } from '../lib/ollama'
import { DEFAULT_MODEL } from '../lib/languages'

type Props = {
  status: OllamaStatus | null
  refreshing: boolean
  onRefresh: () => void
}

export function StatusBar({ status, refreshing, onRefresh }: Props) {
  let label = 'Ollama を確認中…'
  let tone: 'ok' | 'warn' | 'bad' = 'warn'

  if (status) {
    if (!status.ok) {
      label = `Ollama 未接続 — brew services start ollama`
      tone = 'bad'
    } else if (!status.hasTranslateModel) {
      label = `モデル未取得 — ollama pull ${DEFAULT_MODEL}`
      tone = 'warn'
    } else {
      label = `Ollama 接続中 · ${DEFAULT_MODEL}`
      tone = 'ok'
    }
  }

  return (
    <div className={`status-bar tone-${tone}`}>
      <span>{label}</span>
      <button type="button" className="ghost" onClick={onRefresh} disabled={refreshing}>
        {refreshing ? '更新中' : '再確認'}
      </button>
    </div>
  )
}
