import React from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, motion } from 'framer-motion'
import { disassemble } from 'es-hangul'
import { PROVINCES, MUNICIPALITIES, MAP_BOX, project } from './mapPaths'
import Draw from './Draw'
import {
  type Format,
  type Rank,
  fetchRanksOnlineFirst,
  submitRecord,
  pendingRecordCount,
} from './lib/records'
import { useOnline, startSyncLoop } from './lib/offline'
import './style.css'
import './motion.css'

type Screen =
  | 'attract'
  | 'mode'
  | 'login'
  | 'play'
  | 'result'
  | 'draw'
  | 'ranking'
type Player = { school: string; name: string }
type Item = { name: string; xy: [number, number]; card: string }
type School = Item & {
  city: string
  lat: number
  lng: number
}
const names =
  `가천대학교(글로벌)|가톨릭대학교(성심)|강남대학교|경기대학교|경북대학교|경상국립대학교|경성대학교|경희대학교|계명대학교|고려대학교(세종)|고려대학교(서울)|공주대학교(천안)|광운대학교|국립금오공과대학교|국립순천대학교|국립창원대학교|국민대학교|단국대학교(죽전)|대구대학교|덕성여자대학교|동국대학교|동덕여자대학교|동아대학교|명지대학교(인문)|명지대학교(자연)|백석대학교|삼육대학교|상명대학교(서울)|상명대학교(천안)|서강대학교|서경대학교|서울과학기술대학교|서울대학교|서울여자대학교|서울예술대학교|서일대학교|선문대학교|성결대학교|성공회대학교|성균관대학교|성신여자대학교|세종대학교|수원대학교|숙명여자대학교|순천향대학교|숭실대학교|신한대학교|연세대학교(미래)|연세대학교(서울)|연암공과대학교|영남대학교|을지대학교(성남)|이화여자대학교|인천대학교|인하대학교|전북대학교|제주대학교|중부대학교(고양)|중앙대학교|차의과학대학교|청주대학교|충남대학교|충북대학교|태재대학교|평택대학교|한국공학대학교|한국교통대(충주)|한국기술교육대|한국외대(글로벌)|한국외대(서울)|한국항공대|한남대학교|한동대학교|한림대학교|한밭대학교|한서대학교(서산)|한성대학교|한양대학교(ERICA)|호서대학교|홍익대학교(서울)`.split(
    '|',
  )
