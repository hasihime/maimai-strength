/**
 * 채보 지표로 태그를 확인·추천한다.
 * 규칙은 docs/tag-validation.md의 검증(AUC)에서 쓸 만했던 태그만 넣었다.
 * 판정은 절대값이 아니라 "수집된 채보들 중 몇 퍼센트 위치인가"(백분위)로 한다.
 * relative 규칙은 레벨이 비슷한 채보끼리(±0.7)만 비교한다. 물량·동시치기처럼 레벨과 같이 오르는 지표용.
 */
import type { PatternMetrics } from './patterns'
import { makeResolver } from '../domain/match'
import { chartId, type Chart, type ChartType, type Difficulty } from '../domain/types'

/** 지표를 평평한 숫자 맵으로: jack → jackCov, jackLen */
export type FlatMetrics = Record<string, number>

export function flattenMetrics(m: PatternMetrics): FlatMetrics {
  const f: FlatMetrics = {}
  for (const [k, v] of Object.entries(m)) {
    if (typeof v === 'number') f[k] = Math.round(v * 1e4) / 1e4
    else if (v && typeof v === 'object') {
      f[`${k}Cov`] = Math.round(v.coverage * 1e4) / 1e4
      f[`${k}Len`] = v.longest
    }
  }
  return f
}

/** mai-notes 페이지에서 수집기로 만든 파일 (채보 원문 없이 지표만) */
export interface ChartMetricsFile {
  source: string
  collectedAt: string
  charts: { title: string; type: ChartType; diff: Difficulty; level: string; metrics: FlatMetrics }[]
}

export interface DetectRule {
  tag: string // 우리 태그 id
  metric: string
  relative?: boolean
  auc: number // 검증 때 AUC (신뢰도 표시용)
}

export const DETECT_RULES: DetectRule[] = [
  // AUC는 mai-notes 태그가 붙은 Lv.13 이상 600채보 기준 (docs/tag-validation.md)
  { tag: 'soflan', metric: 'bpmChanges', auc: 0.97 },
  { tag: 'swing', metric: 'offGridRatio', relative: true, auc: 0.9 },
  { tag: 'trill', metric: 'fastTrillCov', auc: 0.89 },
  { tag: 'touchMix', metric: 'touchRatio', auc: 0.88 },
  { tag: 'zigzag', metric: 'zigzagLen', auc: 0.86 },
  { tag: 'jack', metric: 'jackLen', auc: 0.83 },
  { tag: 'slowSpin', metric: 'spinCov', relative: true, auc: 0.83 },
  { tag: 'spin', metric: 'spinCov', auc: 0.82 },
  { tag: 'axisTrill', metric: 'axisTrillLen', auc: 0.82 },
  { tag: 'slowSweep', metric: 'sweepCov', relative: true, auc: 0.8 },
  { tag: 'slideHard', metric: 'slideRatio', auc: 0.79 },
  { tag: 'sweep', metric: 'sweepCov', auc: 0.77 },
  { tag: 'volume', metric: 'nps', relative: true, auc: 0.74 },
  { tag: 'each', metric: 'eachRatio', auc: 0.74 },
]

export type Verdict = 'ok' | 'weak' | 'suggest'
export interface Detection {
  tag: string
  pct: number // 0~1 백분위
  verdict: Verdict
}

export const WEAK_BELOW = 0.25 // 태그는 있는데 지표가 하위 25%
export const SUGGEST_FROM = 0.92 // 태그는 없는데 지표가 상위 8%

const lvNum = (l: string) => parseFloat(l) + (l.endsWith('+') ? 0.6 : 0)

/** 정렬된 배열에서 x 이하 비율 (같은 값은 절반) */
function pctOf(sorted: number[], x: number) {
  let lo = 0
  let hi = 0
  for (const v of sorted) {
    if (v < x) lo++
    else if (v === x) hi++
  }
  return (lo + hi / 2) / Math.max(1, sorted.length)
}

/** 채보별 판정. tagsOf(id)는 현재 붙어 있는 태그 id 목록 */
export function detectAll(
  file: ChartMetricsFile,
  charts: (Chart & { level?: string })[],
  tagsOf: (id: string) => string[],
  rules = DETECT_RULES,
) {
  const resolve = makeResolver(charts)
  const rows = file.charts
    .map((c) => ({ c, hit: resolve(c), lv: lvNum(c.level) }))
    .filter((r): r is typeof r & { hit: NonNullable<typeof r.hit> } => !!r.hit)

  const global = new Map(rules.map((r) => [r.metric, rows.map((x) => x.c.metrics[r.metric] ?? 0).sort((a, b) => a - b)]))
  const out: Record<string, Detection[]> = {}
  for (const row of rows) {
    const id = chartId(row.hit)
    const have = new Set(tagsOf(id))
    const ds: Detection[] = []
    for (const r of rules) {
      const x = row.c.metrics[r.metric] ?? 0
      const pool = r.relative
        ? rows.filter((o) => Math.abs(o.lv - row.lv) <= 0.7).map((o) => o.c.metrics[r.metric] ?? 0)
        : global.get(r.metric)!
      const pct = pctOf(pool, x)
      if (have.has(r.tag)) ds.push({ tag: r.tag, pct, verdict: pct < WEAK_BELOW ? 'weak' : 'ok' })
      else if (pct >= SUGGEST_FROM && x > 0) ds.push({ tag: r.tag, pct, verdict: 'suggest' })
    }
    out[id] = ds
  }
  return { detections: out, matched: rows.length, unmatched: file.charts.length - rows.length }
}
