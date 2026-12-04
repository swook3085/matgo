import { read, write } from './storage'

export interface ISettings {
  speed: 'normal' | 'fast'
  vibration: boolean
  sound: boolean
  level: 'easy' | 'normal'
}

const KEY = 'matgo:settings'
const DEFAULTS: ISettings = { speed: 'normal', sound: true, vibration: false, level: 'normal' }

export const loadSettings = (): ISettings => ({ ...DEFAULTS, ...read<Partial<ISettings>>(KEY) })
export const saveSettings = (s: ISettings): void => write(KEY, s)
export const aiDelay = (s: ISettings): number => (s.speed === 'fast' ? 350 : 800)

let ctx: AudioContext | null = null

/** 효과음 파일 없이 짧은 음을 낸다 */
export function playTurnFeedback(freq = 520, ms = 80): void {
  const settings = loadSettings()
  if (settings.vibration) navigator.vibrate?.(35)
  if (!settings.sound) return
  try {
    ctx ??= new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = freq
    g.gain.value = 0.05
    o.connect(g).connect(ctx.destination)
    o.start()
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000)
    o.stop(ctx.currentTime + ms / 1000)
  } catch {
    // 소리를 못 내도 게임은 계속된다
  }
}
