import { fetch as tauriFetch } from '@tauri-apps/plugin-http'
import { DEFAULT_MODEL } from './languages'

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

/** Vite browser uses `/ollama` proxy; Tauri talks to Ollama directly. */
function ollamaBase(): string {
  if (import.meta.env.VITE_OLLAMA_BASE) return import.meta.env.VITE_OLLAMA_BASE
  if (isTauri() || import.meta.env.PROD) return 'http://127.0.0.1:11434'
  return '/ollama'
}

async function ollamaFetch(input: string, init?: RequestInit): Promise<Response> {
  if (isTauri()) {
    return tauriFetch(input, init)
  }
  return fetch(input, init)
}

export type OllamaStatus = {
  ok: boolean
  models: string[]
  hasTranslateModel: boolean
  error?: string
}

export type TranslateOptions = {
  text: string
  targetLang: string
  sourceLang?: string | null
  form?: 'plain' | 'polite' | null
  context?: string
  glossaryLines?: string[]
  model?: string
  signal?: AbortSignal
}

function systemPrompt(opts: TranslateOptions): string {
  const lines = ['[plamo-translate]', `target_lang=${opts.targetLang}`]
  if (opts.sourceLang) lines.push(`source_lang=${opts.sourceLang}`)
  if (opts.form && opts.targetLang === 'ja') lines.push(`form=${opts.form}`)
  for (const entry of opts.glossaryLines ?? []) {
    const trimmed = entry.trim()
    if (trimmed) lines.push(`glossary=${trimmed}`)
  }
  const context = opts.context?.trim()
  if (context) {
    lines.push('---')
    lines.push(context)
  }
  return lines.join('\n')
}

export async function checkOllama(): Promise<OllamaStatus> {
  try {
    const res = await ollamaFetch(`${ollamaBase()}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    })
    if (!res.ok) {
      return { ok: false, models: [], hasTranslateModel: false, error: `Ollama HTTP ${res.status}` }
    }
    const data = (await res.json()) as { models?: { name: string }[] }
    const models = (data.models ?? []).map((m) => m.name)
    const hasTranslateModel = models.some(
      (name) => name.includes('plamo-3-translate') || name === DEFAULT_MODEL,
    )
    return { ok: true, models, hasTranslateModel }
  } catch (error) {
    return {
      ok: false,
      models: [],
      hasTranslateModel: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export async function translateText(opts: TranslateOptions): Promise<string> {
  const model = opts.model ?? DEFAULT_MODEL
  const res = await ollamaFetch(`${ollamaBase()}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: opts.signal,
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: 'system', content: systemPrompt(opts) },
        { role: 'user', content: opts.text },
      ],
    }),
  })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`翻訳に失敗しました (${res.status}): ${body.slice(0, 240)}`)
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const content = data.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('訳文が空でした')
  return content
}
