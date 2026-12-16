/**
 * 채보 지표로 축 소속을 직접 잰다 (태그가 없는 채보도 축 점수에 넣기 위해).
 * mai-notes 태그가 붙은 Lv.13 이상 598채보와 맞춰 봐서 쓸 만했던 축만 넣었다 (docs/tag-validation.md).
 * 난타·복합 처리·경로 인식·양손 협응·슬라 완급은 지금 지표로는 태그와 맞지 않아 태그만 쓴다.
 */
import type { Axis } from '../domain/axes'
import { makeResolver } from '../domain/match'
import { chartId, type Chart } from '../domain/types'
import type { ChartMetricsFile, FlatMetrics } from './detect'

export interface AxisMeasure {
  value: (m: FlatMetrics) => number
  /** 레벨이 오르면 같이 오르는 지표는 비슷한 레벨(±0.7)끼리만 비교한다 */
  relative?: boolean
  auc: number
}

const g = (m: FlatMetrics, k: string) => m[k] ?? 0

export const AXIS_MEASURES: Partial<Record<Axis, AxisMeasure>> = {
  trill: { value: (m) => g(m, 'fastTrillCov'), auc: 0.84 },
  spin: { value: (m) => g(m, 'spinCov') + g(m, 'sweepCov'), auc: 0.83 },
  slide: { value: (m) => g(m, 'slideRatio'), auc: 0.79 },
  jack: { value: (m) => g(m, 'jackCov') + g(m, 'microJackCov'), auc: 0.74 },
  rhythm: { value: (m) => g(m, 'offGridRatio') + 0.05 * Math.min(g(m, 'bpmChanges'), 5), auc: 0.74 },
  burst: { value: (m) => g(m, 'peakNps'), relative: true, auc: 0.72 },
  stamina: { value: (m) => g(m, 'sustainedNps'), relative: true, auc: 0.62 },
}

/** 이 백분위 이상이면 그 축의 채보로 본다 */
export const MEASURE_FROM = 0.8

const lvNum = (l: string) => parseFloat(l) + (l.endsWith('+') ? 0.6 : 0)

function pctOf(pool: number[], x: number) {
  let lo = 0
  let eq = 0
  for (const v of pool) {
    if (v < x) lo++
    else if (v === x) eq++
  }
  return (lo + eq / 2) / Math.max(1, pool.length)
}

export interface Measured {
  /** 축별 백분위 0~1 (잰 축만) */
  pct: Partial<Record<Axis, number>>
  /** 축 가중치: 백분위 0.8 → 0.3, 1.0 → 1 (그 아래는 없음) */
  weights: Partial<Record<Axis, number>>
}

export function measureAll(file: ChartMetricsFile, charts: (Chart & { level?: string })[]): Record<string, Measured> {
  const resolve = makeResolver(charts)
  const rows = file.charts
    .map((c) => ({ c, hit: resolve(c), lv: lvNum(c.level) }))
    .filter((r): r is typeof r & { hit: NonNullable<typeof r.hit> } => !!r.hit)
  const out: Record<string, Measured> = {}
  for (const r of rows) out[chartId(r.hit)] = { pct: {}, weights: {} }
  for (const [axis, def] of Object.entries(AXIS_MEASURES) as [Axis, AxisMeasure][]) {
    const vals = rows.map((r) => def.value(r.c.metrics))
    rows.forEach((r, i) => {
      const pool = def.relative ? vals.filter((_, j) => Math.abs(rows[j].lv - r.lv) <= 0.7) : vals
      const pct = vals[i] > 0 ? pctOf(pool, vals[i]) : 0
      const m = out[chartId(r.hit)]
      m.pct[axis] = pct
      if (pct >= MEASURE_FROM) m.weights[axis] = 0.3 + (0.7 * (pct - MEASURE_FROM)) / (1 - MEASURE_FROM)
    })
  }
  return out
}
