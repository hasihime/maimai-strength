/**
 * 파싱된 채보에서 배치 패턴을 찾아 지표로 만든다.
 * 각 지표는 "그 패턴에 속한 노트 수 / 전체 탭류 노트 수"(커버리지)와 최장 길이를 함께 낸다.
 * 임계값은 mai-notes 태그로 검증하며 조정할 시작값이다.
 */
import type { Note, ParsedChart } from './simai'
import { analyzeExtra, type ExtraMetrics } from './extra'

export interface PatternMetrics extends ExtraMetrics {
  noteCount: number
  durationSec: number
  nps: number // 초당 노트
  peakNps: number // 2초 창 최대
  sustainedNps: number // 20초 창 최대 평균 (체력)
  jack: Run
  trill: Run
  axisTrill: Run
  spin: Run // 같은 방향 인접 이동 8개 이상
  sweep: Run // 같은 방향 인접 이동 4~7개
  zigzag: Run // 인접 이동이 방향을 바꾸며 이어짐
  stream: Run // 위에 해당하지 않는 빠른 연속 단타
  microJack: Run // 빠른 구간 안의 2연타(같은 버튼 두 번)
  fastTrill: Run // 간격 0.1초 이하 트릴
  offGridRatio: number // 16분 격자에서 벗어난 노트 비율 (셋잇단·엇박)
  busyTapRatio: number // 홀드·슬라이드를 처리하는 중에 치는 탭 비율 (混フレ: 양손 따로 놀기)
  eachRatio: number // 동시치기 묶음 비율
  eachFastShare: number // 동시치기 중 앞뒤 0.2초 안에 다른 노트가 붙은 비율 (빠른 イーチ)
  slideRatio: number // 슬라이드 / 전체
  slideOverlap: number // 동시에 진행 중인 슬라이드가 2개 이상인 시간 비율
  slideChain: number // 이전 슬라이드가 끝나자마자 시작하는 슬라이드 비율
  touchRatio: number
  holdRatio: number
  bpmChanges: number
  oddDivisionRatio: number // 3·6·12·24 분할 등 셋잇단 비율
}

export interface Run {
  coverage: number // 0~1
  longest: number // 노트 수
}

/** 손으로 치는 단일 입력 이벤트: 탭, 홀드 머리, 별 머리 (터치 제외) */
interface Hit {
  t: number
  pos: number
}

const FAST = 0.16 // 이 간격(초) 이하로 이어지면 "빠른 연속"으로 본다 (16분 ≈ 94BPM+)

function ringStep(a: number, b: number): number {
  const d = (((b - a) % 8) + 8) % 8
  return d === 1 ? 1 : d === 7 ? -1 : d === 0 ? 0 : 99
}

function groupsByTime(notes: Note[]) {
  const groups: Note[][] = []
  for (const n of notes) {
    const g = groups[groups.length - 1]
    if (g && Math.abs(g[0].t - n.t) < 0.005) g.push(n)
    else groups.push([n])
  }
  return groups
}

/** 빠르게 이어지는 단타 구간들을 뽑는다 (동시치기 묶음에서 끊김) */
function fastSingleRuns(hits: Hit[][]): Hit[][] {
  const runs: Hit[][] = []
  let cur: Hit[] = []
  for (const g of hits) {
    const last = cur[cur.length - 1]
    if (g.length === 1 && last && g[0].t - last.t <= FAST) cur.push(g[0])
    else {
      if (cur.length >= 3) runs.push(cur)
      cur = g.length === 1 ? [g[0]] : []
    }
  }
  if (cur.length >= 3) runs.push(cur)
  return runs
}

function mark(len: number, minLen: number, out: { covered: number; longest: number }) {
  if (len >= minLen) {
    out.covered += len
    out.longest = Math.max(out.longest, len)
  }
}

