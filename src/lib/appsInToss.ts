import { Game, GoogleAdMob, SafeArea, getUserKeyForGame } from '@apps-in-toss/web-framework'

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

// 앱인토스 콘솔(수익화 > 인앱 광고)에서 발급받은 실제 adGroupId 로 교체 가능
// 기본값은 토스 공식 테스트용 광고 그룹 ID
const TOSS_AD_GROUP_REWARDED: string =
  (import.meta.env.VITE_TOSS_AD_REWARDED as string | undefined) || ''
const TOSS_AD_GROUP_INTERSTITIAL: string =
  (import.meta.env.VITE_TOSS_AD_INTERSTITIAL as string | undefined) || ''

let cachedUserHash: string | null = null
let rewardedLoaded = false
let interstitialLoaded = false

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

function loadTossAd(adGroupId: string): Promise<boolean> {
  if (!IS_APPS_IN_TOSS) return Promise.resolve(false)
  if (typeof GoogleAdMob?.loadAppsInTossAdMob?.isSupported === 'function' && !GoogleAdMob.loadAppsInTossAdMob.isSupported()) {
    return Promise.resolve(false)
  }
  return new Promise<boolean>((resolve) => {
    let settled = false
    let cleanup: (() => void) | undefined
    const done = (ok: boolean) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { cleanup?.() } catch { /* ignore */ }
      resolve(ok)
    }
    const timer = setTimeout(() => done(false), 8000)
    try {
      cleanup = GoogleAdMob.loadAppsInTossAdMob({
        options: { adGroupId },
        onEvent: (ev) => {
          if (ev.type === 'loaded') done(true)
        },
        onError: () => done(false),
      })
    } catch {
      done(false)
    }
  })
}

export function preloadTossAds(): void {
  if (!IS_APPS_IN_TOSS) return
  if (!TOSS_AD_GROUP_REWARDED && !TOSS_AD_GROUP_INTERSTITIAL) return
  if (TOSS_AD_GROUP_REWARDED) void loadTossAd(TOSS_AD_GROUP_REWARDED).then((ok) => { rewardedLoaded = ok })
  if (TOSS_AD_GROUP_INTERSTITIAL) void loadTossAd(TOSS_AD_GROUP_INTERSTITIAL).then((ok) => { interstitialLoaded = ok })
}

export async function showTossRewardedAd(): Promise<boolean> {
  if (!IS_APPS_IN_TOSS || !TOSS_AD_GROUP_REWARDED) return true
  if (typeof GoogleAdMob?.showAppsInTossAdMob?.isSupported === 'function' && !GoogleAdMob.showAppsInTossAdMob.isSupported()) {
    return true
  }
  if (!rewardedLoaded) {
    rewardedLoaded = await loadTossAd(TOSS_AD_GROUP_REWARDED)
  }
  if (!rewardedLoaded) {
    // 광고 인벤토리 미충족/테스트 환경 폴백 — 플레이 차단 방지
    return true
  }

  return new Promise<boolean>((resolve) => {
    let settled = false
    let earned = false
    let cleanup: (() => void) | undefined
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { cleanup?.() } catch { /* ignore */ }
      window.dispatchEvent(new CustomEvent('gm-sdk-event', { detail: { name: 'SDK_GAME_START' } }))
      rewardedLoaded = false
      void loadTossAd(TOSS_AD_GROUP_REWARDED).then((loaded) => { rewardedLoaded = loaded })
      resolve(ok)
    }
    const timer = setTimeout(() => finish(earned || true), 45000)
    window.dispatchEvent(new CustomEvent('gm-sdk-event', { detail: { name: 'SDK_GAME_PAUSE' } }))
    try {
      cleanup = GoogleAdMob.showAppsInTossAdMob({
        options: { adGroupId: TOSS_AD_GROUP_REWARDED },
        onEvent: (ev) => {
          if (ev.type === 'userEarnedReward') earned = true
          if (ev.type === 'dismissed') finish(earned)
          if (ev.type === 'failedToShow') finish(true)
        },
        onError: () => finish(true),
      })
    } catch {
      finish(true)
    }
  })
}

export function showTossInterstitialAd(): void {
  if (!IS_APPS_IN_TOSS || !TOSS_AD_GROUP_INTERSTITIAL) return
  if (typeof GoogleAdMob?.showAppsInTossAdMob?.isSupported === 'function' && !GoogleAdMob.showAppsInTossAdMob.isSupported()) {
    return
  }
  if (!interstitialLoaded) {
    void loadTossAd(TOSS_AD_GROUP_INTERSTITIAL).then((ok) => { interstitialLoaded = ok })
    return
  }
  let cleanup: (() => void) | undefined
  const done = () => {
    try { cleanup?.() } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent('gm-sdk-event', { detail: { name: 'SDK_GAME_START' } }))
    interstitialLoaded = false
    void loadTossAd(TOSS_AD_GROUP_INTERSTITIAL).then((loaded) => { interstitialLoaded = loaded })
  }
  window.dispatchEvent(new CustomEvent('gm-sdk-event', { detail: { name: 'SDK_GAME_PAUSE' } }))
  try {
    cleanup = GoogleAdMob.showAppsInTossAdMob({
      options: { adGroupId: TOSS_AD_GROUP_INTERSTITIAL },
      onEvent: (ev) => {
        if (ev.type === 'dismissed' || ev.type === 'failedToShow') done()
      },
      onError: () => done(),
    })
  } catch {
    done()
  }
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
  preloadTossAds()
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
