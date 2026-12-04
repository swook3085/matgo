/** localStorage가 막힌 환경(사생활 보호 모드 등)에서도 죽지 않게 감싼다 */
export function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 저장 실패는 플레이를 막지 않는다
  }
}

export const localDate = (): string => new Date().toLocaleDateString('sv-SE')
