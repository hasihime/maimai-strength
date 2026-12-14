import { describe, expect, it } from 'vitest'
import { detectAll, type ChartMetricsFile } from './detect'
import type { Chart } from '../domain/types'

const charts: (Chart & { level: string })[] = Array.from({ length: 20 }, (_, i) => ({
  songId: `s${i}`, title: `Song ${i}`, type: 'DX', diff: 'MASTER', constant: 13, level: '13',
}))
const file: ChartMetricsFile = {
  source: 'test',
  collectedAt: '2026-12-14',
  charts: charts.map((c, i) => ({ title: c.title, type: 'DX', diff: 'MASTER', level: '13', metrics: { bpmChanges: i === 19 ? 10 : 0, jackCov: i / 100 } })),
}

describe('detectAll', () => {
  it('confirms, flags weak tags and suggests missing ones', () => {
    const tagged: Record<string, string[]> = { 's0|DX|MASTER': ['jack'], 's18|DX|MASTER': ['jack'] }
    const { detections, matched } = detectAll(file, charts, (id) => tagged[id] ?? [])
    expect(matched).toBe(20)
    expect(detections['s0|DX|MASTER'].find((d) => d.tag === 'jack')?.verdict).toBe('weak')
    expect(detections['s18|DX|MASTER'].find((d) => d.tag === 'jack')?.verdict).toBe('ok')
    expect(detections['s19|DX|MASTER'].map((d) => d.verdict === 'suggest' && d.tag)).toContain('soflan')
    expect(detections['s5|DX|MASTER'].some((d) => d.tag === 'soflan')).toBe(false)
  })
})
