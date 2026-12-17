import { type Axis, TAG_BY_ID } from './axes'
import type { Chart, ChartTag, PlayRecord } from './types'
import { chartId } from './types'

/** 랭크 경계에 맞춘 구간 선형 변환. 100.5 근처 압축을 펴준다. */
const ACH_KNOTS: [number, number][] = [
  [97, 0],
  [98, 1],
  [99, 2],
  [99.5, 3],
  [100, 4],
  [100.5, 5],
]

export function achievementToUnit(a: number): number {
  if (a <= ACH_KNOTS[0][0]) return Math.max(-10, a - ACH_KNOTS[0][0])
  for (let i = 1; i < ACH_KNOTS.length; i++) {
    const [x1, y1] = ACH_KNOTS[i]
    if (a <= x1) {
      const [x0, y0] = ACH_KNOTS[i - 1]
      return y0 + ((a - x0) / (x1 - x0)) * (y1 - y0)
    }
  }
  return 5
}

/** maimai DX 곡별 레이팅 계수 (달성률 하한 → 계수) */
const RATING_FACTORS: [number, number][] = [
  [100.5, 22.4], [100.4999, 22.2], [100, 21.6], [99.9999, 21.4], [99.5, 21.1], [99, 20.8], [98.9999, 20.6],
  [98, 20.3], [97, 20.0], [96.9999, 17.6], [94, 16.8], [90, 15.2], [80, 13.6], [79.9999, 12.8], [75, 12.0],
  [70, 11.2], [60, 9.6], [50, 8.0], [40, 6.4], [30, 4.8], [20, 3.2], [10, 1.6], [0, 0],
]

/** 곡별 레이팅 = floor(상수 × min(달성률, 100.5)/100 × 계수). 15.0 SSS+ 가 337. */
export function chartRating(constant: number, achievement: number): number {
  const a = Math.min(achievement, 100.5)
  const factor = RATING_FACTORS.find(([min]) => a >= min - 1e-9)?.[1] ?? 0
  return Math.floor(constant * (a / 100) * factor + 1e-9)
}

export interface Joined {
  chart: Chart
  record: PlayRecord
  tags: ChartTag[]
}

export function joinData(
  charts: Chart[],
  records: PlayRecord[],
  tags: Record<string, ChartTag[]>,
): Joined[] {
  const byId = new Map(charts.map((c) => [chartId(c), c]))
  const out: Joined[] = []
  for (const r of records) {
    const chart = byId.get(chartId(r))
    if (!chart) continue
    out.push({ chart, record: r, tags: tags[chartId(r)] ?? [] })
  }
  return out
}

/**
 * 상수 c에서의 기대 성과 E(c). 가우시안 커널 가중 평균(Nadaraya–Watson).
 * 레벨 필터와 무관하게 전체 기록으로 한 번만 만든다.
 */
export function makeBaseline(points: { c: number; u: number }[], bandwidth = 0.3) {
  return (c: number): number => {
    let num = 0
    let den = 0
    for (const p of points) {
      const z = (p.c - c) / bandwidth
      const k = Math.exp(-0.5 * z * z)
      num += k * p.u
      den += k
    }
    return den > 0 ? num / den : 0
  }
}

/** 채보의 축별 가중치 w_ik = min(1, Σ 매핑[t][k] × 강도/3) */
export function axisWeights(tags: ChartTag[]): Partial<Record<Axis, number>> {
  const w: Partial<Record<Axis, number>> = {}
  for (const t of tags) {
    const def = TAG_BY_ID[t.tag]
    if (!def) continue
    for (const [axis, v] of Object.entries(def.axes) as [Axis, number][]) {
      w[axis] = Math.min(1, (w[axis] ?? 0) + (v * t.strength) / 3)
    }
  }
  return w
}

export interface Scored extends Joined {
  unit: number
  expected: number
  residual: number
  rating: number // 곡별 레이팅
  /** 채보 측정으로 얻은 축 가중치 (태그와 별개로 보관, 표시용) */
  measured: Partial<Record<Axis, number>>
  weights: Partial<Record<Axis, number>>
}

/** 태그 가중치와 측정 가중치 중 큰 쪽을 쓴다 */
export function mergeWeights(a: Partial<Record<Axis, number>>, b: Partial<Record<Axis, number>>) {
  const w = { ...a }
  for (const [k, v] of Object.entries(b) as [Axis, number][]) w[k] = Math.max(w[k] ?? 0, v)
  return w
}

