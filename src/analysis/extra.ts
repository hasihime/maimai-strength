/**
 * 추가 지표 (v2): 난타·복합 처리·경로 인식·양손 협응·슬라 완급·박자 변화용 후보.
 * 여러 후보를 한 번에 수집해 두고, mai-notes 태그와 맞춰 본 뒤 쓸 것만 measure.ts에서 고른다.
 * "입력 시점" = 같은 시각에 눌러야 하는 것들의 묶음 (탭·홀드 머리·별 머리·터치). 슬라이드 이동 자체는 뺀다.
 */
import type { Note, ParsedChart } from './simai'

export interface ExtraMetrics {
  inputPoints: number
  // 난타
  scatterCov: number // 151ms 미만 연속 단타 중, 4타 창에 3위치 이상이고 종연타·트릴·한방향 이동이 아닌 시점 비율
  scatterWideCov: number // 그중 직전 버튼과 2칸 이상 떨어진 시점 비율
  fastMixedCov: number // 동시치기가 섞인 빠른(200ms 미만) 구간의 입력 시점 비율
  // 복합 처리
  busyInputRatio: number // 홀드 유지 또는 슬라이드 진행 중에 들어오는 입력 시점 비율
  holdBusyRatio: number // 홀드 유지 중 입력 시점 비율
  slideBusyRatio: number // 슬라이드 진행(이동) 중 입력 시점 비율
  touchOuterMixRatio: number // 터치와 외곽 버튼이 같은 시점에 나오는 비율
  touchNearOuterRatio: number // 터치 앞뒤 200ms 안에 외곽 입력이 있는 터치 비율
  // 경로 인식
  multiPathRatio: number // 진행(대기 포함) 중인 슬라이드 경로가 둘 이상일 때의 입력 시점 비율
  multiPathTime: number // 경로가 둘 이상 겹친 시간 / 곡 길이
  complexShapeRatio: number // 꺾임·연결이 있는 슬라이드 비율 (pp qq s z w V, 연결)
  fanSlideRatio: number // 한 시작점에서 갈라지는 슬라이드 경로 비율
  longSlideRatio: number // 끝 버튼이 3칸 이상 떨어진 슬라이드 비율
  // 양손 협응
  eachPer100: number // 동시 입력 시점 / 입력 시점 × 100
  coordPer100: number // (동시 입력 + 홀드 중 추가 입력) / 입력 시점 × 100
  eachAsymRatio: number // 좌우 대칭이 아닌 동시치기 비율
  eachSlideRatio: number // 슬라이드 시작이 낀 동시치기 비율
  // 슬라 완급
  slidesPer100: number // 슬라이드 경로 수 / 입력 시점 × 100
  slideOddPer100: number // 대기 420ms 초과 또는 진행 135ms 미만/550ms 초과 슬라이드 / 입력 시점 × 100
  slideFastRatio: number // 진행 135ms 미만 슬라이드 비율
  slideSlowRatio: number // 진행 550ms 초과 슬라이드 비율
  slideLongWaitRatio: number // 대기 420ms 초과 슬라이드 비율
  slideOffBeatWaitRatio: number // 대기가 그 시점의 1박과 다른 슬라이드 비율
  slideDurSpread: number // 슬라이드 진행 시간의 변동계수 (완급 차이)
  slideSpeedSpread: number // 칸당 진행 시간의 변동계수
  // 박자 변화
  intervalShiftRatio: number // 연속 두 간격(24~420ms) 중 긴 쪽이 짧은 쪽의 1.36배를 넘는 비율
  // 지구력
  sustained30Nps: number // 가장 바쁜 30초의 초당 입력 수
}

const isInput = (n: Note) => n.kind !== 'slide'
const ring = (a: number, b: number) => {
  const d = Math.abs(a - b) % 8
  return Math.min(d, 8 - d)
}

function cv(xs: number[]) {
  if (xs.length < 2) return 0
  const m = xs.reduce((a, b) => a + b, 0) / xs.length
  if (m <= 0) return 0
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) / m
}

