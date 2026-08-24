import React from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import ScratchCard, { Brushes, Covers } from 'react-scratchcard-v2'
import {
  claimPrize,
  refreshBoardItems,
  type BoardItem,
  type GradeKey,
} from './lib/prizeDraw'
import './draw.css'

const GRADES: { key: GradeKey; ko: string; color: string; pale: string }[] = [
  { key: 'normal', ko: '노말', color: '#ff8175', pale: '#ffaea6' },
  { key: 'rare', ko: '레어', color: '#829ded', pale: '#abc0f5' },
  { key: 'epic', ko: '에픽', color: '#aa70df', pale: '#ca9beb' },
  { key: 'legendary', ko: '레전더리', color: '#6ed18d', pale: '#a1e5b7' },
]

type Card = {
  id: string
  itemId: number
  x: number
  y: number
  rot: number
  tone: number
}
type Outcome = { name: string; lastOne: boolean } | null

const seeded = (n: number) => {
  const x = Math.sin(n * 9283.17) * 43758.5453
  return x - Math.floor(x)
}

type PrizeKind =
  | 'blank'
  | 'candy'
  | 'jelly'
  | 'mentos'
  | 'chocolate'
  | 'eclipse'
  | 'clicker'
  | 'monster'
  | 'stand'
  | 'fan'
  | 'battery'
  | 'other'
const kindOf = (name: string): PrizeKind => {
  const value = name.replace(/\s/g, '').toLowerCase()
  if (/꽝|당첨없음/.test(value)) return 'blank'
  if (/츄파춥스|사탕/.test(value)) return 'candy'
  if (/하리보|젤리/.test(value)) return 'jelly'
  if (/멘토스/.test(value)) return 'mentos'
  if (/초코|누가|콜렉션/.test(value)) return 'chocolate'
  if (/이클립스/.test(value)) return 'eclipse'
  if (/클리커|키캡키링|딸깍이/.test(value)) return 'clicker'
  if (/몬스터/.test(value)) return 'monster'
  if (/거치대/.test(value)) return 'stand'
  if (/선풍기/.test(value)) return 'fan'
  if (/보조배터리|배터리/.test(value)) return 'battery'
  return 'other'
}

const displayPrizeName = (name: string) => {
  const kind = kindOf(name)
  if (kind === 'battery') return '보조배터리'
  if (kind === 'fan') return '미니 휴대용 선풍기'
  if (kind === 'stand') return '휴대용 접이식 거치대'
  if (kind === 'mentos') return '멘토스'
  if (kind === 'monster') return '몬스터에너지'
  if (kind === 'eclipse') return '이클립스'
  if (kind === 'candy') return '츄파춥스 미니'
  if (kind === 'chocolate') return '초코바'
  if (kind === 'clicker') return '클리커'
  if (kind === 'jelly') return '하리보'
  return name
}

const GRADE_POOLS: Record<GradeKey, PrizeKind[]> = {
  normal: ['blank', 'candy', 'jelly', 'mentos'],
  rare: ['candy', 'jelly', 'mentos', 'chocolate', 'eclipse'],
  epic: ['mentos', 'chocolate', 'clicker', 'monster', 'eclipse'],
  legendary: ['clicker', 'stand', 'fan', 'battery'],
}

const eligibleItems = (items: BoardItem[], grade: GradeKey) =>
  items.filter(
    (item) => item.stock > 0 && GRADE_POOLS[grade].includes(kindOf(item.name)),
  )

const makeDeck = (items: BoardItem[], grade: GradeKey, salt = 1): Card[] => {
  const result: Card[] = []
  eligibleItems(items, grade).forEach((item) => {
    for (let i = 0; i < item.stock; i += 1) {
      const n = result.length + salt * 97
      const angle = n * 2.3999632297
      const radius = Math.sqrt((result.length + 1) / 54)
      result.push({
        id: `${item.id}-${i}`,
        itemId: item.id,
        x: 50 + Math.cos(angle) * radius * 27 + (seeded(n) - 0.5) * 3,
        y: 53 + Math.sin(angle) * radius * 21 + (seeded(n + 31) - 0.5) * 3,
        rot: (seeded(n + 61) - 0.5) * 84,
        tone: n % GRADES.length,
      })
    }
  })
  return result.slice(0, 54)
}

const confetti = Array.from({ length: 46 }, (_, i) => ({
  id: i,
  x: (seeded(i + 8) - 0.5) * 720,
  y: -120 - seeded(i + 28) * 420,
  r: (seeded(i + 58) - 0.5) * 900,
  c: ['#ff8175', '#ffe088', '#6ed18d', '#829ded', '#aa70df'][i % 5],
}))