export function scoreCharts(all: Joined[], measured: Record<string, { weights: Partial<Record<Axis, number>> }> = {}): Scored[] {
  const baseline = makeBaseline(all.map((j) => ({ c: j.chart.constant, u: achievementToUnit(j.record.achievement) })))
  return all.map((j) => {
    const unit = achievementToUnit(j.record.achievement)
    const expected = baseline(j.chart.constant)
    const mw = measured[chartId(j.chart)]?.weights ?? {}
    return { ...j, unit, expected, residual: unit - expected, rating: chartRating(j.chart.constant, j.record.achievement), measured: mw, weights: mergeWeights(axisWeights(j.tags), mw) }
  })
}

export interface AxisScore {
  axis: Axis
  score: number // 축 스킬 = 해당 축 채보 중 곡 레이팅 상위 N곡의 평균 (곡 레이팅과 같은 단위)
  support: number // 점수에 들어간 채보 수 (최대 N)
  lowData: boolean
}

export interface AxisOptions {
  topN?: number
  minCount?: number
  minWeight?: number
}

export const AXIS_TOP_N = 10

/** 이 축의 채보로 치는 기준: 축 가중치가 이 값 이상 (강도 1짜리 부속 태그는 제외) */
const MIN_WEIGHT = 0.3

/** 축에 해당하는 채보를 곡 레이팅 높은 순으로 */
export function contributors(scored: Scored[], axis: Axis, minWeight = MIN_WEIGHT): Scored[] {
  return scored.filter((s) => (s.weights[axis] ?? 0) >= minWeight).sort((a, b) => b.rating - a.rating || b.record.achievement - a.record.achievement)
}

/**
 * 축 스킬 = 그 축에 해당하는 채보 중 곡 레이팅 상위 N곡(기본 10)의 평균.
 * maimai 레이팅이 곡별 레이팅 상위곡 합인 것과 같은 방식이라, 숫자는 곡 레이팅과 같은 단위다.
 */
export function axisScores(scored: Scored[], axes: readonly Axis[], opts: AxisOptions = {}): AxisScore[] {
  const topN = opts.topN ?? AXIS_TOP_N
  const minCount = opts.minCount ?? 5
  return axes.map((axis) => {
    const top = contributors(scored, axis, opts.minWeight).slice(0, topN)
    const score = top.length ? top.reduce((a, s) => a + s.rating, 0) / top.length : 0
    return { axis, score, support: top.length, lowData: top.length < minCount }
  })
}

export type ScoreMode = 'best' | 'residual'

export interface ResidualOptions {
  lambda?: number
  minSupport?: number
}

/**
 * 잔차 평균 방식: 상수 대비 얼마나 잘 쳤는지(잔차)를 축 가중치로 평균낸 상대 점수.
 * S_k = Σ w·d·(r − r̄) / (Σ w·d + λ), 표시값 = 50 + 10·S_k/σ (0~100).
 * r̄은 필터 안 분석 대상 채보의 평균 잔차라서 50은 '이 레벨 대역에서의 내 평균'이다.
 * d = 1 + 0.5·(c − 필터 내 최저 상수): 높은 상수일수록 신호가 강하다.
 */
export function axisScoresResidual(scored: Scored[], axes: readonly Axis[], opts: ResidualOptions = {}): AxisScore[] {
  const lambda = opts.lambda ?? 3
  const minSupport = opts.minSupport ?? 5
  const pool = scored.filter((s) => Object.keys(s.weights).length > 0)
  if (pool.length === 0) return axes.map((axis) => ({ axis, score: 50, support: 0, lowData: true }))
  const minC = Math.min(...pool.map((s) => s.chart.constant))
  const mean = pool.reduce((a, s) => a + s.residual, 0) / pool.length
  const sigma = Math.sqrt(pool.reduce((a, s) => a + (s.residual - mean) ** 2, 0) / pool.length) || 1
  return axes.map((axis) => {
    let num = 0
    let den = 0
    let support = 0
    for (const s of pool) {
      const w = s.weights[axis] ?? 0
      if (w === 0) continue
      const d = 1 + 0.5 * (s.chart.constant - minC)
      num += w * d * (s.residual - mean)
      den += w * d
      support += w
    }
    const score = Math.max(0, Math.min(100, 50 + (10 * (num / (den + lambda))) / sigma))
    return { axis, score, support, lowData: support < minSupport }
  })
}

export const RANK_THRESHOLDS = { S: 97, SS: 99, SSS: 100, 'SSS+': 100.5 } as const

export function rankCounts(records: PlayRecord[]) {
  const c = (t: number) => records.filter((r) => r.achievement >= t).length
  return { S: c(97), SS: c(99), SSS: c(100), 'SSS+': c(100.5) }
}

/** 상수 → 레벨 표기 (x.6 이상이 +) */
export function levelLabel(constant: number): string {
  const base = Math.floor(constant + 1e-9)
  return constant - base >= 0.6 - 1e-9 ? `${base}+` : `${base}`
}