const regions: Record<string, [number, number, string]> = {
  '가천대학교(글로벌)': [37.451, 127.129, '성남'],
  '가톨릭대학교(성심)': [37.4868, 126.8014, '부천'],
  강남대학교: [37.276, 127.132, '용인'],
  경기대학교: [37.3, 127.036, '수원'],
  경북대학교: [35.89, 128.611, '대구'],
  경상국립대학교: [35.154, 128.098, '진주'],
  경성대학교: [35.14, 129.098, '부산'],
  경희대학교: [37.2432, 127.0818, '용인/서울'],
  계명대학교: [35.854, 128.489, '대구'],
  '고려대학교(세종)': [36.61, 127.287, '세종'],
  '고려대학교(서울)': [37.589, 127.032, '서울'],
  '공주대학교(천안)': [36.85, 127.15, '천안'],
  국립금오공과대학교: [36.145, 128.393, '구미'],
  국립순천대학교: [34.969, 127.48, '순천'],
  국립창원대학교: [35.245, 128.692, '창원'],
  '단국대학교(죽전)': [37.321, 127.126, '용인'],
  대구대학교: [35.9, 128.849, '경산'],
  동아대학교: [35.116, 128.968, '부산'],
  '명지대학교(자연)': [37.222, 127.188, '용인'],
  백석대학교: [36.84, 127.184, '천안'],
  '상명대학교(천안)': [36.833, 127.179, '천안'],
  선문대학교: [36.8, 127.074, '아산'],
  성균관대학교: [37.294, 126.975, '서울/수원'],
  수원대학교: [37.209, 126.976, '화성'],
  순천향대학교: [36.769, 126.931, '아산'],
  신한대학교: [37.71, 127.047, '의정부'],
  '연세대학교(미래)': [37.281, 127.902, '원주'],
  연암공과대학교: [35.165, 128.1, '진주'],
  영남대학교: [35.833, 128.758, '경산'],
  '을지대학교(성남)': [37.461, 127.166, '성남'],
  인천대학교: [37.375, 126.633, '인천'],
  인하대학교: [37.45, 126.654, '인천'],
  전북대학교: [35.846, 127.129, '전주'],
  제주대학교: [33.456, 126.562, '제주'],
  '중부대학교(고양)': [37.713, 126.891, '고양'],
  차의과학대학교: [37.848, 127.161, '포천'],
  청주대학교: [36.655, 127.497, '청주'],
  충남대학교: [36.369, 127.345, '대전'],
  충북대학교: [36.628, 127.457, '청주'],
  평택대학교: [36.995, 127.089, '평택'],
  한국공학대학교: [37.34, 126.733, '시흥'],
  '한국교통대(충주)': [36.97, 127.872, '충주'],
  한국기술교육대: [36.764, 127.281, '천안'],
  '한국외대(글로벌)': [37.338, 127.268, '용인'],
  한국항공대: [37.601, 126.865, '고양'],
  한남대학교: [36.354, 127.421, '대전'],
  한동대학교: [36.103, 129.389, '포항'],
  한림대학교: [37.886, 127.737, '춘천'],
  한밭대학교: [36.351, 127.301, '대전'],
  '한서대학교(서산)': [36.691, 126.585, '서산'],
  '한양대학교(ERICA)': [37.297, 126.836, '안산'],
  호서대학교: [36.735, 127.075, '아산/천안'],
  /* 아래는 서울·수도권 캠퍼스 좌표. 전부 같은 좌표면 지도가 안 움직여서 캠퍼스 위치로 넣었습니다.
    대략적인 위치라 정확도가 중요하면 한 번 확인해 주세요. */
  광운대학교: [37.6194, 127.0595, '서울 노원'],
  국민대학교: [37.6109, 126.9967, '서울 성북'],
  덕성여자대학교: [37.6528, 127.0164, '서울 도봉'],
  동국대학교: [37.5583, 127.0, '서울 중구'],
  동덕여자대학교: [37.6065, 127.0417, '서울 성북'],
  '명지대학교(인문)': [37.58, 126.9226, '서울 서대문'],
  삼육대학교: [37.6432, 127.1055, '서울 노원'],
  '상명대학교(서울)': [37.6027, 126.955, '서울 종로'],
  서강대학교: [37.551, 126.941, '서울 마포'],
  서경대학교: [37.6151, 127.013, '서울 성북'],
  서울과학기술대학교: [37.6318, 127.0776, '서울 노원'],
  서울대학교: [37.4599, 126.9519, '서울 관악'],
  서울여자대학교: [37.6284, 127.0906, '서울 노원'],
  서울예술대학교: [37.3105, 126.8386, '안산'],
  서일대학교: [37.5946, 127.0937, '서울 중랑'],
  성결대학교: [37.3818, 126.927, '안양'],
  성공회대학교: [37.4874, 126.8253, '서울 구로'],
  성신여자대학교: [37.5919, 127.0223, '서울 성북'],
  세종대학교: [37.5502, 127.0739, '서울 광진'],
  숙명여자대학교: [37.5463, 126.9648, '서울 용산'],
  숭실대학교: [37.4963, 126.9574, '서울 동작'],
  '연세대학교(서울)': [37.5665, 126.9388, '서울 서대문'],
  이화여자대학교: [37.562, 126.9469, '서울 서대문'],
  중앙대학교: [37.5049, 126.9566, '서울 동작'],
  태재대학교: [37.5729, 126.9794, '서울 종로'],
  '한국외대(서울)': [37.5975, 127.058, '서울 동대문'],
  한성대학교: [37.5823, 127.01, '서울 성북'],
  '홍익대학교(서울)': [37.551, 126.925, '서울 마포'],
}
const fallback: [number, number, string] = [37.5665, 126.978, '서울']

/* 카드 이미지 — 대학별 캐릭터 카드는 public/assets/characters/ 안에 위 names 순서대로
   01.png ~ 80.png 로 넣으면 된다(사이트에서 학교별로 받은 카드를 번호에 맞춰 저장).
   해당 번호 파일이 아직 없으면 아래 동백꽃 더미 카드로 폴백한다(img onError). */
const CARD = '/assets/card-dongbaek.png'
const cardByName: Record<string, string> = Object.fromEntries(
  names.map((name, i) => [
    name,
    `/assets/characters/${String(i + 1).padStart(2, '0')}.png`,
  ]),
)
const cardOf = (name: string) => cardByName[name] || CARD

/* 서울대에서 출발해 매번 가장 가까운 대학으로 이동하고(최근접 이웃), 제주대에서 끝나는 루트.
   제주는 섬이라 중간에 끼면 동선이 튀므로 후보에서 빼두고 맨 끝에 붙인다. */
