// Little sounds without any files, on the screen device only. Browsers only
// allow sound after a tap, so the game calls unlockAudio() on the first one.

const KEY = 'quizbrett:muted'
let context: AudioContext | undefined

export function isMuted(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setMuted(muted: boolean) {
  try {
    localStorage.setItem(KEY, muted ? '1' : '0')
  } catch {
    // The setting is only kept for this visit.
  }
}

export function unlockAudio() {
  try {
    const Context =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Context) return
    context ??= new Context()
    void context.resume()
  } catch {
    // No sound, no problem: the screen says the same.
  }
}

function tone(frequency: number, at: number, length: number, type: OscillatorType, volume: number) {
  if (!context || context.state !== 'running') return
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const start = context.currentTime + at
  oscillator.type = type
  oscillator.frequency.value = frequency
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(volume, start + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.001, start + length)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(start)
  oscillator.stop(start + length + 0.05)
}

/** Quiet by design: the room is talking. */
export function playGood() {
  if (isMuted()) return
  tone(659.25, 0, 0.25, 'sine', 0.12)
  tone(880, 0.12, 0.35, 'sine', 0.12)
}

export function playBad() {
  if (isMuted()) return
  tone(196, 0, 0.35, 'triangle', 0.14)
}

export function playTimeUp() {
  if (isMuted()) return
  for (let i = 0; i < 3; i++) tone(740, i * 0.3, 0.2, 'square', 0.06)
}
