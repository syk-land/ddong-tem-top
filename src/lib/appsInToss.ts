import { Game, SafeArea, getUserKeyForGame } from '@apps-in-toss/web-framework'

export const IS_APPS_IN_TOSS: boolean = (() => {
  if (typeof window === 'undefined') return false
  const host = window.location?.hostname ?? ''
  const ua = navigator.userAgent ?? ''
  if (/apps-in-toss|tossmini|toss\.im/i.test(host) || /TossApp/i.test(ua)) return true
  if (typeof (window as unknown as Record<string, unknown>).ReactNativeWebView !== 'undefined' && /Toss/i.test(ua)) return true
  try {
    return typeof Game?.setLeaderboardScore?.isSupported === 'function' && Game.setLeaderboardScore.isSupported()
  } catch {
    return false
  }
})()

let cachedUserHash: string | null = null

export function getTossUserHash(): string | null {
  return cachedUserHash
}

function applySafeAreaInsets(insets: { top?: number; bottom?: number; left?: number; right?: number } | null | undefined) {
  if (!insets || typeof document === 'undefined') return
  const root = document.documentElement
  if (typeof insets.top === 'number') root.style.setProperty('--ait-safe-top', `${insets.top}px`)
  if (typeof insets.bottom === 'number') root.style.setProperty('--ait-safe-bottom', `${insets.bottom}px`)
  if (typeof insets.left === 'number') root.style.setProperty('--ait-safe-left', `${insets.left}px`)
  if (typeof insets.right === 'number') root.style.setProperty('--ait-safe-right', `${insets.right}px`)
}

export async function initAppsInToss(): Promise<void> {
  if (typeof window === 'undefined' || !IS_APPS_IN_TOSS) return
  document.documentElement.classList.add('apps-in-toss')
  document.documentElement.lang = 'ko'
  try {
    applySafeAreaInsets(SafeArea.get())
    const sub = (SafeArea as unknown as { subscribe?: (cb: (i: { top: number; bottom: number; left: number; right: number }) => void) => void }).subscribe
    if (typeof sub === 'function') {
      sub((next) => applySafeAreaInsets(next))
    }
  } catch {
    // Non-Toss web environment
  }
  try {
    const res = await getUserKeyForGame()
    if (res && typeof res === 'object' && 'type' in res && res.type === 'HASH' && 'hash' in res) {
      cachedUserHash = String(res.hash)
      try {
        localStorage.setItem('ait_user_hash', cachedUserHash)
      } catch {
        // ignore storage error
      }
    }
  } catch {
    // Ignore outside Toss sandbox/app
  }
}

export async function submitTossLeaderboard(score: number): Promise<void> {
  if (!IS_APPS_IN_TOSS) return
  const safeScore = Math.max(0, Math.round(Number(score) || 0))
  if (safeScore <= 0) return
  try {
    await Game.setLeaderboardScore({ score: String(safeScore) })
  } catch {
    // Ignore outside Toss environment
  }
}

export async function openTossLeaderboard(): Promise<void> {
  if (!IS_APPS_IN_TOSS) return
  try {
    await Game.openLeaderboard()
  } catch {
    // Ignore outside Toss environment
  }
}
