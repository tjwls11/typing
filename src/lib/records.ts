import { supabase } from './supabase'
import { readJSON, writeJSON, registerSyncer } from './offline'

export type Format = 'complete' | 'timeattack' | 'randomrush' | 'sprint'
export type Rank = {
  name: string
  school: string
  cpm: number
  time: number
  grade: string
  mode: Format
  date: string
}
type RecordPayload = {
  p_player_name: string
  p_school_name: string
  p_cpm: number
  p_time_seconds: number
  p_grade: string
  p_mode: string
}

const RANKS_KEY = 'typing:ranks'
const PENDING_KEY = 'typing:pendingRecords'
const MAX_RANKS = 200

const readRanks = () => readJSON<Rank[]>(RANKS_KEY, [])
const writeRanks = (ranks: Rank[]) => writeJSON(RANKS_KEY, ranks)
const readPending = () => readJSON<RecordPayload[]>(PENDING_KEY, [])
const writePending = (list: RecordPayload[]) => writeJSON(PENDING_KEY, list)

const toRank = (p: RecordPayload): Rank => ({
  name: p.p_player_name,
  school: p.p_school_name,
  cpm: p.p_cpm,
  time: p.p_time_seconds,
  grade: p.p_grade,
  mode: p.p_mode as Format,
  date: new Date().toLocaleDateString('ko-KR'),
})

/* 서버의 submit_typing_record와 동일한 규칙(학교+이름 유니크, 더 높은 cpm일 때만 갱신)을
   로컬에서도 지켜야 오프라인 중에 여러 판 해도 순위표가 꼬이지 않는다 */
const upsertLocal = (ranks: Rank[], rec: Rank): Rank[] => {
  const i = ranks.findIndex(
    (r) => r.school === rec.school && r.name === rec.name,
  )
  if (i === -1) return [...ranks, rec]
  if (rec.cpm <= ranks[i].cpm) return ranks
  const next = [...ranks]
  next[i] = rec
  return next
}

const sortRanks = (ranks: Rank[]) =>
  [...ranks].sort((a, b) => b.cpm - a.cpm).slice(0, MAX_RANKS)

async function pushRecord(payload: RecordPayload): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('submit_typing_record', payload)
    return !error
  } catch {
    return false
  }
}

export async function fetchRanksOnlineFirst(): Promise<Rank[]> {
  try {
    const { data, error } = await supabase
      .from('typing_records')
      .select('player_name,school_name,cpm,time_seconds,grade,mode,created_at')
      .order('cpm', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(MAX_RANKS)
    if (error) throw error
    const ranks = (data ?? []).map((row) => ({
      name: row.player_name,
      school: row.school_name,
      cpm: row.cpm,
      time: Number(row.time_seconds),
      grade: row.grade,
      mode: (row.mode ?? 'complete') as Format,
      date: new Date(row.created_at).toLocaleDateString('ko-KR'),
    }))
    writeRanks(ranks)
    return ranks
  } catch {
    return sortRanks(readRanks())
  }
}

/* 기록 제출은 무조건 로컬에 먼저 반영해 순위표가 바로 갱신되고,
   서버 반영은 온라인일 때 시도 → 실패하면 대기열에 넣어뒀다가 재접속 시 동기화한다 */
export async function submitRecord(payload: RecordPayload): Promise<Rank[]> {
  writeRanks(upsertLocal(readRanks(), toRank(payload)))
  const ok = navigator.onLine && (await pushRecord(payload))
  if (!ok) writePending([...readPending(), payload])
  return sortRanks(readRanks())
}

export async function syncPendingRecords(): Promise<void> {
  const pending = readPending()
  if (!pending.length) return
  const remaining: RecordPayload[] = []
  for (const rec of pending) {
    if (!(await pushRecord(rec))) remaining.push(rec)
  }
  writePending(remaining)
  if (remaining.length !== pending.length) void fetchRanksOnlineFirst()
}

export const pendingRecordCount = () => readPending().length

registerSyncer(syncPendingRecords)
