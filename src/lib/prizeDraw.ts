import { supabase } from './supabase'
import { readJSON, writeJSON, registerSyncer } from './offline'

export type GradeKey = 'normal' | 'rare' | 'epic' | 'legendary'
export type BoardItem = {
  id: number
  name: string
  stock: number
  grades?: GradeKey[]
  /** 마이그레이션 전 캐시 및 기존 RPC와의 호환용 */
  grade?: GradeKey
}
type PendingDraw = { id: number; grade: GradeKey; name: string }
export type ClaimResult = { name: string; lastOne: boolean } | null

const ITEMS_KEY = 'typing:prizeBoardItems'
const PENDING_KEY = 'typing:pendingDraws'

const readItems = () => readJSON<BoardItem[]>(ITEMS_KEY, [])
const writeItems = (items: BoardItem[]) => writeJSON(ITEMS_KEY, items)
const readPending = () => readJSON<PendingDraw[]>(PENDING_KEY, [])
const writePending = (list: PendingDraw[]) => writeJSON(PENDING_KEY, list)

export async function refreshBoardItems(): Promise<BoardItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_prize_board_items')
    if (error) throw error
    const items = (data ?? []) as BoardItem[]
    writeItems(items)
    return items
  } catch {
    return readItems()
  }
}

export function boardCountsFromItems(
  items: BoardItem[],
): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const item of items)
    for (const grade of item.grades ?? (item.grade ? [item.grade] : []))
      counts[grade] = (counts[grade] ?? 0) + item.stock
  return counts
}

/* 뽑기 화면이 카드 더미에서 특정 카드를 이미 골랐으므로(어떤 상품인지는 카드 생성 시
   정해둠), 여기서는 그 상품의 재고를 1개 차감하기만 하면 된다 — 등급 내에서 서버가
   따로 무작위 추첨할 필요가 없다. 온라인이면 sync_prize_draw로 바로 반영하고,
   실패하거나 오프라인이면 로컬 캐시에서 차감 후 재접속 시 동기화한다 */
export async function claimPrize(id: number): Promise<ClaimResult> {
  if (navigator.onLine) {
    try {
      const { data, error } = await supabase.rpc('sync_prize_draw', {
        p_id: id,
      })
      if (error) throw error
      if (!data || data.length === 0) return null
      void refreshBoardItems()
      return { name: data[0].name as string, lastOne: data[0].stock === 0 }
    } catch {
      /* 폴백으로 진행 */
    }
  }
  const items = readItems()
  const item = items.find((i) => i.id === id)
  if (!item || item.stock <= 0) return null
  const remainingStock = item.stock - 1
  writeItems(
    items.map((i) => (i.id === id ? { ...i, stock: remainingStock } : i)),
  )
  writePending([
    ...readPending(),
    {
      id: item.id,
      grade: item.grade ?? item.grades?.[0] ?? 'normal',
      name: item.name,
    },
  ])
  return { name: item.name, lastOne: remainingStock === 0 }
}

export async function syncPendingDraws(): Promise<void> {
  const pending = readPending()
  if (!pending.length) return
  const remaining: PendingDraw[] = []
  for (const draw of pending) {
    try {
      const { error } = await supabase.rpc('sync_prize_draw', {
        p_id: draw.id,
      })
      if (error) throw error
    } catch {
      remaining.push(draw)
    }
  }
  writePending(remaining)
  if (remaining.length !== pending.length) void refreshBoardItems()
}

export const pendingDrawCount = () => readPending().length

registerSyncer(syncPendingDraws)
