/**
 * simai 채보 문법 파서 (패턴 분석용 부분 구현).
 * 지원: (BPM), {분할}, {#초}, 쉼표 진행, 동시치기(/ 와 연속 숫자 "27"), 유사 동시치기(`),
 *       탭(b/x/$/@ 수식자), 홀드 h[..], 슬라이드(모양·연결·* 분기, [a:b] [#초] [bpm#a:b]),
 *       터치 A~E(+h 홀드, f 불꽃), E 종료, || 주석.
 */

export type NoteKind = 'tap' | 'hold' | 'slide' | 'touch' | 'touchHold'

export interface Note {
  t: number // 초
  beat: number // 곡 시작부터의 박 위치 (BPM 변화 반영)
  kind: NoteKind
  /** 버튼 1~8. 터치는 영역 문자열(예: 'B3', 'C') */
  pos: number | string
  isBreak?: boolean
  /** 홀드/슬라이드 지속(초). 슬라이드는 대기 1박 제외한 이동 시간 */
  dur?: number
  /** 슬라이드 시작 대기(초) */
  wait?: number
  /** 슬라이드 모양 문자열(예: '-', '^', 'pp', 'V') 과 끝 버튼 */
  shape?: string
  end?: number
  /** 슬라이드에 별(머리) 탭이 있는지 */
  head?: boolean
}

export interface ParsedChart {
  notes: Note[]
  bpms: { t: number; bpm: number }[]
  divisions: number[]
  length: number
}

const SHAPES = ['pp', 'qq', '-', '^', '<', '>', 'v', 'p', 'q', 's', 'z', 'w', 'V']

function parseDuration(spec: string, bpm: number): { wait: number; dur: number } {
  // [8:1]  [#1.5]  [160#8:3]  [0.5##1.5]  [0.5##8:1]
  const beat = 60 / bpm
  let s = spec
  let waitBeat = beat
  let curBpm = bpm
  const dbl = s.match(/^([\d.]+)##(.*)$/)
  if (dbl) {
    waitBeat = parseFloat(dbl[1])
    s = dbl[2]
  }
  const sec = s.match(/^#([\d.]+)$/)
  if (sec) return { wait: waitBeat, dur: parseFloat(sec[1]) }
  const withBpm = s.match(/^([\d.]+)#(\d+):(\d+)$/)
  if (withBpm) {
    curBpm = parseFloat(withBpm[1])
    if (!dbl) waitBeat = 60 / curBpm
    return { wait: waitBeat, dur: (240 / curBpm / parseInt(withBpm[2], 10)) * parseInt(withBpm[3], 10) }
  }
  const frac = s.match(/^(\d+):(\d+)$/)
  if (frac) return { wait: waitBeat, dur: (240 / curBpm / parseInt(frac[1], 10)) * parseInt(frac[2], 10) }
  return { wait: waitBeat, dur: 0 }
}

/** 노트 하나(동시치기로 나뉜 조각) → Note[] */
function parseToken(tok: string, t: number, bpm: number, out: Omit<Note, 'beat'>[]) {
  tok = tok.trim()
  if (!tok) return
  // 연속 숫자 "27" = 2와 7 동시 탭
  if (/^[1-8]{2,}$/.test(tok)) {
    for (const ch of tok) out.push({ t, kind: 'tap', pos: Number(ch) })
    return
  }
  // 터치
  const touch = tok.match(/^([A-E])([1-8])?([hf]*)(\[[^\]]+\])?/)
  if (touch) {
    const pos = touch[1] + (touch[2] ?? '')
    if (touch[3].includes('h')) {
      const d = touch[4] ? parseDuration(touch[4].slice(1, -1), bpm).dur : 0
      out.push({ t, kind: 'touchHold', pos, dur: d })
    } else out.push({ t, kind: 'touch', pos })
    return
  }
  const m = tok.match(/^([1-8])([bx$@?!]*)(.*)$/)
  if (!m) return
  const pos = Number(m[1])
  const mods = m[2]
  let rest = m[3]
  const isBreak = mods.includes('b') || rest.startsWith('b')
  if (rest.startsWith('h') || /^[bx]*h/.test(rest)) {
    const d = rest.match(/\[([^\]]+)\]/)
    out.push({ t, kind: 'hold', pos, isBreak, dur: d ? parseDuration(d[1], bpm).dur : 0 })
    return
  }
  rest = rest.replace(/^[bx$@]+/, '')
  if (!rest) {
    out.push({ t, kind: 'tap', pos, isBreak })
    return
  }
  // 슬라이드: '*' 로 같은 시작점의 여러 갈래
  const head = !(mods.includes('?') || mods.includes('!'))
  const branches = rest.split('*')
  branches.forEach((br) => {
    let s = br
    let shapeAll = ''
    let end = pos
    let totalDur = 0
    let wait = 60 / bpm
    let cur = pos
    // 연결 슬라이드: 모양+끝 버튼(+[시간])을 반복
    while (s.length) {
      const sh = SHAPES.find((x) => s.startsWith(x))
      if (!sh) break
      s = s.slice(sh.length)
      const endM = s.match(/^([1-8]+)/)
      if (!endM) break
      s = s.slice(endM[1].length)
      cur = Number(endM[1].slice(-1))
      shapeAll += sh
      end = cur
      const d = s.match(/^\[([^\]]+)\]/)
      if (d) {
        const pd = parseDuration(d[1], bpm)
        wait = pd.wait
        totalDur += pd.dur
        s = s.slice(d[0].length)
      }
      s = s.replace(/^[bx]+/, '')
    }
    if (shapeAll) out.push({ t, kind: 'slide', pos, isBreak, shape: shapeAll, end, dur: totalDur, wait, head })
  })
  if (head) out.push({ t, kind: 'tap', pos, isBreak })
}

