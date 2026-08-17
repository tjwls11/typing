import React from 'react'
import { motion, animate, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { supabase } from './lib/supabase'
import './draw.css'

type GradeKey = 'normal' | 'rare' | 'epic' | 'legendary'
type DrawOutcome = { name: string; soldOut: boolean; lastOne: boolean } | null

const GRADES: { key: GradeKey; ko: string; en: string }[] = [
  { key: 'normal', ko: '노말', en: 'NORMAL' },
  { key: 'rare', ko: '레어', en: 'RARE' },
  { key: 'epic', ko: '에픽', en: 'EPIC' },
  { key: 'legendary', ko: '레전더리', en: 'LEGENDARY' },
]

const CONFETTI_COLORS: Record<GradeKey, string[]> = {
  normal: ['#ff6000', '#ffe066', '#1c1c1c', '#f9f9f9'],
  rare: ['#3d8bff', '#9fd1ff', '#f9f9f9', '#1c1c1c'],
  epic: ['#ffe066', '#ff9d2f', '#f9f9f9', '#1c1c1c'],
  legendary: ['#ff6000', '#ffd23f', '#ff2e6b', '#f9f9f9'],
}

const TEAR_THRESHOLD = 140
const TEAR_VELOCITY = 800

/* 실제 온라인 이치방쿠지 서비스의 '라스트원 보너스'(그 등급 마지막 한 개를 뽑으면 추가 연출)
   개념을 참고해, 재고가 0이 되는 순간 뽑기에는 더 화려한 컨페티/사운드를 붙였다. */
function useChime() {
  const ctxRef = React.useRef<AudioContext | null>(null)
  return React.useCallback(async (big: boolean) => {
    const ctx = ctxRef.current ?? new AudioContext()
    ctxRef.current = ctx
    if (ctx.state === 'suspended') await ctx.resume()
    const notes = big
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [523.25, 659.25, 783.99]
    notes.forEach((freq, i) => {
      const start = ctx.currentTime + i * 0.09
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.2, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.4)
    })
  }, [])
}

type ConfettiPiece = { id: number; tx: number; ty: number; rot: number; color: string; delay: number }
const makeConfetti = (count: number, colors: string[]): ConfettiPiece[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = Math.random() * Math.PI * 2
    const dist = 100 + Math.random() * 170
    return {
      id: i,
      tx: Math.cos(angle) * dist,
      ty: Math.sin(angle) * dist - 60,
      rot: Math.random() * 720 - 360,
      color: colors[Math.floor(Math.random() * colors.length)],
      delay: Math.random() * 0.12,
    }
  })

export default function Draw() {
  const [grade, setGrade] = React.useState<GradeKey>('normal')
  const [stockByGrade, setStockByGrade] = React.useState<Record<string, number>>({})
  const [drawing, setDrawing] = React.useState(false)
  const [torn, setTorn] = React.useState(false)
  const [outcome, setOutcome] = React.useState<DrawOutcome>(null)
  const [message, setMessage] = React.useState('')
  const playChime = useChime()

  const refreshStock = React.useCallback(async () => {
    const { data, error } = await supabase.rpc('get_prize_board_counts')
    if (error) return
    setStockByGrade(
      Object.fromEntries(
        (data ?? []).map((row: { grade: string; total: number }) => [row.grade, Number(row.total)]),
      ),
    )
  }, [])

  React.useEffect(() => {
    void refreshStock()
  }, [refreshStock])

  React.useEffect(() => {
    if (outcome && !outcome.soldOut) {
      void playChime(outcome.lastOne || grade === 'legendary')
    }
  }, [outcome, grade, playChime])

  const outOfStock = (g: GradeKey) => (stockByGrade[g] ?? 0) <= 0

  const selectGrade = (g: GradeKey) => {
    if (drawing || g === grade) return
    setGrade(g)
    setTorn(false)
    setOutcome(null)
    setMessage('')
  }

  const reset = () => {
    setTorn(false)
    setOutcome(null)
    setDrawing(false)
    setMessage('')
  }

  const commitTear = async () => {
    setDrawing(true)
    setTorn(true)
    const { data, error } = await supabase.rpc('draw_prize', { p_grade: grade })
    if (error) {
      setMessage('뽑기에 실패했습니다. 다시 시도해 주세요.')
      setOutcome({ name: '', soldOut: true, lastOne: false })
    } else if (!data || data.length === 0) {
      setOutcome({ name: '', soldOut: true, lastOne: false })
    } else {
      setOutcome({ name: data[0].name as string, soldOut: false, lastOne: data[0].stock === 0 })
    }
    setDrawing(false)
    void refreshStock()
  }

  const current = GRADES.find((g) => g.key === grade) ?? GRADES[0]

  return (
    <div className="kujiApp">
      <div className="kujiHeader">
        <span className="kujiLogo">LIKELION</span>
        <small>PRIZE DRAW</small>
      </div>

      <div className="kujiTabs">
        {GRADES.map((g) => {
          const out = outOfStock(g.key)
          return (
            <button
              key={g.key}
              className={'kujiTab ' + g.key + (g.key === grade ? ' on' : '') + (out ? ' out' : '')}
              disabled={out}
              onClick={() => selectGrade(g.key)}
            >
              {g.ko}
              {out && <em>품절</em>}
            </button>
          )
        })}
      </div>

      <div className="kujiStage">
        <div className={'kujiGlow ' + grade} />
        <Ticket
          key={grade}
          gradeKey={grade}
          gradeKo={current.ko}
          gradeEn={current.en}
          torn={torn}
          drawing={drawing}
          outcome={outcome}
          disabled={outOfStock(grade)}
          onTear={() => void commitTear()}
          onReset={reset}
        />
      </div>

      {message && <p className="kujiMessage">{message}</p>}
    </div>
  )
}