export function analyzeExtra(chart: ParsedChart): ExtraMetrics {
  const inputs = chart.notes.filter(isInput)
  const groups: Note[][] = []
  for (const n of inputs) {
    const g = groups[groups.length - 1]
    if (g && Math.abs(g[0].t - n.t) < 0.005) g.push(n)
    else groups.push([n])
  }
  const P = Math.max(1, groups.length)
  const gt = groups.map((g) => g[0].t)
  const slides = chart.notes.filter((n) => n.kind === 'slide')
  const S = Math.max(1, slides.length)

  // --- 난타 ---
  const single = groups.map((g) => (g.length === 1 && typeof g[0].pos === 'number' && (g[0].kind === 'tap' || g[0].kind === 'hold') ? (g[0].pos as number) : null))
  let scatter = 0
  let scatterWide = 0
  for (let i = 0; i < groups.length; i++) {
    if (single[i] === null) continue
    // i를 포함하는 4타 창 중 하나라도 조건을 만족하면 난타 시점
    let ok = false
    for (let s = Math.max(0, i - 3); s <= i && !ok; s++) {
      if (s + 3 >= groups.length) break
      const w = [s, s + 1, s + 2, s + 3]
      if (w.some((k) => single[k] === null)) continue
      if (w.slice(1).some((k) => gt[k] - gt[k - 1] >= 0.151)) continue
      const ps = w.map((k) => single[k] as number)
      if (new Set(ps).size < 3) continue
      if (ps.some((p, k) => k > 0 && p === ps[k - 1])) continue // 종연타
      const steps = ps.slice(1).map((p, k) => (((p - ps[k]) % 8) + 8) % 8)
      if (steps.every((d) => d === 1) || steps.every((d) => d === 7)) continue // 한 방향 이동
      ok = true
    }
    if (ok) {
      scatter++
      if (i > 0 && single[i - 1] !== null && ring(single[i] as number, single[i - 1] as number) >= 2) scatterWide++
    }
  }
  let fastMixed = 0
  for (let i = 0; i < groups.length; i++) {
    const near = (j: number) => j >= 0 && j < groups.length && Math.abs(gt[j] - gt[i]) < 0.2
    const win = [i - 2, i - 1, i, i + 1, i + 2].filter(near)
    if (win.length >= 4 && win.some((j) => groups[j].length >= 2) && win.some((j) => groups[j].length === 1)) fastMixed++
  }

  // --- 복합 처리 ---
  const holds = chart.notes.filter((n) => (n.kind === 'hold' || n.kind === 'touchHold') && (n.dur ?? 0) > 0.15).map((n) => [n.t, n.t + (n.dur ?? 0)] as const)
  const travel = slides.filter((s) => (s.dur ?? 0) > 0).map((s) => [s.t + (s.wait ?? 0), s.t + (s.wait ?? 0) + (s.dur ?? 0)] as const)
  const paths = slides.filter((s) => (s.dur ?? 0) > 0).map((s) => [s.t, s.t + (s.wait ?? 0) + (s.dur ?? 0)] as const)
  const inside = (spans: (readonly [number, number])[], t: number) => spans.reduce((c, [a, b]) => c + (t > a + 0.02 && t < b - 0.02 ? 1 : 0), 0)
  let holdBusy = 0
  let slideBusy = 0
  let busy = 0
  let multiPath = 0
  for (const t of gt) {
    const h = inside(holds, t) > 0
    const s = inside(travel, t) > 0
    if (h) holdBusy++
    if (s) slideBusy++
    if (h || s) busy++
    if (inside(paths, t) >= 2) multiPath++
  }
  const isTouch = (n: Note) => n.kind === 'touch' || n.kind === 'touchHold'
  const touchOuterMix = groups.filter((g) => g.some(isTouch) && g.some((n) => !isTouch(n))).length
  const touchGroups = groups.map((g, i) => (g.some(isTouch) ? i : -1)).filter((i) => i >= 0)
  const touchNearOuter = touchGroups.filter((i) => [i - 1, i, i + 1].some((j) => j >= 0 && j < groups.length && Math.abs(gt[j] - gt[i]) < 0.2 && groups[j].some((n) => !isTouch(n)))).length

  // --- 경로 인식 ---
  let multiTime = 0
  {
    const ev: [number, number][] = []
    for (const [a, b] of paths) ev.push([a, 1], [b, -1])
    ev.sort((x, y) => x[0] - y[0] || x[1] - y[1])
    let active = 0
    let prev = 0
    for (const [t, d] of ev) {
      if (active >= 2) multiTime += t - prev
      active += d
      prev = t
    }
  }
  const duration = Math.max(1, (gt[gt.length - 1] ?? 0) - (gt[0] ?? 0))
  const complex = slides.filter((s) => /pp|qq|s|z|w|V/.test(s.shape ?? '') || (s.shape ?? '').replace(/pp|qq/g, 'x').length >= 2).length
  const startKey = (s: Note) => `${s.t.toFixed(3)}|${s.pos}`
  const starts = new Map<string, number>()
  for (const s of slides) starts.set(startKey(s), (starts.get(startKey(s)) ?? 0) + 1)
  const fan = slides.filter((s) => (starts.get(startKey(s)) ?? 0) >= 2).length
  const longSlides = slides.filter((s) => typeof s.pos === 'number' && typeof s.end === 'number' && ring(s.pos, s.end) >= 3).length

  // --- 양손 협응 ---
  const eachG = groups.filter((g) => g.length >= 2)
  const outer = (g: Note[]) => g.filter((n) => typeof n.pos === 'number').map((n) => n.pos as number)
  const eachAsym = eachG.filter((g) => {
    const o = outer(g)
    return o.length >= 2 && (o[0] + o[1]) % 8 !== 1 // 좌우 대칭 쌍은 합이 9 (1-8, 2-7, 3-6, 4-5)
  }).length
  const slideStartTimes = new Set(slides.map((s) => s.t.toFixed(3)))
  const eachSlide = eachG.filter((g) => slideStartTimes.has(g[0].t.toFixed(3))).length

  // --- 슬라 완급 ---
  const timed = slides.filter((s) => (s.dur ?? 0) > 0)
  const fast = timed.filter((s) => (s.dur as number) < 0.135).length
  const slow = timed.filter((s) => (s.dur as number) > 0.55).length
  const longWait = timed.filter((s) => (s.wait ?? 0) > 0.42).length
  const odd = timed.filter((s) => (s.wait ?? 0) > 0.42 || (s.dur as number) < 0.135 || (s.dur as number) > 0.55).length
  const bpmAt = (t: number) => {
    let b = chart.bpms[0]?.bpm ?? 120
    for (const x of chart.bpms) if (x.t <= t + 1e-6) b = x.bpm
    return b
  }
  const offBeatWait = timed.filter((s) => Math.abs((s.wait ?? 0) - 60 / bpmAt(s.t)) > 0.01).length
  const perStep = timed
    .filter((s) => typeof s.pos === 'number' && typeof s.end === 'number')
    .map((s) => (s.dur as number) / Math.max(1, ring(s.pos as number, s.end as number)))

  // --- 박자 변화 ---
  let pairs = 0
  let shifts = 0
  for (let i = 2; i < gt.length; i++) {
    const a = gt[i - 1] - gt[i - 2]
    const b = gt[i] - gt[i - 1]
    if (a < 0.024 || a > 0.42 || b < 0.024 || b > 0.42) continue
    pairs++
    if (Math.max(a, b) / Math.min(a, b) > 1.36) shifts++
  }

  // --- 지구력 ---
  const it = inputs.map((n) => n.t)
  let best = 0
  for (let i = 0, j = 0; i < it.length; i++) {
    while (it[i] - it[j] > 30) j++
    best = Math.max(best, (i - j + 1) / 30)
  }

  return {
    inputPoints: groups.length,
    scatterCov: scatter / P,
    scatterWideCov: scatterWide / P,
    fastMixedCov: fastMixed / P,
    busyInputRatio: busy / P,
    holdBusyRatio: holdBusy / P,
    slideBusyRatio: slideBusy / P,
    touchOuterMixRatio: touchOuterMix / P,
    touchNearOuterRatio: touchGroups.length ? touchNearOuter / touchGroups.length : 0,
    multiPathRatio: multiPath / P,
    multiPathTime: multiTime / duration,
    complexShapeRatio: complex / S,
    fanSlideRatio: fan / S,
    longSlideRatio: longSlides / S,
    eachPer100: (eachG.length / P) * 100,
    coordPer100: ((eachG.length + holdBusy) / P) * 100,
    eachAsymRatio: eachG.length ? eachAsym / eachG.length : 0,
    eachSlideRatio: eachG.length ? eachSlide / eachG.length : 0,
    slidesPer100: (slides.length / P) * 100,
    slideOddPer100: (odd / P) * 100,
    slideFastRatio: timed.length ? fast / timed.length : 0,
    slideSlowRatio: timed.length ? slow / timed.length : 0,
    slideLongWaitRatio: timed.length ? longWait / timed.length : 0,
    slideOffBeatWaitRatio: timed.length ? offBeatWait / timed.length : 0,
    slideDurSpread: cv(timed.map((s) => s.dur as number)),
    slideSpeedSpread: cv(perStep),
    intervalShiftRatio: pairs ? shifts / pairs : 0,
    sustained30Nps: best,
  }
}
