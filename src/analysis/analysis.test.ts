import { describe, expect, it } from 'vitest'
import { analyze } from './patterns'
import { parseSimai } from './simai'

// 테스트용으로 직접 만든 짧은 가상 채보들
const wrap = (body: string) => `(150){4},,,,${body}E`

describe('parseSimai', () => {
  it('times notes by bpm and division', () => {
    const c = parseSimai('(120){4}1,2,{8}3,4,E')
    expect(c.notes.map((n) => [n.pos, +n.t.toFixed(3)])).toEqual([[1, 0], [2, 0.5], [3, 1], [4, 1.25]])
  })
  it('splits each notes and digit pairs', () => {
    const c = parseSimai('(120){4}1/8,27,E')
    expect(c.notes.map((n) => n.pos)).toEqual([1, 8, 2, 7])
  })
  it('parses holds, slides with head, touches', () => {
    const c = parseSimai('(120){4}1h[4:1],3-7[8:1]*^5[8:1],B3,Ch[2:1],E')
    const kinds = c.notes.map((n) => n.kind)
    expect(kinds).toEqual(['hold', 'slide', 'slide', 'tap', 'touch', 'touchHold'])
    const slide = c.notes.find((n) => n.kind === 'slide')!
    expect(slide.end).toBe(7)
    expect(slide.dur).toBeCloseTo(0.25)
    expect(slide.wait).toBeCloseTo(0.5)
  })
  it('handles chained slides and break modifiers', () => {
    const c = parseSimai('(120){4}1b-4[8:1]-7[8:1],5bx,E')
    const s = c.notes.find((n) => n.kind === 'slide')!
    expect(s.shape).toBe('--')
    expect(s.end).toBe(7)
    expect(c.notes.find((n) => n.pos === 5)?.isBreak).toBe(true)
  })
  it('ignores comments and stops at E', () => {
    expect(parseSimai('(120){4}1,||memo\n2,E').notes).toHaveLength(2)
  })
})

describe('analyze', () => {
  it('finds jacks', () => {
    const m = analyze(parseSimai(wrap('{16}1,1,1,1,1,1,1,1,{4},')))
    expect(m.jack.longest).toBe(8)
    expect(m.trill.coverage).toBe(0)
  })
  it('finds trills', () => {
    const m = analyze(parseSimai(wrap('{16}1,5,1,5,1,5,1,5,{4},')))
    expect(m.trill.longest).toBe(8)
    expect(m.zigzag.coverage).toBe(0)
  })
  it('finds axis trills', () => {
    const m = analyze(parseSimai(wrap('{16}1,5,1,6,1,7,1,6,{4},')))
    expect(m.axisTrill.longest).toBe(8)
  })
  it('finds spins and sweeps', () => {
    expect(analyze(parseSimai(wrap('{16}1,2,3,4,5,6,7,8,1,2,{4},'))).spin.longest).toBe(10)
    expect(analyze(parseSimai(wrap('{16}1,2,3,4,{4},'))).sweep.longest).toBe(4)
  })
  it('finds zigzags', () => {
    expect(analyze(parseSimai(wrap('{16}1,2,3,4,3,2,1,{4},'))).zigzag.longest).toBe(7)
  })
  it('classifies irregular fast runs as stream', () => {
    const m = analyze(parseSimai(wrap('{16}1,6,3,8,2,5,7,4,{4},')))
    expect(m.stream.longest).toBe(8)
  })
  it('measures slide overlap', () => {
    const m = analyze(parseSimai('(120){4}1-5[2:1]/8-4[2:1],,,,E'))
    expect(m.slideOverlap).toBeCloseTo(1)
  })
})

describe('analyze extras', () => {
  it('counts double taps as micro jacks', () => {
    const m = analyze(parseSimai(wrap('{16}1,1,3,3,5,7,7,2,{4},')))
    expect(m.microJack.coverage).toBeGreaterThan(0)
    expect(m.jack.coverage).toBe(0)
  })
  it('measures off-grid notes (triplets)', () => {
    expect(analyze(parseSimai(wrap('{12}1,2,3,4,5,6,{4},'))).offGridRatio).toBeGreaterThan(0.5)
    expect(analyze(parseSimai(wrap('{16}1,2,3,4,{4},'))).offGridRatio).toBe(0)
  })
  it('measures taps played while the other hand holds', () => {
    const m = analyze(parseSimai('(120){4}1h[1:1],{8}5,6,7,8,{4},,,3,E'))
    expect(m.busyTapRatio).toBeCloseTo(0.8) // 홀드 중 4개, 홀드 끝난 뒤 1개
  })
  it('accepts fractional divisions like {0.5}', () => {
    const c = parseSimai('(120){0.5}1,2,E')
    expect(c.notes[1].t).toBeCloseTo(4)
  })
})

describe('analyzeExtra', () => {
  it('finds scattered streams but not one-way sweeps', () => {
    expect(analyze(parseSimai(wrap('{16}1,6,3,8,2,5,7,4,{4},'))).scatterCov).toBeGreaterThan(0.8)
    expect(analyze(parseSimai(wrap('{16}1,2,3,4,5,6,7,8,{4},'))).scatterCov).toBe(0)
  })
  it('counts inputs during holds and overlapping slide paths', () => {
    const m = analyze(parseSimai('(120){4}1h[1:1],{8}5,6,7,8,{4},,,3,E'))
    expect(m.holdBusyRatio).toBeCloseTo(4 / 6)
    const s = analyze(parseSimai('(120){4}1-5[2:1],{8}8-4[2:1],3,3,3,{4},,,E'))
    expect(s.multiPathRatio).toBeGreaterThan(0.3)
  })
  it('flags odd slide timing', () => {
    // 180BPM(대기 0.33초): [8:1] = 0.17초(보통), [32:1] = 0.04초(빠름), [1:1] = 1.33초(느림)
    const m = analyze(parseSimai('(180){1}1-5[8:1],2-6[32:1],3-7[1:1],,E'))
    expect(m.slideFastRatio).toBeCloseTo(1 / 3)
    expect(m.slideSlowRatio).toBeCloseTo(1 / 3)
    expect(m.slideOddPer100).toBeCloseTo((2 / 3) * 100)
  })
  it('measures interval shifts', () => {
    expect(analyze(parseSimai(wrap('{16}1,2,3,4,5,6,7,8,{4},'))).intervalShiftRatio).toBe(0)
    expect(analyze(parseSimai(wrap('{16}1,,2,3,,4,5,,6,7,{4},'))).intervalShiftRatio).toBeGreaterThan(0.5)
  })
})
