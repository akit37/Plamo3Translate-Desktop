type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives?: number
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionEventLike = {
  resultIndex: number
  results: {
    length: number
    [index: number]: {
      isFinal: boolean
      length: number
      [index: number]: { transcript: string }
    }
  }
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function speechRecognitionAvailable(): boolean {
  return getRecognitionCtor() !== null
}

export type LiveListenHandle = {
  stop: () => void
}

export type LiveListenUpdate = {
  finalDelta: string
  interim: string
}

/**
 * Continuous listen for seminar-style audio.
 * Keep continuous=true for capture quality; restart carefully when Chrome ends a session.
 */
export function startLiveListen(options: {
  lang: string
  onUpdate: (update: LiveListenUpdate) => void
  onError: (message: string) => void
}): LiveListenHandle | null {
  const maybeCtor = getRecognitionCtor()
  if (!maybeCtor) {
    options.onError('このブラウザは音声認識に対応していません（Chrome 推奨）')
    return null
  }
  const RecognitionCtor: SpeechRecognitionCtor = maybeCtor

  let stopped = false
  let processedFinalCount = 0
  let restartTimer: number | null = null
  let recognition = createRecognition()

  function createRecognition(): SpeechRecognitionLike {
    const next = new RecognitionCtor()
    next.lang = options.lang
    next.continuous = true
    next.interimResults = true
    if ('maxAlternatives' in next) next.maxAlternatives = 1

    next.onresult = (event) => {
      let finalDelta = ''
      let interim = ''
      let finalCount = 0
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i]
        const piece = result[0]?.transcript ?? ''
        if (result.isFinal) {
          if (i >= processedFinalCount) finalDelta += piece
          finalCount += 1
        } else {
          interim += piece
        }
      }
      processedFinalCount = finalCount
      const update = {
        finalDelta: finalDelta.replace(/\s+/g, ' ').trim(),
        interim: interim.replace(/\s+/g, ' ').trim(),
      }
      // Don't do heavy UI work inside the recognizer callback.
      queueMicrotask(() => {
        if (stopped) return
        try {
          options.onUpdate(update)
        } catch (error) {
          options.onError(error instanceof Error ? error.message : String(error))
        }
      })
    }

    next.onerror = (event) => {
      if (stopped) return
      if (event.error === 'not-allowed') {
        stopped = true
        clearRestartTimer()
        options.onError('マイクの許可が必要です')
        return
      }
      // no-speech / aborted / network → onend restarts
    }

    next.onend = () => {
      processedFinalCount = 0
      if (stopped) return
      scheduleRestart(0)
    }

    return next
  }

  function clearRestartTimer() {
    if (restartTimer !== null) {
      window.clearTimeout(restartTimer)
      restartTimer = null
    }
  }

  function scheduleRestart(attempt: number) {
    if (stopped) return
    if (restartTimer !== null) return
    const delay = Math.min(60 + attempt * 120, 800)
    restartTimer = window.setTimeout(() => {
      restartTimer = null
      if (stopped) return
      try {
        recognition.start()
      } catch {
        try {
          recognition.onresult = null
          recognition.onerror = null
          recognition.onend = null
          recognition.abort()
        } catch {
          /* ignore */
        }
        recognition = createRecognition()
        if (attempt < 8) scheduleRestart(attempt + 1)
        else options.onError('音声認識の再開に失敗しました。停止→開始を試してください。')
      }
    }, delay)
  }

  try {
    recognition.start()
  } catch (error) {
    options.onError(error instanceof Error ? error.message : String(error))
    return null
  }

  return {
    stop: () => {
      stopped = true
      clearRestartTimer()
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      try {
        recognition.stop()
      } catch {
        /* ignore */
      }
      try {
        recognition.abort()
      } catch {
        /* ignore */
      }
    },
  }
}

export function speak(text: string, lang: string): void {
  window.speechSynthesis.cancel()
  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = lang
  const voices = window.speechSynthesis.getVoices()
  const match = voices.find((v) => v.lang === lang) ?? voices.find((v) => v.lang.startsWith(lang.slice(0, 2)))
  if (match) utter.voice = match
  window.speechSynthesis.speak(utter)
}

export function stopSpeaking(): void {
  window.speechSynthesis.cancel()
}
