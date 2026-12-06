export type Language = {
  code: string
  name: string
  englishName: string
  speechBcp47: string
}

export const LANGUAGES: Language[] = [
  { code: 'ja', name: '日本語', englishName: 'Japanese', speechBcp47: 'ja-JP' },
  { code: 'en', name: '英語', englishName: 'English', speechBcp47: 'en-US' },
  { code: 'zh-hans', name: '中国語（簡体）', englishName: 'Chinese (Simplified)', speechBcp47: 'zh-CN' },
  { code: 'zh-hant', name: '中国語（繁体）', englishName: 'Chinese (Traditional)', speechBcp47: 'zh-TW' },
  { code: 'ko', name: '韓国語', englishName: 'Korean', speechBcp47: 'ko-KR' },
  { code: 'fr', name: 'フランス語', englishName: 'French', speechBcp47: 'fr-FR' },
  { code: 'de', name: 'ドイツ語', englishName: 'German', speechBcp47: 'de-DE' },
  { code: 'es', name: 'スペイン語', englishName: 'Spanish', speechBcp47: 'es-ES' },
  { code: 'it', name: 'イタリア語', englishName: 'Italian', speechBcp47: 'it-IT' },
  { code: 'pt', name: 'ポルトガル語', englishName: 'Portuguese', speechBcp47: 'pt-BR' },
  { code: 'ru', name: 'ロシア語', englishName: 'Russian', speechBcp47: 'ru-RU' },
  { code: 'vi', name: 'ベトナム語', englishName: 'Vietnamese', speechBcp47: 'vi-VN' },
  { code: 'th', name: 'タイ語', englishName: 'Thai', speechBcp47: 'th-TH' },
  { code: 'id', name: 'インドネシア語', englishName: 'Indonesian', speechBcp47: 'id-ID' },
  { code: 'hi', name: 'ヒンディー語', englishName: 'Hindi', speechBcp47: 'hi-IN' },
  { code: 'ar', name: 'アラビア語', englishName: 'Arabic', speechBcp47: 'ar-SA' },
]

export const DEFAULT_MODEL = 'hf.co/pfnet/plamo-3-translate-2b-GGUF:Q4_K_M'

export function languageByCode(code: string): Language | undefined {
  return LANGUAGES.find((l) => l.code === code)
}