const buildRoute = (list: School[]): School[] => {
  const start = list.find((s) => s.name === '서울대학교') || list[0]
  const last = list.find((s) => s.name === '제주대학교')
  const pool = list.filter((s) => s !== start && s !== last)
  const route = [start]
  let cur = start
  while (pool.length) {
    let bi = 0,
      bd = Infinity
    pool.forEach((s, i) => {
      const d = Math.hypot(s.xy[0] - cur.xy[0], s.xy[1] - cur.xy[1])
      if (d < bd) {
        bd = d
        bi = i
      }
    })
    cur = pool.splice(bi, 1)[0]
    route.push(cur)
  }
  if (last) route.push(last)
  /* 최근접 이웃만 쓰면 끝에 남은 학교들 때문에 400km씩 되돌아가는 구간이 생긴다.
    2-opt로 교차하는 구간만 뒤집어 펴 준다(출발 서울대·도착 제주대는 고정). 1873km → 1570km */
  const dist = (a: School, b: School) =>
    Math.hypot(a.xy[0] - b.xy[0], a.xy[1] - b.xy[1])
  for (let pass = 0; pass < 60; pass++) {
    let improved = false
    for (let i = 1; i < route.length - 2; i++)
      for (let j = i + 1; j < route.length - 1; j++) {
        if (
          dist(route[i - 1], route[j]) + dist(route[i], route[j + 1]) <
          dist(route[i - 1], route[i]) + dist(route[j], route[j + 1]) - 1e-9
        ) {
          route.splice(i, j - i + 1, ...route.slice(i, j + 1).reverse())
          improved = true
        }
      }
    if (!improved) break
  }
  return route
}
/* 로그인한 학교명이 80개 목록에 있으면 그 학교를 1번으로 오도록 순서를 통째로 돌린다.
   (예: 순서가 …제주대→서울대→강남대…였다면 "서울대"로 로그인 시 서울대→강남대→…→제주대) */
const rotateFrom = (list: School[], name: string): School[] => {
  const idx = list.findIndex((s) => s.name === name)
  return idx > 0 ? [...list.slice(idx), ...list.slice(0, idx)] : list
}
/* 랜덤러시(전체 무작위 순환) · 스프린트(무작위 10곳)에서 쓰는 셔플 */
const shuffle = <T,>(list: T[]): T[] => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const schools: School[] = buildRoute(
  names.map((name) => {
    const [lat, lng, city] = regions[name] || fallback
    return { name, city, lat, lng, xy: project(lat, lng), card: cardOf(name) }
  }),
)

/* 타건 수 = 두벌식 키보드로 실제 눌러야 하는 키 개수.
   es-hangul의 disassemble이 겹받침(ㅄ→ㅂㅅ)·겹모음(ㅘ→ㅗㅏ)까지 쪼개주므로 그 길이가 곧 타수다.
   (쌍자음 ㄲ은 Shift+ㄱ이라 1타로 센다 — 한컴 타자연습과 같은 기준) */
const strokesOf = (s: string) => [...disassemble(s)]

/* ── 등급표 ──────────────────────────────────────────────
   컷(min = 최소 타수) · 상품 수량(stock) */
const grades = [
  {
    key: 'legendary',
    ko: '레전더리',
    en: 'LEGENDARY',
    min: 600,
    stock: 15,
  },
  {
    key: 'epic',
    ko: '에픽',
    en: 'EPIC',
    min: 500,
    stock: 25,
  },
  {
    key: 'rare',
    ko: '레어',
    en: 'RARE',
    min: 300,
    stock: 50,
  },
  {
    key: 'normal',
    ko: '노말',
    en: 'NORMAL',
    min: 0,
    stock: 30,
  },
]
const gradeOf = (cpm: number) =>
  grades.find((g) => cpm >= g.min) || grades[grades.length - 1]

const PER_PAGE = 10

function Header({
  player,
  onHome,
  online,
  pending,
}: {
  player: Player | null
  onHome: () => void
  online: boolean
  pending: number
}) {
  return (
    <header>
      <button
        type="button"
        className="homeButton"
        onClick={onHome}
        aria-label="홈 화면으로 이동"
      >
        <img className="logo" src="/assets/likelion-symbol.png" alt="" />
        <span className="brand">LIKELION</span>
      </button>
      {(!online || pending > 0) && (
        <div className="statusBadges">
          {!online && <span className="offlineBadge">오프라인</span>}
          {pending > 0 && (
            <span className="offlineBadge">동기화 대기 {pending}</span>
          )}
        </div>
      )}
      {player && (
        <span className="player">
          {player.school} / {player.name}
        </span>
      )}
    </header>
  )
}

const HOME_HEADLINE =
  '난 감정 없는 사이코라 그런가...\n남들 오타 내는거 보면 재밌음'

