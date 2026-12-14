import { describe, expect, it } from 'vitest'
import { toIntlCharts, type ZSong } from './songMaster'

const base = { level: '14', levelValue: 14, internalLevel: '14.2', internalLevelValue: 14.2, noteCounts: { total: 900 } }
const song: ZSong = {
  songId: 'S', title: 'S', artist: 'A', category: 'C', bpm: 180, version: 'v',
  sheets: [
    { ...base, type: 'dx', difficulty: 'master', regions: { jp: true, intl: true } },
    { ...base, type: 'dx', difficulty: 'expert', regions: { jp: true, intl: false } },
    { ...base, type: 'std', difficulty: 'remaster', regions: { intl: true }, regionOverrides: { intl: { internalLevelValue: 14.4 } } },
    { ...base, type: 'utage', difficulty: 'utage', regions: { intl: true } },
    { ...base, type: 'dx', difficulty: 'basic', internalLevel: null, internalLevelValue: 5, regions: { intl: true } },
  ],
}

describe('toIntlCharts', () => {
  const out = toIntlCharts([song])
  it('keeps only intl, non-utage sheets', () => {
    expect(out.map((c) => `${c.type} ${c.diff}`)).toEqual(['DX MASTER', 'STD Re:MASTER', 'DX BASIC'])
  })
  it('applies intl overrides', () => {
    expect(out[1].constant).toBe(14.4)
  })
  it('flags estimated constants', () => {
    expect(out[0].estimated).toBe(false)
    expect(out[2].estimated).toBe(true)
  })
})