function Ticket({
  gradeKey,
  gradeEn,
  torn,
  drawing,
  outcome,
  disabled,
  onTear,
  onReset,
}: {
  gradeKey: GradeKey
  gradeKo: string
  gradeEn: string
  torn: boolean
  drawing: boolean
  outcome: DrawOutcome
  disabled: boolean
  onTear: () => void
  onReset: () => void
}) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [0, 260], [0, 8])
  const opacity = useTransform(x, [0, 220], [1, 0])
  const win = outcome && !outcome.soldOut

  const confetti = React.useMemo(
    () => (win ? makeConfetti(outcome!.lastOne || gradeKey === 'legendary' ? 52 : 26, CONFETTI_COLORS[gradeKey]) : []),
    [win, outcome, gradeKey],
  )

  React.useLayoutEffect(() => {
    if (!torn) x.set(0)
  }, [torn, x])

  const handleDragEnd = (_event: unknown, info: PanInfo) => {
    if (disabled || drawing || torn) return
    const passed = info.offset.x > TEAR_THRESHOLD || info.velocity.x > TEAR_VELOCITY
    if (passed) {
      void animate(x, 900, { type: 'spring', stiffness: 260, damping: 32 })
      window.setTimeout(onTear, 240)
    } else {
      void animate(x, 0, { type: 'spring', stiffness: 420, damping: 32 })
    }
  }

  return (
    <div className="kujiTicket">
      <div className={'kujiTicketBack ' + gradeKey}>
        {win && <div className="kujiRays" />}

        <div className="kujiTicketBackContent">
          {drawing ? (
            <span className="kujiSpinner" />
          ) : outcome?.soldOut ? (
            <>
              <small>SOLD OUT</small>
              <strong>품절되었습니다</strong>
            </>
          ) : outcome ? (
            <motion.div
              className="kujiWinWrap"
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 16 }}
            >
              {outcome.lastOne && <span className="kujiLastOne">LAST ONE!</span>}
              <small>{gradeEn} PRIZE</small>
              <strong>{outcome.name}</strong>
            </motion.div>
          ) : (
            <>
              <small>{gradeEn} PRIZE</small>
              <strong>?</strong>
            </>
          )}
          {torn && !drawing && (
            <button className="kujiConfirm" onClick={onReset}>
              확인
            </button>
          )}
        </div>
      </div>

      {win &&
        confetti.map((p) => (
          <span
            key={p.id}
            className="kujiConfettiPiece"
            style={
              {
                '--tx': p.tx + 'px',
                '--ty': p.ty + 'px',
                '--rot': p.rot + 'deg',
                '--bg': p.color,
                '--delay': p.delay + 's',
              } as React.CSSProperties
            }
          />
        ))}

      {!torn && (
        <motion.div
          className={'kujiTicketFront' + (disabled ? ' disabled' : '')}
          style={{ x, rotate, opacity }}
          drag={disabled ? false : 'x'}
          dragConstraints={{ left: 0, right: 260 }}
          dragElastic={0.2}
          onDragEnd={handleDragEnd}
        >
          <div className="kujiTicketFrontInner">
            <small>{gradeEn}</small>
            <span className="kujiMark">?</span>
            <p>{disabled ? '품절된 등급입니다' : '오른쪽으로 밀어서 뽑기'}</p>
            {!disabled && <span className="kujiArrow">›››</span>}
          </div>
        </motion.div>
      )}
    </div>
  )
}
