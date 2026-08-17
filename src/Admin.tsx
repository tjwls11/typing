import React from 'react'
import { supabase } from './lib/supabase'

type Grade = 'normal' | 'rare' | 'epic' | 'legendary'
type Prize = { id: number; grade: Grade; name: string; stock: number; active: boolean }
const gradeNames: Record<Grade, string> = { normal: '노말', rare: '레어', epic: '에픽', legendary: '레전더리' }
const ADMIN_EMAIL_DOMAIN = 'admin.typing.local'
const authErrorMessage = (message: string) => {
  if (message === 'Invalid login credentials') return '아이디 또는 비밀번호가 올바르지 않습니다.'
  if (message === 'Email not confirmed') return '관리자 계정이 활성화되지 않았습니다.'
  if (message.toLowerCase().includes('rate limit')) return '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.'
  return `로그인 실패: ${message}`
}

export default function Admin() {
  const [user, setUser] = React.useState(false)
  const [adminId, setAdminId] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [items, setItems] = React.useState<Prize[]>([])
  const [draft, setDraft] = React.useState({ name: '', grade: 'normal' as Grade, stock: 0 })
  const [message, setMessage] = React.useState('')

  const checkAdmin = React.useCallback(async (userId: string) => {
    if (!userId) return false
    const { data, error } = await supabase.rpc('is_prize_admin')
    if (error) {
      setMessage(`관리자 권한 확인 실패: ${error.message}`)
      return false
    }
    if (data !== true) {
      setMessage('이 계정은 상품 관리자 목록에 등록되어 있지 않습니다.')
      return false
    }
    return true
  }, [])

  const refresh = React.useCallback(async () => {
    const { data, error } = await supabase.from('prize_inventory').select('*').order('grade').order('name')
    if (error) setMessage(error.message)
    else setItems((data ?? []) as Prize[])
  }, [])
  React.useEffect(() => {
    void supabase.auth.getSession().then(async ({ data }) => {
      const userId = data.session?.user.id
      if (!userId) return setUser(false)
      if (await checkAdmin(userId)) setUser(true)
      else {
        await supabase.auth.signOut({ scope: 'local' })
        setUser(false)
      }
    })
  }, [checkAdmin])
  React.useEffect(() => { if (user) void refresh() }, [user, refresh])

  if (!user) return (
    <section className="admin adminLogin">
      <form onSubmit={async (event) => {
        event.preventDefault()
        const { data: authData, error } = await supabase.auth.signInWithPassword({
          email: `${adminId.trim().toLowerCase()}@${ADMIN_EMAIL_DOMAIN}`,
          password,
        })
        if (error) setMessage(authErrorMessage(error.message))
        else {
          const userId = authData.user?.id
          if (!userId || !(await checkAdmin(userId)))
            await supabase.auth.signOut({ scope: 'local' })
          else setUser(true)
        }
      }}>
        <small>PRIZE MANAGER</small><h2>관리자 로그인</h2>
        <input value={adminId} onChange={(e) => setAdminId(e.target.value.replace(/[^a-zA-Z0-9._-]/g, ''))} placeholder="관리자 아이디" autoComplete="username" required />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="비밀번호" required />
        <button>로그인</button>{message && <p>{message}</p>}
      </form>
    </section>
  )

  return (
    <section className="admin">
      <div className="adminInner">
        <div className="adminTitle"><div><small>PRIZE MANAGER</small><h2>상품 재고 관리</h2></div><button onClick={() => void supabase.auth.signOut({ scope: 'local' }).then(() => setUser(false))}>로그아웃</button></div>
        <form className="prizeAdd" onSubmit={async (event) => {
          event.preventDefault(); setMessage('')
          const { error } = await supabase.from('prize_inventory').insert(draft)
          if (error) setMessage(error.message); else { setDraft({ ...draft, name: '', stock: 0 }); void refresh() }
        }}>
          <select value={draft.grade} onChange={(e) => setDraft({ ...draft, grade: e.target.value as Grade })}>{Object.entries(gradeNames).map(([key, value]) => <option value={key} key={key}>{value}</option>)}</select>
          <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="상품명" required />
          <input type="number" min="0" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: Math.max(0, Number(e.target.value)) })} required />
          <button>상품 추가</button>
        </form>
        {message && <p className="adminMessage">{message}</p>}
        <div className="prizeList">
          {items.map((item) => <div className="prizeRow" key={item.id}>
            <b className={item.grade}>{gradeNames[item.grade]}</b><strong>{item.name}</strong>
            <label>수량 <input type="number" min="0" value={item.stock} onChange={(e) => setItems((list) => list.map((x) => x.id === item.id ? { ...x, stock: Math.max(0, Number(e.target.value)) } : x))} /></label>
            <label><input type="checkbox" checked={item.active} onChange={(e) => setItems((list) => list.map((x) => x.id === item.id ? { ...x, active: e.target.checked } : x))} /> 사용</label>
            <button onClick={async () => { const { error } = await supabase.from('prize_inventory').update({ stock: item.stock, active: item.active }).eq('id', item.id); setMessage(error ? error.message : '저장했습니다.') }}>저장</button>
            <button className="deletePrize" onClick={async () => {
              if (!window.confirm(`'${item.name}' 상품을 삭제할까요?`)) return
              const { error } = await supabase.from('prize_inventory').delete().eq('id', item.id)
              if (error) setMessage(`삭제 실패: ${error.message}`)
              else { setMessage('상품을 삭제했습니다.'); void refresh() }
            }}>삭제</button>
          </div>)}
        </div>
      </div>
    </section>
  )
}