export function analyze(chart: ParsedChart): PatternMetrics {
  const all = chart.notes
  const hitNotes = all.filter((n) => n.kind === 'tap' || n.kind === 'hold')
  const groups = groupsByTime(hitNotes)
  const hits: Hit[][] = groups.map((g) => g.map((n) => ({ t: n.t, pos: n.pos as number })))
  const total = Math.max(1, hitNotes.length)

  const acc = {
    jack: { covered: 0, longest: 0 },
    trill: { covered: 0, longest: 0 },
    axisTrill: { covered: 0, longest: 0 },
    spin: { covered: 0, longest: 0 },
    sweep: { covered: 0, longest: 0 },
    zigzag: { covered: 0, longest: 0 },
    stream: { covered: 0, longest: 0 },
    microJack: { covered: 0, longest: 0 },
    fastTrill: { covered: 0, longest: 0 },
  }

  for (const run of fastSingleRuns(hits)) {
    const used = new Array(run.length).fill(false)
    const take = (i: number, j: number) => {
      for (let k = i; k < j; k++) used[k] = true
    }
    // 종연타: 같은 버튼 반복
    for (let i = 0; i < run.length; ) {
      let j = i + 1
      while (j < run.length && run[j].pos === run[i].pos) j++
      if (j - i >= 3) {
        mark(j - i, 3, acc.jack)
        take(i, j)
      } else if (j - i === 2) mark(2, 2, acc.microJack)
      i = j
    }
    // 트릴: A B A B …
    for (let i = 0; i + 1 < run.length; ) {
      const a = run[i].pos
      const b = run[i + 1].pos
      let j = i + 1
      while (j < run.length && run[j].pos === ((j - i) % 2 === 0 ? a : b) && a !== b) j++
      if (j - i >= 5) {
        mark(j - i, 5, acc.trill)
        const avg = (run[j - 1].t - run[i].t) / (j - i - 1)
        if (avg <= 0.1) mark(j - i, 5, acc.fastTrill)
        take(i, j)
        i = j
      } else i++
    }
    // 축 트릴: A x A y A z (짝수 자리가 고정, 홀수 자리는 바뀜)
    for (let i = 0; i + 1 < run.length; ) {
      const a = run[i].pos
      let j = i + 1
      while (j < run.length && ((j - i) % 2 === 0 ? run[j].pos === a : run[j].pos !== a)) j++
      const odd = new Set(run.slice(i, j).filter((_, k) => k % 2 === 1).map((h) => h.pos))
      if (j - i >= 6 && odd.size >= 2) {
        mark(j - i, 6, acc.axisTrill)
        take(i, j)
        i = j
      } else i++
    }
    // 회전·쓸기·왕복: 인접 버튼 이동
    for (let i = 0; i + 1 < run.length; ) {
      let j = i + 1
      const dir = ringStep(run[i].pos, run[i + 1].pos)
      if (Math.abs(dir) !== 1 || used[i] || used[i + 1]) {
        i++
        continue
      }
      let turns = 0
      let curDir = dir
      while (j < run.length) {
        const d = ringStep(run[j - 1].pos, run[j].pos)
        if (Math.abs(d) !== 1 || used[j]) break
        if (d !== curDir) {
          turns++
          curDir = d
        }
        j++
      }
      const len = j - i
      if (turns === 0 && len >= 8) mark(len, 8, acc.spin)
      else if (turns === 0 && len >= 4) mark(len, 4, acc.sweep)
      else if (turns >= 1 && len >= 5) mark(len, 5, acc.zigzag)
      if (len >= 4) take(i, j)
      i = Math.max(j - 1, i + 1)
    }
    // 난타: 남은 빠른 단타 중 6개 이상 이어지는 것
    let s = -1
    for (let k = 0; k <= run.length; k++) {
      if (k < run.length && !used[k]) {
        if (s < 0) s = k
      } else if (s >= 0) {
        mark(k - s, 6, acc.stream)
        s = -1
      }
    }
  }

  const toRun = (x: { covered: number; longest: number }): Run => ({ coverage: x.covered / total, longest: x.longest })

  // 밀도
  const times = all.map((n) => n.t)
  const duration = Math.max(1, (times[times.length - 1] ?? 0) - (times[0] ?? 0))
  const windowMax = (w: number) => {
    let best = 0
    let j = 0
    for (let i = 0; i < times.length; i++) {
      while (times[i] - times[j] > w) j++
      best = Math.max(best, (i - j + 1) / w)
    }
    return best
  }

  // 슬라이드
  const slides = all.filter((n) => n.kind === 'slide')
  const intervals = slides.map((s) => [s.t + (s.wait ?? 0), s.t + (s.wait ?? 0) + (s.dur ?? 0)] as const)
  let overlapTime = 0
  let slideTime = 0
  {
    const ev: [number, number][] = []
    for (const [a, b] of intervals) {
      ev.push([a, 1], [b, -1])
    }
    ev.sort((x, y) => x[0] - y[0] || x[1] - y[1])
    let active = 0
    let prev = 0
    for (const [tt, d] of ev) {
      if (active >= 1) slideTime += tt - prev
      if (active >= 2) overlapTime += tt - prev
      active += d
      prev = tt
    }
  }
  let chained = 0
  const sortedEnds = intervals.map((x) => x[1]).sort((a, b) => a - b)
  for (const s of slides) {
    if (sortedEnds.some((e) => Math.abs(e - s.t) < 0.06)) chained++
  }

  // 다른 손이 홀드·슬라이드 중일 때 들어오는 탭
  const busySpans = [
    ...all.filter((n) => n.kind === 'hold').map((n) => [n.t, n.t + (n.dur ?? 0)] as const),
    ...intervals,
  ].filter(([a, b]) => b - a > 0.15)
  const tapNotes = all.filter((n) => n.kind === 'tap')
  const busyTaps = tapNotes.filter((n) => busySpans.some(([a, b]) => n.t > a + 0.02 && n.t < b - 0.02)).length

  // 빠른 동시치기: 앞뒤 0.2초 안에 다른 입력이 있는 동시치기 묶음
  let eachFast = 0
  let eachAll = 0
  for (let i = 0; i < groups.length; i++) {
    if (groups[i].length < 2) continue
    eachAll++
    const t0 = groups[i][0].t
    if ((i > 0 && t0 - groups[i - 1][0].t <= 0.2) || (i + 1 < groups.length && groups[i + 1][0].t - t0 <= 0.2)) eachFast++
  }

  const eachGroups = groupsByTime(all.filter((n) => n.kind !== 'slide')).filter((g) => g.length >= 2).length
  const nonSlideGroups = Math.max(1, groupsByTime(all.filter((n) => n.kind !== 'slide')).length)

  return {
    ...analyzeExtra(chart),
    noteCount: all.length,
    durationSec: duration,
    nps: all.length / duration,
    peakNps: windowMax(2),
    sustainedNps: windowMax(20),
    jack: toRun(acc.jack),
    trill: toRun(acc.trill),
    axisTrill: toRun(acc.axisTrill),
    spin: toRun(acc.spin),
    sweep: toRun(acc.sweep),
    zigzag: toRun(acc.zigzag),
    stream: toRun(acc.stream),
    microJack: toRun(acc.microJack),
    fastTrill: toRun(acc.fastTrill),
    offGridRatio: all.filter((n) => {
      const x = (n.beat * 4) % 1
      return Math.min(x, 1 - x) > 0.02
    }).length / Math.max(1, all.length),
    busyTapRatio: tapNotes.length ? busyTaps / tapNotes.length : 0,
    eachRatio: eachGroups / nonSlideGroups,
    eachFastShare: eachAll ? eachFast / eachAll : 0,
    slideRatio: slides.length / Math.max(1, all.length),
    slideOverlap: slideTime > 0 ? overlapTime / slideTime : 0,
    slideChain: slides.length ? chained / slides.length : 0,
    touchRatio: all.filter((n) => n.kind === 'touch' || n.kind === 'touchHold').length / Math.max(1, all.length),
    holdRatio: all.filter((n) => n.kind === 'hold' || n.kind === 'touchHold').length / Math.max(1, all.length),
    bpmChanges: Math.max(0, new Set(chart.bpms.map((b) => b.bpm)).size - 1),
    oddDivisionRatio: chart.divisions.filter((d) => d % 3 === 0).length / Math.max(1, chart.divisions.length),
  }
}
