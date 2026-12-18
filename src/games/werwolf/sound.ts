// Little sounds without any files. Browsers only allow sound after a tap, so the
// game calls unlockAudio() on the first one.

let context: AudioContext | undefined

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

/** A long, rising chime: "the night is over, everyone open your eyes". */
export function chime() {
  if (!context || context.state !== 'running') return
  const start = context.currentTime + 0.05
  ;[523.25, 659.25, 783.99, 1046.5].forEach((frequency, i) => {
    const oscillator = context!.createOscillator()
    const gain = context!.createGain()
    const at = start + i * 0.28
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.35, at + 0.04)
    gain.gain.exponentialRampToValueAtTime(0.001, at + 1.1)
    oscillator.connect(gain).connect(context!.destination)
    oscillator.start(at)
    oscillator.stop(at + 1.2)
  })
}

/** One or two soft notes: "the next one is up", every phone together. */
export function soft(count: number) {
  if (!context || context.state !== 'running') return
  const start = context.currentTime + 0.05
  for (let i = 0; i < count; i++) {
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const at = start + i * 0.5
    oscillator.type = 'triangle'
    oscillator.frequency.value = 440
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.3, at + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.7)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(at)
    oscillator.stop(at + 0.8)
  }
}