function TypingHeadline() {
  const [length, setLength] = React.useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? HOME_HEADLINE.length
      : 0,
  )

  React.useEffect(() => {
    if (length >= HOME_HEADLINE.length) return
    const nextCharacter = HOME_HEADLINE[length]
    const delay =
      nextCharacter === '\n' ? 260 : /[,.]/.test(nextCharacter) ? 150 : 70
    const timer = window.setTimeout(
      () => setLength((value) => value + 1),
      delay,
    )
    return () => window.clearTimeout(timer)
  }, [length])

  const visibleText = HOME_HEADLINE.slice(0, length)
  const [firstLine, secondLine] = visibleText.split('\n')
  const hasSecondLine = visibleText.includes('\n')

  return (
    <h1 aria-label={HOME_HEADLINE.replace('\n', ' ')}>
      <span aria-hidden="true" className="headlineFirst">
        {firstLine}
        {hasSecondLine && (
          <>
            <br />
            <span className="headlineSecond">{secondLine}</span>
          </>
        )}
        <i className="typingCursor" />
      </span>
    </h1>
  )
}

/* 03 화면 배경 지도. 카드(823~1097, 116~526)와 명판·speedBox가 없는 왼쪽 여백에
   현재 위치(FOCUS)를 잡아서, 카드는 그대로 두고도 핀 주변 지도 맥락이 넓게 보이게 했다.
   Z를 올리면 더 확대돼서 학교 사이 이동이 크게 보인다. */
const Z = 6,
  FOCUS_X = 480,
  FOCUS_Y = 380
