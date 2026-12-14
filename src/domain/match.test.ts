import { describe, expect, it } from 'vitest'
import { matchRecords, type RawRecord } from './match'

const charts = [
  { songId: 'Link', title: 'Link', type: 'STD' as const, diff: 'MASTER' as const, constant: 12.5, level: '12' },
  { songId: 'Link (2)', title: 'Link', type: 'STD' as const, diff: 'MASTER' as const, constant: 13.7, level: '13+' },
  { songId: 'ＡＢＣ', title: 'ＡＢＣ', type: 'DX' as const, diff: 'EXPERT' as const, constant: 11, level: '11' },
]
const r = (title: string, level: string, extra: Partial<RawRecord> = {}): RawRecord => ({ title, level, type: 'STD', diff: 'MASTER', achievement: 99, ...extra })

describe('matchRecords', () => {
  it('disambiguates same-title songs by level', () => {
    const { matched } = matchRecords([r('Link', '13+')], charts)
    expect(matched[0].songId).toBe('Link (2)')
  })
  it('normalizes full-width characters', () => {
    const { matched } = matchRecords([r('ABC', '11', { type: 'DX', diff: 'EXPERT' })], charts)
    expect(matched[0].songId).toBe('ＡＢＣ')
  })
  it('matches blank-looking titles (spaces, LRM)', () => {
    const blank = [{ songId: 'blank', title: '\u200e', type: 'DX' as const, diff: 'MASTER' as const, constant: 12.7, level: '12+' }]
    const { matched } = matchRecords([r('', '12+', { type: 'DX' })], blank)
    expect(matched[0]?.songId).toBe('blank')
  })
  it('reports unmatched records', () => {
    const { unmatched } = matchRecords([r('Nope', '14')], charts)
    expect(unmatched).toHaveLength(1)
  })
})
