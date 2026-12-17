import { describe, expect, it } from 'vitest'
import { achievementToUnit, axisScores, axisScoresResidual, chartRating, axisWeights, joinData, levelLabel, makeBaseline, rankCounts, scoreCharts } from './scoring'
import type { Chart, ChartTag, PlayRecord } from './types'
import { chartId } from './types'

describe('achievementToUnit', () => {
  it('maps rank borders to integer units', () => {
    expect(achievementToUnit(97)).toBe(0)
    expect(achievementToUnit(99)).toBe(2)
    expect(achievementToUnit(100)).toBe(4)
    expect(achievementToUnit(100.5)).toBe(5)
    expect(achievementToUnit(101)).toBe(5)
  })
  it('interpolates inside a segment', () => {
    expect(achievementToUnit(99.75)).toBeCloseTo(3.5)
  })
  it('is linear below S and floored at -10', () => {
    expect(achievementToUnit(95)).toBe(-2)
    expect(achievementToUnit(50)).toBe(-10)
  })
})

describe('levelLabel', () => {
  it('treats .6 and above as plus', () => {
    expect(levelLabel(14.5)).toBe('14')
    expect(levelLabel(14.6)).toBe('14+')
    expect(levelLabel(13.9)).toBe('13+')
  })
})

describe('makeBaseline', () => {
  it('returns local average', () => {
    const f = makeBaseline([{ c: 14, u: 4 }, { c: 14, u: 2 }])
    expect(f(14)).toBeCloseTo(3)
  })
})

describe('axisWeights', () => {
  it('scales by strength and caps at 1', () => {
    const w = axisWeights([{ tag: 'trill', strength: 3 }, { tag: 'fastTrill', strength: 3 }])
    expect(w.trill).toBe(1)
    expect(axisWeights([{ tag: 'trill', strength: 1 }]).trill).toBeCloseTo(1 / 3)
  })
})

describe('axisScores', () => {
  // 같은 상수에서 트릴 채보는 잘 치고 슬라이드 채보는 못 친 플레이어
  const charts: Chart[] = []
  const records: PlayRecord[] = []
  const tags: Record<string, ChartTag[]> = {}
  for (let i = 0; i < 20; i++) {
    const isTrill = i % 2 === 0
    const c: Chart = { songId: `s${i}`, type: 'DX', diff: 'MASTER', title: `s${i}`, constant: 14 + (i % 5) * 0.1 }
    charts.push(c)
    records.push({ ...c, achievement: isTrill ? 100.2 : 98.5 })
    tags[chartId(c)] = [{ tag: isTrill ? 'trill' : 'slideChain', strength: 3 }]
  }
  const scored = scoreCharts(joinData(charts, records, tags))
  const res = Object.fromEntries(axisScores(scored, ['trill', 'slide', 'jack']).map((a) => [a.axis, a]))

  it('scores each axis as the mean chart rating of its top charts', () => {
    // 트릴: 100.2% → 계수 21.6, 상위 10곡은 상수 14.0~14.4 각 2곡
    expect(res.trill.support).toBe(10)
    expect(res.trill.score).toBeGreaterThan(300)
    expect(res.slide.score).toBeLessThan(res.trill.score - 15)
  })
  it('gives 0 and flags low data when no chart has the axis', () => {
    expect(res.jack.score).toBe(0)
    expect(res.jack.lowData).toBe(true)
  })
})

describe('axisScoresResidual', () => {
  const charts: Chart[] = []
  const records: PlayRecord[] = []
  const tags: Record<string, ChartTag[]> = {}
  for (let i = 0; i < 20; i++) {
    const isTrill = i % 2 === 0
    const c: Chart = { songId: `r${i}`, type: 'DX', diff: 'MASTER', title: `r${i}`, constant: 14 + (i % 5) * 0.1 }
    charts.push(c)
    records.push({ ...c, achievement: isTrill ? 100.2 : 98.5 })
    tags[chartId(c)] = [{ tag: isTrill ? 'trill' : 'slideChain', strength: 3 }]
  }
  const scored = scoreCharts(joinData(charts, records, tags))
  const res = Object.fromEntries(axisScoresResidual(scored, ['trill', 'slide', 'jack']).map((a) => [a.axis, a]))

  it('puts strong axes above 50 and weak axes below, symmetric around own average', () => {
    expect(res.trill.score).toBeGreaterThan(55)
    expect(res.slide.score).toBeLessThan(45)
    expect(res.trill.score + res.slide.score).toBeCloseTo(100, 0)
  })
  it('keeps 50 and flags low data for an axis with no charts', () => {
    expect(res.jack.score).toBe(50)
    expect(res.jack.lowData).toBe(true)
  })
})

describe('chartRating', () => {
  it('matches known maimai DX values', () => {
    expect(chartRating(15, 100.5)).toBe(337)
    expect(chartRating(14, 100.5)).toBe(315)
    expect(chartRating(14, 101)).toBe(315)
    expect(chartRating(14, 100)).toBe(302)
    expect(chartRating(13.5, 99.5)).toBe(283)
    expect(chartRating(14, 97)).toBe(271)
  })
})
describe('rankCounts', () => {
  it('counts cumulatively', () => {
    const r = [99.2, 100.6, 96].map((a) => ({ songId: 'x', type: 'DX' as const, diff: 'MASTER' as const, achievement: a }))
    expect(rankCounts(r)).toEqual({ S: 2, SS: 2, SSS: 1, 'SSS+': 1 })
  })
})