export function parseSimai(src: string): ParsedChart {
  const text = src.replace(/\|\|[^\n]*/g, '').replace(/\s+/g, '')
  const notes: Note[] = []
  const bpms: { t: number; bpm: number }[] = []
  const divisions = new Set<number>()
  let bpm = 120
  let div = 4
  let absStep: number | null = null
  let t = 0
  let beat = 0
  let buf = ''
  const step = () => (absStep !== null ? absStep : 240 / bpm / div)
  const stepBeat = () => (absStep !== null ? (absStep * bpm) / 60 : 4 / div)

  const flush = () => {
    if (!buf) return
    // 유사 동시치기(`)는 아주 짧은 간격으로 나눈다
    const pseudo = buf.split('`')
    pseudo.forEach((p, i) => {
      const before = notes.length
      for (const piece of p.split('/')) parseToken(piece, t + i * 0.01, bpm, notes)
      for (let k = before; k < notes.length; k++) notes[k].beat = beat
    })
    buf = ''
  }

  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '(') {
      const j = text.indexOf(')', i)
      bpm = parseFloat(text.slice(i + 1, j))
      bpms.push({ t, bpm })
      i = j
    } else if (c === '{') {
      const j = text.indexOf('}', i)
      const inner = text.slice(i + 1, j)
      if (inner.startsWith('#')) absStep = parseFloat(inner.slice(1))
      else {
        div = parseFloat(inner) // {0.5} 같은 소수 분할도 있다
        absStep = null
        divisions.add(div)
      }
      i = j
    } else if (c === '[') {
      const j = text.indexOf(']', i)
      buf += text.slice(i, j + 1)
      i = j
    } else if (c === ',') {
      flush()
      t += step()
      beat += stepBeat()
    } else if (c === 'E' && (buf === '' || buf.endsWith('/')) && /^\s*$/.test(text.slice(i + 1))) {
      break
    } else buf += c
  }
  flush()
  notes.sort((a, b) => a.t - b.t)
  return { notes, bpms, divisions: [...divisions], length: t }
}