export default function Draw() {
  const [grade, setGrade] = React.useState<GradeKey>('normal')
  const [boxMode, setBoxMode] = React.useState(true)
  const [items, setItems] = React.useState<BoardItem[]>([])
  const [deck, setDeck] = React.useState<Card[]>([])
  const [selected, setSelected] = React.useState<Card | null>(null)
  const [outcome, setOutcome] = React.useState<Outcome>(null)
  const [busy, setBusy] = React.useState(false)
  const [pullProgress, setPullProgress] = React.useState(0)
  const [scratched, setScratched] = React.useState(false)
  const [scratchPercent, setScratchPercent] = React.useState(0)
  const [viewportWidth, setViewportWidth] = React.useState(window.innerWidth)
  const [shuffleKey, setShuffleKey] = React.useState(1)
  const [message, setMessage] = React.useState('')
  const [showList, setShowList] = React.useState(false)
  const [prizeListImgOk, setPrizeListImgOk] = React.useState(true)
  const dragRef = React.useRef<{
    id: number
    startX: number
    startY: number
    cardId: string | null
    moved: boolean
  } | null>(null)
  const boxDraggedRef = React.useRef(false)

  const load = React.useCallback(async () => {
    const list = await refreshBoardItems()
    setItems(list)
    return list
  }, [])

  React.useEffect(() => {
    void load().then((list) => setDeck(makeDeck(list, 'normal')))
  }, [load])
  React.useEffect(() => {
    const resize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const counts = Object.fromEntries(
    GRADES.map(({ key }) => [
      key,
      eligibleItems(items, key).reduce((sum, item) => sum + item.stock, 0),
    ]),
  )
  const activeGrade = GRADES.find((g) => g.key === grade) ?? GRADES[0]
  const scratchWidth = Math.round(Math.min(640, viewportWidth * 0.86))
  const scratchHeight = Math.round(scratchWidth * 0.48)

  const chooseGrade = (next: GradeKey) => {
    if (busy || selected || next === grade || !counts[next]) return
    setGrade(next)
    setShuffleKey((v) => v + 1)
    setDeck(makeDeck(items, next, shuffleKey + 1))
    setMessage('')
  }

  const cycleGrade = () => {
    if (busy || selected) return
    const currentIndex = GRADES.findIndex((entry) => entry.key === grade)
    for (let offset = 1; offset <= GRADES.length; offset += 1) {
      const next = GRADES[(currentIndex + offset) % GRADES.length]
      if (counts[next.key]) {
        chooseGrade(next.key)
        return
      }
    }
  }

  const slideGrade = (direction: -1 | 1) => {
    if (!boxMode) return
    const currentIndex = GRADES.findIndex((entry) => entry.key === grade)
    for (let offset = 1; offset <= GRADES.length; offset += 1) {
      const next =
        GRADES[
          (currentIndex + direction * offset + GRADES.length * 2) %
            GRADES.length
        ]
      if (counts[next.key]) {
        setGrade(next.key)
        return
      }
    }
  }

  const pourGrade = () => {
    const next = shuffleKey + 1
    setShuffleKey(next)
    setDeck(makeDeck(items, grade, next))
    setBoxMode(false)
    setMessage('')
  }

  const shuffle = () => {
    if (busy || selected) return
    const next = shuffleKey + 1
    setShuffleKey(next)
    setDeck(makeDeck(items, grade, next))
  }

  const pileDown = (event: React.PointerEvent<HTMLElement>) => {
    if (
      selected ||
      busy ||
      !(event.target as HTMLElement).closest('.drawTicket')
    )
      return
    const card = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-card-id]',
    )
    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      cardId: card?.dataset.cardId ?? null,
      moved: false,
    }
  }

  const pileMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current
    if (!drag || drag.id !== event.pointerId || selected || busy) return
    if (
      !drag.moved &&
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 10
    )
      return
    if (!drag.moved) {
      drag.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const pointerX = ((event.clientX - rect.left) / rect.width) * 100
    const pointerY = ((event.clientY - rect.top) / rect.height) * 100
    const nudgeX = (event.movementX / Math.max(1, window.innerWidth)) * 100
    const nudgeY = (event.movementY / Math.max(1, window.innerHeight)) * 100
    const RADIUS = 16
    setDeck((cards) =>
      cards.map((card, index) => {
        const awayX = card.x - pointerX
        const awayY = card.y - pointerY
        const dist = Math.hypot(awayX, awayY)
        if (dist >= RADIUS) return card
        const force = 1 - dist / RADIUS
        const angle = Math.atan2(awayY, awayX)
        const jitter = seeded(index + event.timeStamp) - 0.5
        return {
          ...card,
          x: Math.max(
            15,
            Math.min(
              85,
              card.x + Math.cos(angle) * force * 9 + nudgeX * force * 0.5,
            ),
          ),
          y: Math.max(
            18,
            Math.min(
              82,
              card.y + Math.sin(angle) * force * 7 + nudgeY * force * 0.5,
            ),
          ),
          rot: Math.max(-55, Math.min(55, card.rot + jitter * force * 32)),
        }
      }),
    )
  }

  const pileUp = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current
    if (!drag || drag.id !== event.pointerId) return
    dragRef.current = null
    if (!drag.moved && drag.cardId) {
      const card = deck.find((entry) => entry.id === drag.cardId)
      if (card) {
        setPullProgress(0)
        setScratched(false)
        setScratchPercent(0)
        setOutcome(null)
        setSelected(card)
      }
    }
  }

  const open = async () => {
    if (!selected || busy) return
    setBusy(true)
    const result = await claimPrize(selected.itemId)
    if (!result) {
      setMessage('방금 다른 사람이 뽑았어요. 다른 카드를 골라주세요!')
      setSelected(null)
      setBusy(false)
      const list = await load()
      setDeck(makeDeck(list, grade, shuffleKey + 1))
      return
    }
    window.setTimeout(() => {
      setOutcome(result)
      setBusy(false)
    }, 420)
    void load()
  }

  const reset = () => {
    setSelected(null)
    setOutcome(null)
    setBusy(false)
    setPullProgress(0)
    setScratched(false)
    setScratchPercent(0)
    setShuffleKey((v) => v + 1)
    setDeck((list) => list.filter((card) => card.id !== selected?.id))
  }

  return (
    <main
      className="gacha"
      style={
        {
          '--accent': activeGrade.color,
          '--pale': activeGrade.pale,
        } as React.CSSProperties
      }
    >
      <header className="gachaTop">
        <button
          className="gachaHome"
          onClick={() => {
            history.pushState({}, '', '/draw')
            location.reload()
          }}
          aria-label="홈으로"
        >
          ‹ <b>홈</b>
        </button>
        <p>CLICK CARD TO OPEN</p>
        <button
          className="gachaListBtn"
          onClick={() => setShowList(true)}
          aria-label="상품 리스트"
        >
          ☰ <b>상품</b>
        </button>
        <div className="gachaTools" aria-hidden="true">
          <i>?</i>
          <i>♪</i>
          <i className="shareIcon">●</i>
        </div>
      </header>

      <nav className="gachaGrades" aria-label="등급 선택" aria-hidden="true">
        {GRADES.map((g) => (
          <button
            key={g.key}
            disabled={!counts[g.key]}
            className={grade === g.key ? 'on' : ''}
            onClick={() => chooseGrade(g.key)}
          >
            {g.ko}
            <small>{counts[g.key] ?? 0}</small>
          </button>
        ))}
      </nav>

      <section
        className="gachaBoard"
        onPointerDown={pileDown}
        onPointerMove={pileMove}
        onPointerUp={pileUp}
        onPointerCancel={pileUp}
      >
        <AnimatePresence mode="wait">
          {boxMode && (
            <motion.div
              className="gradeBoxScreen"
              key={grade}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <button
                className="boxArrow left"
                onClick={() => slideGrade(-1)}
                aria-label="이전 등급"
              >
                ‹
              </button>
              <motion.div
                className={'gradeCube ' + grade}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.35}
                onDragStart={() => {
                  boxDraggedRef.current = false
                }}
                onDrag={(_, info) => {
                  if (Math.abs(info.offset.x) > 10) boxDraggedRef.current = true
                }}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -55) slideGrade(1)
                  else if (info.offset.x > 55) slideGrade(-1)
                  window.setTimeout(() => {
                    boxDraggedRef.current = false
                  }, 0)
                }}
                onClick={() => {
                  if (!boxDraggedRef.current) pourGrade()
                }}
                role="button"
                tabIndex={0}
              >
                <div className="cubeArt" />
                <div className="cubeLabel">
                  <strong>{activeGrade.ko}</strong>
                  <small>{counts[grade] ?? 0}개 남음</small>
                </div>
              </motion.div>
              <button
                className="boxArrow right"
                onClick={() => slideGrade(1)}
                aria-label="다음 등급"
              >
                ›
              </button>
              <div className="gradeDots">
                {GRADES.map((entry) => (
                  <i
                    key={entry.key}
                    className={entry.key === grade ? 'on' : ''}
                  />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {!boxMode && <div className="pileShadow" />}
        <AnimatePresence>
          {!boxMode &&
            !outcome &&
            deck.map((card, index) => {
              const isSelected = selected?.id === card.id
              const hidden = selected && !isSelected
              const tone = GRADES[card.tone]
              return (
                <motion.div
                  key={card.id}
                  data-card-id={card.id}
                  className="drawTicket"
                  style={
                    {
                      '--ticket': tone.color,
                      '--ticket-pale': tone.pale,
                      zIndex: isSelected ? 100 : index + 2,
                    } as React.CSSProperties
                  }
                  initial={{
                    left: '50%',
                    top: '-28%',
                    rotate: card.rot * 1.8,
                    scale: 0.75,
                    opacity: 0,
                  }}
                  animate={
                    isSelected
                      ? {
                          left: '50%',
                          top: '49%',
                          rotate: 0,
                          scale: 0.8,
                          opacity: 0,
                        }
                      : hidden
                        ? {
                            left: `${card.x + (card.x < 50 ? -75 : 75)}%`,
                            top: `${card.y + (card.y < 50 ? -55 : 55)}%`,
                            rotate: card.rot * 2.7,
                            scale: 0.8,
                            opacity: 0,
                          }
                        : {
                            left: `${card.x}%`,
                            top: `${card.y}%`,
                            rotate: card.rot,
                            scale: 1,
                            opacity: 1,
                          }
                  }
                  transition={
                    hidden || isSelected
                      ? {
                          type: 'spring',
                          stiffness: 105,
                          damping: 15,
                          mass: 0.8,
                        }
                      : {
                          type: 'spring',
                          stiffness: 170,
                          damping: 16,
                          mass: 0.6,
                          delay: Math.min(index * 0.012, 0.35),
                        }
                  }
                  whileHover={
                    !selected ? { scale: 1.09, y: -8, zIndex: 90 } : undefined
                  }
                  role="button"
                  tabIndex={selected ? -1 : 0}
                  aria-label="뽑기 카드"
                >
                  <span />
                  <b />
                </motion.div>
              )
            })}
        </AnimatePresence>

        <AnimatePresence>
          {selected && (
            <motion.div
              className="scratchScene"
              initial={{ opacity: 0, scale: 0.78 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
            >
              <div
                className="scratchFrame"
                style={{ width: scratchWidth, height: scratchHeight }}
              >
                <ScratchCard
                  key={selected.id}
                  width={scratchWidth}
                  height={scratchHeight}
                  cover={Covers.color('#b8bdc5')}
                  brush={Brushes.circle(Math.max(22, scratchWidth * 0.055))}
                  finishPercent={100}
                  lockOnComplete={false}
                  onScratchStart={() => {
                    if (!busy && !outcome) void open()
                  }}
                  onScratch={(percent) => {
                    setScratchPercent(percent)
                    if (percent >= 55) setScratched(true)
                  }}
                  ariaLabel="상품 확인을 위한 스크래치 카드"
                  canvasProps={{ className: 'scratchCanvas' }}
                >
                  <div className="scratchPrize">
                    {outcome ? (
                      <>
                        <small>
                          {outcome.lastOne ? 'LAST ONE · ' : ''}
                          {activeGrade.ko} 상품
                        </small>
                        <strong>{displayPrizeName(outcome.name)}</strong>
                      </>
                    ) : null}
                  </div>
                </ScratchCard>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {selected && (
            <motion.div
              className="confirmBar"
              initial={{ opacity: 0, y: 55 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ delay: 0.25 }}
            >
              {outcome && scratched ? (
                <button className="openButton" onClick={reset}>
                  확인
                </button>
              ) : !busy && !outcome ? (
                <button
                  onClick={() => {
                    setPullProgress(0)
                    setSelected(null)
                  }}
                >
                  취소
                </button>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {!selected && !boxMode && (
        <footer className="gachaActions">
          <button className="round setup" onClick={() => setBoxMode(true)}>
            등급<small>{activeGrade.ko}</small>
          </button>

          <button
            className="round pick"
            onClick={() =>
              deck.length &&
              setSelected(deck[Math.floor(Math.random() * deck.length)])
            }
          >
            뽑기
          </button>
        </footer>
      )}
      {!boxMode && (
        <button
          className="gachaReset"
          onClick={shuffle}
          aria-label="카드 다시 섞기"
        >
          ↻
        </button>
      )}
      {message && <p className="gachaMessage">{message}</p>}

      <AnimatePresence>
        {showList && (
          <motion.div
            className="prizeListOverlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowList(false)}
          >
            {prizeListImgOk ? (
              <motion.img
                className="prizeListImg"
                src="/assets/prize-list.png"
                alt="상품 리스트"
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                onError={() => setPrizeListImgOk(false)}
              />
            ) : (
              <motion.div
                className="prizeListImg prizeListImgFallback"
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
              ></motion.div>
            )}
            <button
              className="prizeListClose"
              onClick={() => setShowList(false)}
              aria-label="닫기"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
