import { describe, expect, it } from 'vitest'
import { measureAll } from './measure'
import type { ChartMetricsFile } from './detect'
import type { Chart } from '../domain/types'
import { joinData, scoreCharts, axisScores } from '../domain/scoring'

const charts: (Chart & { level: string })[] = Array.from({ length: 20 }, (_, i) => ({
  songId: `s${i}`, title: `Song ${i}`, type: 'DX', diff: 'MASTER', constant: 14, level: '14',
}))
const file: ChartMetricsFile = {
  source: 'test',
  collectedAt: '2026-12-16',
  charts: charts.map((c, i) => ({ title: c.title, type: 'DX', diff: 'MASTER', level: '14', metrics: { fastTrillCov: i / 100, slideRatio: 0 } })),
}

describe('measureAll', () => {
  const m = measureAll(file, charts)
  it('gives axis weight only to the top 20% of a metric', () => {
    expect(m['s19|DX|MASTER'].weights.trill).toBeGreaterThan(0.8)
    expect(m['s16|DX|MASTER'].weights.trill).toBeGreaterThan(0.3)
    expect(m['s10|DX|MASTER'].weights.trill).toBeUndefined()
  })
  it('never counts a zero metric', () => {
    expect(m['s19|DX|MASTER'].weights.slide).toBeUndefined()
  })
  it('lets untagged charts into axis scores', () => {
    const records = charts.map((c) => ({ ...c, achievement: 100 }))
    const scored = scoreCharts(joinData(charts, records, {}), m)
    const [trill] = axisScores(scored, ['trill'])
    expect(trill.support).toBe(4)
    expect(trill.score).toBe(302)
  })
})
