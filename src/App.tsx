import { useCallback, useEffect, useState } from 'react'
import { StatusBar } from './components/StatusBar'
import { checkOllama, type OllamaStatus } from './lib/ollama'
import { ChatView } from './views/ChatView'
import { LiveView } from './views/LiveView'
import { TranslateView } from './views/TranslateView'

type Tab = 'translate' | 'chat' | 'live'

export default function App() {
  const [tab, setTab] = useState<Tab>('translate')
  const [status, setStatus] = useState<OllamaStatus | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const refresh = useCallback(async () => {
    setRefreshing(true)
    setStatus(await checkOllama())
    setRefreshing(false)
  }, [])

  useEffect(() => {
    void refresh()
    const id = window.setInterval(() => void refresh(), 15000)
    return () => window.clearInterval(id)
  }, [refresh])

  return (
    <div className="app-shell">
      <aside className="rail">
        <div className="brand">
          <span className="brand-mark">PLaMo</span>
          <span className="brand-sub">PLaMo3Translate-Desktop</span>
        </div>
        <nav className="nav">
          <button type="button" className={tab === 'translate' ? 'active' : ''} onClick={() => setTab('translate')}>
            翻訳
          </button>
          <button type="button" className={tab === 'chat' ? 'active' : ''} onClick={() => setTab('chat')}>
            会話
          </button>
          <button type="button" className={tab === 'live' ? 'active' : ''} onClick={() => setTab('live')}>
            逐次通訳
          </button>
        </nav>
        <p className="rail-note">Built with PLaMo</p>
        <p className="rail-note subtle">Desktop · Ollama</p>
      </aside>
      <main className="main">
        <StatusBar status={status} refreshing={refreshing} onRefresh={() => void refresh()} />
        <div className="main-body">
          {tab === 'translate' && <TranslateView />}
          {tab === 'chat' && <ChatView />}
          {tab === 'live' && <LiveView />}
        </div>
      </main>
    </div>
  )
}
