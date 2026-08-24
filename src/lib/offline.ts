import React from 'react'

/* navigator.onLine은 네트워크 어댑터 상태만 보고 실제 인터넷 연결은 보장 안 한다.
   그래도 UI 표시·동기화 트리거용으로는 충분하고, 실제 성공/실패는 각 fetch의
   try/catch가 최종 판단하므로 이 값이 틀려도(예: 와이파이는 잡히는데 인터넷은 안 됨)
   로컬 폴백 로직이 안전망 역할을 한다. */
export function useOnline() {
  const [online, setOnline] = React.useState(navigator.onLine)
  React.useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    addEventListener('online', on)
    addEventListener('offline', off)
    return () => {
      removeEventListener('online', on)
      removeEventListener('offline', off)
    }
  }, [])
  return online
}

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 저장공간이 꽉 찼거나 프라이빗 모드 등 — 오프라인 큐가 하나 유실되는 것보다
       앱이 죽는 게 더 나쁘므로 조용히 무시한다 */
  }
}

/* 여러 곳(랭킹 제출, 상품 뽑기/관리)에서 각자 pending 큐를 동기화해야 하므로,
   'online' 이벤트마다 등록된 동기화 함수를 전부 한 번씩 돌리는 공용 창구.
   재접속 직후 첫 시도가 실패할 수 있어(네트워크 완전 복구 전) 주기적으로도 재시도한다. */
type Syncer = () => Promise<void>
const syncers = new Set<Syncer>()
let retryTimer: ReturnType<typeof setInterval> | null = null

export function registerSyncer(fn: Syncer) {
  syncers.add(fn)
  return () => syncers.delete(fn)
}

async function runAllSyncers() {
  for (const fn of syncers) {
    try {
      await fn()
    } catch {
      /* 개별 syncer가 알아서 실패 항목을 큐에 남긴다 */
    }
  }
}

export function startSyncLoop() {
  void runAllSyncers()
  addEventListener('online', () => void runAllSyncers())
  if (retryTimer) return
  retryTimer = setInterval(() => {
    if (navigator.onLine) void runAllSyncers()
  }, 20000)
}
