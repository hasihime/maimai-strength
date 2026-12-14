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
  weights: Partial<Record<Axis, number>>
}

export function scoreCharts(all: Joined[]): Scored[] {
  const baseline = makeBaseline(all.map((j) => ({ c: j.chart.constant, u: achievementToUnit(j.record.achievement) })))
  return all.map((j) => {
    const unit = achievementToUnit(j.record.achievement)
    const expected = baseline(j.chart.constant)
    return { ...j, unit, expected, residual: unit - expected, weights: axisWeights(j.tags) }
  })
}

export interface AxisScore {
  axis: Axis
  score: number // 0~100, 50 = 내 평균
  support: number // 유효 표본 수 Σw
  lowData: boolean
}

export interface AxisOptions {
  lambda?: number
  minSupport?: number
}

/**
 * S_k = Σ w·d·(r − r̄) / (Σ w·d + λ), 표시값 = 50 + 10·S_k/σ.
 * r̄은 필터 안 채보의 평균 잔차라서, 50은 항상 '이 레벨 대역에서의 내 평균'이다.
 * d = 1 + 0.5·(c − 필터 내 최저 상수): 높은 상수일수록 신호가 강하다.
 */
export function axisScores(scored: Scored[], axes: readonly Axis[], opts: AxisOptions = {}): AxisScore[] {
  const lambda = opts.lambda ?? 3
  const minSupport = opts.minSupport ?? 5
  const tagged = scored.filter((s) => s.tags.length > 0)
  if (tagged.length === 0) return axes.map((axis) => ({ axis, score: 50, support: 0, lowData: true }))
  const minC = Math.min(...tagged.map((s) => s.chart.constant))
  const mean = tagged.reduce((a, s) => a + s.residual, 0) / tagged.length
  const sigma = Math.sqrt(tagged.reduce((a, s) => a + (s.residual - mean) ** 2, 0) / tagged.length) || 1
  return axes.map((axis) => {
    let num = 0
    let den = 0
    let support = 0
    for (const s of tagged) {
      const w = s.weights[axis] ?? 0
      if (w === 0) continue
      const d = 1 + 0.5 * (s.chart.constant - minC)
      num += w * d * (s.residual - mean)
      den += w * d
      support += w
    }
    const S = num / (den + lambda)
    const score = Math.max(0, Math.min(100, 50 + (10 * S) / sigma))
    return { axis, score, support, lowData: support < minSupport }
  })
}

/** 축에 기여한 채보를 잔차 순으로 (강점 → 약점) */
export function contributors(scored: Scored[], axis: Axis): Scored[] {
  return scored.filter((s) => (s.weights[axis] ?? 0) > 0).sort((a, b) => b.residual - a.residual)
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