const Basemap = React.memo(function Basemap() {
  return (
    <>
      <g className="muni">
        {MUNICIPALITIES.map((d, i) => (
          <path key={i} d={d} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
      <g className="prov">
        {PROVINCES.map((d, i) => (
          <path key={i} d={d} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </>
  )
})
function LiveMap({ items, index }: { items: Item[]; index: number }) {
  const i = index % items.length
  const [cx, cy] = items[i].xy
  const all = items.map((s) => s.xy.join(',')).join(' ')
  const done = items
    .slice(0, i + 1)
    .map((s) => s.xy.join(','))
    .join(' ')
  return (
    <div className="mapStage">
      <motion.svg
        className="mapCanvas"
        width={MAP_BOX.w * Z}
        height={MAP_BOX.h * Z}
        viewBox={`${MAP_BOX.x} ${MAP_BOX.y} ${MAP_BOX.w} ${MAP_BOX.h}`}
        initial={false}
        animate={{
          x: FOCUS_X - (cx - MAP_BOX.x) * Z,
          y: FOCUS_Y - (cy - MAP_BOX.y) * Z,
        }}
        transition={{ duration: 1.05, ease: [0.34, 1.56, 0.64, 1] }}
      >
        <Basemap />
        <polyline
          className="routeAll"
          points={all}
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          className="routeDone"
          points={done}
          vectorEffect="non-scaling-stroke"
        />
        <circle cx={cx} cy={cy} r={3} className="nowPulse" />
        {items.map((s, idx) => (
          <circle
            key={s.name + idx}
            cx={s.xy[0]}
            cy={s.xy[1]}
            r={idx === i ? 2.2 : 0.9}
            className={idx < i ? 'dot done' : idx === i ? 'dot now' : 'dot'}
          />
        ))}
      </motion.svg>
    </div>
  )
}

/* 조합 중인 글자 판정: "며"는 "명"의 자모 앞부분이므로 오타가 아니다 */
const isComposingPrefix = (part: string, whole: string) => {
  const a = strokesOf(part),
    b = strokesOf(whole)
  return a.length <= b.length && a.every((x, i) => x === b[i])
}

/* 실시간 타수 계산용: 오타 이후로 뭘 치든 타수에 안 잡히도록, 맞게 친 접두어까지만 잘라 돌려준다.
   (예: 목표가 "서울대학교"인데 "서울ㅁㅁㅁ"을 쳤으면 "서울"까지만 타수로 침) */
const correctPrefix = (typed: string, targetName: string) => {
  const tchars = [...typed]
  const chars = [...targetName]
  let i = 0
  while (i < tchars.length) {
    const t = chars[i]
    if (t === undefined) break
    const ok =
      tchars[i] === t ||
      (i === tchars.length - 1 && isComposingPrefix(tchars[i], t))
    if (!ok) break
    i++
  }
  return chars.slice(0, i).join('')
}

function useTypingSound() {
  const audioContext = React.useRef<AudioContext | null>(null)

  React.useEffect(
    () => () => {
      if (audioContext.current) void audioContext.current.close()
    },
    [],
  )

  return React.useCallback(async (code: string) => {
    const typingCodes = new Set([
      'Space',
      'Backspace',
      'Enter',
      'Backquote',
      'Minus',
      'Equal',
      'BracketLeft',
      'BracketRight',
      'Backslash',
      'Semicolon',
      'Quote',
      'Comma',
      'Period',
      'Slash',
    ])
    if (!/^(Key|Digit|Numpad)/.test(code) && !typingCodes.has(code)) return

    const context = audioContext.current ?? new AudioContext()
    audioContext.current = context
    if (context.state === 'suspended') await context.resume()

    const duration = 0.04
    const frameCount = Math.floor(context.sampleRate * duration)
    const buffer = context.createBuffer(1, frameCount, context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < frameCount; i++) {
      const decay = 1 - i / frameCount
      samples[i] = (Math.random() * 2 - 1) * decay
    }

    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const gain = context.createGain()
    const now = context.currentTime

    source.buffer = buffer
    filter.type = 'bandpass'
    filter.frequency.value =
      code === 'Enter'
        ? 650
        : code === 'Backspace'
          ? 850
          : 1150 + Math.random() * 180
    filter.Q.value = 0.9
    gain.gain.setValueAtTime(0.2, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration)

    source.connect(filter).connect(gain).connect(context.destination)
    source.start(now)
    source.stop(now + duration)
  }, [])
}

/* 이전 / 현재 / 다음 대학 네임플레이트.
   현재 플레이트는 일반 타자게임처럼 "친 글자는 친 그대로" 보여주고(오타는 빨강),
   아직 안 친 부분만 회색으로 남긴다. 이름이 길면 글자 크기를 줄여 한 줄에 맞춘다. */
function Plate({
  variant,
  items,
  index,
  wrap = false,
  typed = '',
}: {
  variant: 'prev' | 'current' | 'next'
  items: Item[]
  index: number
  wrap?: boolean
  typed?: string
}) {
  const inRange = index >= 0 && index < items.length
  const item = inRange
    ? items[index]
    : wrap
      ? items[((index % items.length) + items.length) % items.length]
      : undefined
  if (!item) return null
  const chars = [...item.name]
  const tchars = variant === 'current' ? [...typed] : []
  const cells = tchars
    .map((c, i) => {
      const t = chars[i]
      const ok =
        t !== undefined &&
        (c === t || (i === tchars.length - 1 && isComposingPrefix(c, t)))
      return { ch: c, cls: ok ? 'filled' : 'wrong' }
    })
    .concat(chars.slice(tchars.length).map((c) => ({ ch: c, cls: '' })))
  const width = variant === 'current' ? 600 : 566
  const size = Math.max(
    26,
    Math.min(
      61,
      Math.floor((width - 160) / Math.max(chars.length, cells.length)) + 3,
    ),
  )
  return (
    <div className={'plate ' + variant}>
      <b>{String((inRange ? index : 0) + 1).padStart(2, '0')}</b>
      <div
        className="plateName"
        style={{ fontSize: size, lineHeight: `${Math.round(size * 1.25)}px` }}
      >
        {variant === 'current'
          ? cells.map((x, i) => (
              <span key={i} className={x.cls}>
                {x.ch}
              </span>
            ))
          : item.name}
      </div>
    </div>
  )
}

const screenFromPath = (): Screen => {
  const path = location.pathname.replace(/\/$/, '')
  return path === '/draw'
    ? 'draw'
    : path === '/ranking'
      ? 'ranking'
      : 'attract'
}
function App() {
  const [screen, setScreen] = React.useState<Screen>(screenFromPath),
    [station, setStation] = React.useState(0),
    [typed, setTyped] = React.useState(''),
    [player, setPlayer] = React.useState<Player>({ school: '', name: '' }),
    [signedInPlayer, setSignedInPlayer] = React.useState<Player | null>(null),
    [started, setStarted] = React.useState<number | null>(null),
    [elapsed, setElapsed] = React.useState(0),
    [composing, setComposing] = React.useState(false),
    [scale, setScale] = React.useState(() =>
      Math.min(innerWidth / 1920, innerHeight / 1080),
    ),
    [ranks, setRanks] = React.useState<Rank[]>([]),
    [result, setResult] = React.useState({ cpm: 0, time: 0 }),
    [page, setPage] = React.useState(0),
    [format, setFormat] = React.useState<Format>('complete'),
    [schoolOpen, setSchoolOpen] = React.useState(false),
    [order, setOrder] = React.useState<School[]>(schools)
  const input = React.useRef<HTMLInputElement>(null),
    finishing = React.useRef(false),
    completedStrokes = React.useRef(0),
    currentCorrectStrokes = React.useRef(0)
  const playTypingSound = useTypingSound()
  const online = useOnline()
  const [pending, setPending] = React.useState(0)
  React.useEffect(() => {
    startSyncLoop()
    const tick = () => setPending(pendingRecordCount())
    tick()
    const timer = setInterval(tick, 5000)
    return () => clearInterval(timer)
  }, [])
  const schoolQuery = player.school.trim()
  const schoolMatches = schoolQuery
    ? schools.filter((s) => s.name.includes(schoolQuery)).slice(0, 8)
    : []
  const target = order[station % order.length]
  const go = (s: Screen) => {
    setScreen(s)
    setTyped('')
    if (s === 'ranking') setPage(0)
  }
  const navigate = (s: Screen) => {
    const path =
      s === 'draw' ? '/draw' : s === 'ranking' ? '/ranking' : '/'
    if (location.pathname !== path) history.pushState({}, '', path)
    go(s)
  }
  const begin = () => {
    if (!player.school.trim() || !player.name.trim()) return
    const nextPlayer = {
      school: player.school.trim(),
      name: player.name.trim(),
    }
    setPlayer(nextPlayer)
    setSignedInPlayer(nextPlayer)
    setOrder(
      format === 'timeattack'
        ? rotateFrom(schools, nextPlayer.school)
        : format === 'randomrush'
          ? shuffle(schools)
          : format === 'sprint'
            ? shuffle(schools).slice(0, 10)
            : schools,
    )
    setStation(0)
    setElapsed(0)
    completedStrokes.current = 0
    currentCorrectStrokes.current = 0
    finishing.current = false
    setStarted(null)
    go('play')
  }
  React.useEffect(() => {
    const resize = () =>
      setScale(Math.min(innerWidth / 1920, innerHeight / 1080))
    addEventListener('resize', resize)
    return () => removeEventListener('resize', resize)
  }, [])
  React.useEffect(() => {
    const pop = () => go(screenFromPath())
    addEventListener('popstate', pop)
    return () => removeEventListener('popstate', pop)
  }, [])
  React.useEffect(() => {
    const blockPaste = (e: ClipboardEvent) => e.preventDefault()
    addEventListener('paste', blockPaste)
    return () => removeEventListener('paste', blockPaste)
  }, [])
  React.useEffect(() => {
    if (screen !== 'play') return
    input.current?.focus()
    const timer = setInterval(() => {
      if (started === null) return
      const secs = (Date.now() - started) / 1000
      setElapsed(secs)
      const timed = format === 'timeattack' || format === 'randomrush'
      if (timed && secs >= 60) void finish()
    }, 100)
    return () => clearInterval(timer)
  }, [screen, started, format])
  /* input은 언컨트롤드다(리렌더가 한글 조합을 끊지 않도록). 학교가 바뀌면 직접 비운다 */
  React.useEffect(() => {
    if (input.current) input.current.value = ''
  }, [station, screen])
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        navigate('attract')
        return
      }
      if (screen === 'attract' && e.key === 'Enter') go('mode')
      else if (screen === 'mode' && e.key === 'Enter') go('login')
      else if (screen === 'result' && e.key === 'Enter') navigate('ranking')
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [screen])
  React.useEffect(() => {
    if (screen !== 'ranking') return
    void fetchRanksOnlineFirst().then(setRanks)
  }, [screen])
  React.useEffect(() => {
    if (screen !== 'attract' && screen !== 'ranking') return
    const timer = setInterval(() => location.reload(), 10_000)
    return () => clearInterval(timer)
  }, [screen])
  /* submitRecord는 오프라인이어도 로컬에 바로 반영하고 대기열에 남겨두므로
     여기선 실패를 신경 쓸 필요 없이 반환된 최신 순위표를 그대로 쓰면 된다 */
  const finish = async () => {
    if (finishing.current) return
    finishing.current = true
    const time = Math.round((Date.now() - (started ?? Date.now())) / 10) / 100
    const correctStrokes =
      completedStrokes.current + currentCorrectStrokes.current
    const cpm =
      time > 0 ? Math.round(correctStrokes / (time / 60)) : 0
    setResult({ cpm, time })
    go('result')
    setRanks(
      await submitRecord({
        p_player_name: player.name.trim(),
        p_school_name: player.school.trim(),
        p_cpm: cpm,
        p_time_seconds: time,
        p_grade: gradeOf(cpm).key,
        p_mode: format,
      }),
    )
  }
  const submit = (value: string, force = false) => {
    // 방향키나 Shift가 아니라 실제 문자가 입력됐을 때부터 측정을 시작한다.
    if (started === null && value.length > 0) setStarted(Date.now())

    // 아직 완성하지 못한 현재 항목도 종료 시점의 최종 타수에 포함한다.
    currentCorrectStrokes.current = strokesOf(
      correctPrefix(value, target.name),
    ).length

    if ((!composing || force) && value === target.name) {
      if (input.current) input.current.value = ''
      setTyped('')
      completedStrokes.current += strokesOf(target.name).length
      currentCorrectStrokes.current = 0
      const finishesAtEnd = format === 'complete' || format === 'sprint'
      const isLast = finishesAtEnd && station === order.length - 1
      if (isLast) void finish()
      else setStation((v) => v + 1)
      return
    }
    setTyped(value)
  }
  const liveCpm =
    elapsed > 1
      ? Math.round(
          (completedStrokes.current + currentCorrectStrokes.current) /
            (elapsed / 60),
        )
      : 0
  const remaining = Math.max(0, Math.ceil(60 - elapsed))
  const timed = format === 'timeattack' || format === 'randomrush'
  const grade = gradeOf(result.cpm)
  const listRanks = ranks.slice(3)
  const paged = listRanks.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE)
  const totalPages = Math.max(1, Math.ceil(listRanks.length / PER_PAGE))
  if (screen === 'draw') return <Draw />
  return (
    <main style={{ transform: `translate(-50%,-50%) scale(${scale})` }}>
      <Header
        player={signedInPlayer}
        onHome={() => navigate('attract')}
        online={online}
        pending={pending}
      />
      <AnimatePresence mode="wait">
        {screen === 'attract' && (
          <motion.section
            className="attract"
            key="a"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <TypingHeadline />
            <button className="cta start" onClick={() => go('mode')}>
              게임시작<kbd>↵</kbd>
            </button>
            <button className="cta rank" onClick={() => navigate('ranking')}>
              순위보러 가기<kbd>↵</kbd>
            </button>
            <img className="heroSymbol" src="/assets/hero-symbol.png" alt="" />
          </motion.section>
        )}

        {screen === 'mode' && (
          <motion.section
            className="mode"
            key="m"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <h2>모드 선택</h2>
            <div className="modeGroup">
              <div className="modeOptions">
                <button
                  className={'modeBtn ' + (format === 'complete' ? 'on' : '')}
                  onClick={() => setFormat('complete')}
                >
                  전체모드
                </button>
                <button
                  className={'modeBtn ' + (format === 'timeattack' ? 'on' : '')}
                  onClick={() => setFormat('timeattack')}
                >
                  1분 타임어택
                </button>
                <button
                  className={'modeBtn ' + (format === 'randomrush' ? 'on' : '')}
                  onClick={() => setFormat('randomrush')}
                >
                  랜덤러시
                </button>
                <button
                  className={'modeBtn ' + (format === 'sprint' ? 'on' : '')}
                  onClick={() => setFormat('sprint')}
                >
                  스프린트
                </button>
              </div>
            </div>
            <button className="modeCta" onClick={() => go('login')}>
              다음<kbd>↵</kbd>
            </button>
          </motion.section>
        )}

        {screen === 'login' && (
          <motion.section
            className="login"
            key="l"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault()
                begin()
              }}
            >
              <div className="fields">
                <label>
                  <span className="labelRow">
                    <b>학교명</b>
                    <small>SCHOOL</small>
                  </span>
                  <div className="schoolCombo">
                    <input
                      autoFocus
                      value={player.school}
                      onChange={(e) => {
                        setPlayer({ ...player, school: e.target.value })
                        setSchoolOpen(true)
                      }}
                      onFocus={() => setSchoolOpen(true)}
                      onBlur={() => setTimeout(() => setSchoolOpen(false), 150)}
                      placeholder="학교명을 입력해 주세요"
                      maxLength={30}
                    />
                    {schoolOpen && schoolMatches.length > 0 && (
                      <ul className="schoolSuggest">
                        {schoolMatches.map((s) => (
                          <li
                            key={s.name}
                            onMouseDown={() => {
                              setPlayer((p) => ({ ...p, school: s.name }))
                              setSchoolOpen(false)
                            }}
                          >
                            {s.name}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </label>
                <label>
                  <span className="labelRow">
                    <b>이름</b>
                    <small>NAME</small>
                  </span>
                  <input
                    value={player.name}
                    onChange={(e) =>
                      setPlayer({ ...player, name: e.target.value })
                    }
                    placeholder="이름을 입력해 주세요"
                    maxLength={12}
                  />
                </label>
              </div>
              <button disabled={!player.school.trim() || !player.name.trim()}>
                게임시작<kbd>↵</kbd>
              </button>
            </form>
          </motion.section>
        )}

        {screen === 'play' && (
          <motion.section
            className="play"
            key="p"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <LiveMap items={order} index={station} />
            <img
              key={station}
              className="playCard"
              src={target.card}
              alt={`${target.name} 카드`}
              onError={(e) => {
                e.currentTarget.onerror = null
                e.currentTarget.src = CARD
              }}
            />
            {timed && (
              <div className={'timerBox' + (remaining <= 10 ? ' urgent' : '')}>
                <b>
                  {Math.floor(remaining / 60)}:
                  {String(remaining % 60).padStart(2, '0')}
                </b>
              </div>
            )}
            <div className="speedBox">
              <b>
                {liveCpm}
                <i>타/분</i>
              </b>
              <small>
                {timed
                  ? `${elapsed.toFixed(1)}s`
                  : `${String(station + 1).padStart(2, '0')} / ${order.length} · ${elapsed.toFixed(1)}s`}
              </small>
            </div>
            <Plate
              variant="prev"
              items={order}
              index={station - 1}
              wrap={timed}
            />
            <Plate
              variant="current"
              items={order}
              index={station}
              typed={typed}
              wrap
            />
            <Plate
              variant="next"
              items={order}
              index={station + 1}
              wrap={timed}
            />
            <input
              ref={input}
              className="hiddenInput"
              defaultValue=""
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={(e) => {
                setComposing(false)
                submit(e.currentTarget.value, true)
              }}
              onChange={(e) => submit(e.target.value)}
              onKeyDown={(e) => {
                if (!e.repeat) void playTypingSound(e.code)
                if (composing) return
                if (e.key === 'Enter') {
                  e.preventDefault()
                  submit(e.currentTarget.value, true)
                } else if (e.key === ' ') {
                  const value = e.currentTarget.value
                  const expectsSpace = target.name[value.length] === ' '
                  if (!expectsSpace) {
                    e.preventDefault()
                    submit(value, true)
                  }
                }
              }}
              onBlur={(e) => e.currentTarget.focus()}
              autoFocus
            />
          </motion.section>
        )}

        {screen === 'result' && (
          <motion.section
            className="result"
            key="r"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <div className={'gradeBadge ' + grade.key}>
              <span>{grade.en}</span>
              <b>{grade.ko}</b>
            </div>
            <div className="bigResult">
              <span>TYPING SPEED</span>
              <b>
                {result.cpm}
                <i> 타</i>
              </b>
            </div>
            <div className="stats">
              <div>
                <small>PLAYER</small>
                <b>{player.name}</b>
              </div>
              <div>
                <small>SCHOOL</small>
                <b>{player.school}</b>
              </div>
              <div>
                <small>MODE</small>
                <b>
                  {format === 'timeattack'
                    ? '1분 타임어택'
                    : format === 'randomrush'
                      ? '랜덤러시'
                      : format === 'sprint'
                        ? '스프린트'
                        : '전체모드'}
                </b>
              </div>
            </div>
            <button
              className="resultRankBtn"
              onClick={() => navigate('ranking')}
            >
              순위표 확인하기 →
            </button>
          </motion.section>
        )}

        {screen === 'ranking' && (
          <motion.section
            className="ranking"
            key="k"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <div className="rankingInner">
              <h2>명예의 전당</h2>
              <button
                className="backBtn"
                onClick={() => navigate(player.name ? 'mode' : 'attract')}
              >
                ← 다시하기
              </button>
              <div className="podium p2">
                <b>2</b>
                {ranks[1] && (
                  <div className="podiumInfo">
                    <div className="podiumName">{ranks[1].name}</div>
                    <div className="podiumSchool">{ranks[1].school}</div>
                    <div className="podiumRecord">{ranks[1].cpm}타</div>
                  </div>
                )}
              </div>
              <div className="podium p1">
                <b>1</b>
                {ranks[0] && (
                  <div className="podiumInfo">
                    <div className="podiumName">{ranks[0].name}</div>
                    <div className="podiumSchool">{ranks[0].school}</div>
                    <div className="podiumRecord">{ranks[0].cpm}타</div>
                  </div>
                )}
              </div>
              <div className="podium p3">
                <b>3</b>
                {ranks[2] && (
                  <div className="podiumInfo">
                    <div className="podiumName">{ranks[2].name}</div>
                    <div className="podiumSchool">{ranks[2].school}</div>
                    <div className="podiumRecord">{ranks[2].cpm}타</div>
                  </div>
                )}
              </div>
              <img className="trophy" src="/assets/trophy.png" alt="" />
              <div className="rankHead">
                <span className="c1">RANK</span>
                <span className="c2">PLAYER</span>
                <span className="c3">SCHOOL</span>
                <span className="c4">RECORD</span>
                <span className="c5">DATE</span>
              </div>
              {paged.length ? (
                paged.map((r, i) => (
                  <div
                    className={
                      'rankRow ' +
                      (r.name === player.name && r.school === player.school
                        ? 'mine'
                        : '')
                    }
                    style={{ top: 814 + i * 68 }}
                    key={`${r.name}-${r.cpm}-${i}`}
                  >
                    <span className="c1">
                      {String(page * PER_PAGE + i + 4).padStart(2, '0')}
                    </span>
                    <span className="c2">{r.name}</span>
                    <span className="c3">{r.school}</span>
                    <span className="c4">{r.cpm}타</span>
                    <span className="c5">{r.date}</span>
                  </div>
                ))
              ) : (
                <div className="emptyRank">
                  아직 기록이 없습니다.
                  <br />
                </div>
              )}
              {totalPages > 1 && (
                <div className="pager">
                  {Array.from({ length: totalPages }, (_, i) => (
                    <button
                      key={i}
                      className={i === page ? 'on' : ''}
                      onClick={() => setPage(i)}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
