/**
 * 채보 지표로 축 소속을 직접 잰다 (태그가 없는 채보도 축 점수에 넣기 위해).
 * mai-notes 태그가 붙은 Lv.13 이상 598채보와 맞춰 본 결과(auc)를 축마다 적어 둔다 (docs/tag-validation.md).
 * 0.7 미만인 축(경로 인식·복합 처리·양손 협응·지구력)은 신뢰도가 낮다고 화면에 표시한다.
 */
import type { Axis } from '../domain/axes'
import { makeResolver } from '../domain/match'
import { chartId, type Chart } from '../domain/types'
import type { ChartMetricsFile, FlatMetrics } from './detect'

export interface AxisMeasure {
  /** 지표 후보들. 여러 개면 각각의 백분위 중 가장 높은 값을 쓴다 */
  values: ((m: FlatMetrics) => number)[]
  /** 레벨이 오르면 같이 오르는 지표는 비슷한 레벨(±0.7)끼리만 비교한다 */
  relative?: boolean
  /** 이 백분위 이상이면 그 축의 채보로 본다 (지표가 여러 개면 합집합이 커지므로 더 높게) */
  from: number
  /** 관련 mai-notes 태그가 붙은 채보를 얼마나 잘 가르는지 (598채보 기준) */
  auc: number
}

const g = (m: FlatMetrics, k: string) => m[k] ?? 0
const k = (name: string) => (m: FlatMetrics) => g(m, name)

export const AXIS_MEASURES: Partial<Record<Axis, AxisMeasure>> = {
  trill: { values: [k('fastTrillCov')], from: 0.8, auc: 0.84 },
  spin: { values: [(m) => g(m, 'spinCov') + g(m, 'sweepCov')], from: 0.8, auc: 0.83 },
  slide: { values: [k('slideRatio')], from: 0.8, auc: 0.79 },
  rhythm: { values: [(m) => g(m, 'offGridRatio') + 0.05 * Math.min(g(m, 'bpmChanges'), 5), k('intervalShiftRatio')], from: 0.9, auc: 0.76 },
  slideControl: { values: [k('slideFastRatio'), k('slideOffBeatWaitRatio'), k('slideOddPer100')], from: 0.9, auc: 0.75 },
  jack: { values: [(m) => g(m, 'jackCov') + g(m, 'microJackCov')], from: 0.8, auc: 0.74 },
  burst: { values: [k('peakNps')], relative: true, from: 0.8, auc: 0.72 },
  stream: { values: [k('scatterWideCov')], from: 0.8, auc: 0.7 },
  reading: { values: [k('slideBusyRatio'), k('multiPathTime')], from: 0.9, auc: 0.69 },
  technical: { values: [k('holdBusyRatio'), k('touchOuterMixRatio'), k('holdRatio')], from: 0.9, auc: 0.67 },
  coordination: { values: [k('coordPer100')], from: 0.9, auc: 0.63 },
  stamina: { values: [k('sustainedNps')], relative: true, from: 0.8, auc: 0.62 },
}

/** 이 값 미만이면 화면에 "측정 신뢰도 낮음"으로 알린다 */
export const LOW_AUC = 0.7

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
  /** 축 가중치: 기준 백분위 → 0.3, 1.0 → 1 (그 아래는 없음) */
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
    const best = rows.map(() => 0)
    for (const value of def.values) {
      const vals = rows.map((r) => value(r.c.metrics))
      // 아직 재지 않은 지표(구버전 파일)는 건너뛴다
      if (vals.every((v) => v === 0)) continue
      rows.forEach((r, i) => {
        if (vals[i] <= 0) return
        const pool = def.relative ? vals.filter((_, j) => Math.abs(rows[j].lv - r.lv) <= 0.7) : vals
        best[i] = Math.max(best[i], pctOf(pool, vals[i]))
      })
    }
    rows.forEach((r, i) => {
      const m = out[chartId(r.hit)]
      m.pct[axis] = best[i]
      if (best[i] >= def.from) m.weights[axis] = 0.3 + (0.7 * (best[i] - def.from)) / (1 - def.from)
    })
  }
  return out
}
