import { describe, expect, it } from 'vitest'
import { importExternalTags } from './externalTags'

const charts = [{ songId: 'A', title: 'A', type: 'DX' as const, diff: 'MASTER' as const, constant: 14 }]

describe('importExternalTags', () => {
  const res = importExternalTags(
    {
      source: 'test',
      fetchedAt: '',
      charts: [
        { title: 'A', type: 'DX', diff: 'MASTER', tags: ['トリル', '縦連', '謎タグ'] },
        { title: 'B', type: 'DX', diff: 'MASTER', tags: ['トリル'] },
      ],
    },
    charts,
  )
  it('maps known Japanese tag names', () => {
    expect(res.draft['A|DX|MASTER'].map((t) => t.tag)).toEqual(['trill', 'jack'])
  })
  it('reports unmatched charts and unknown tags', () => {
    expect(res.matched).toBe(1)
    expect(res.unmatched).toBe(1)
    expect(res.unknownTags).toEqual([['謎タグ', 1]])
  })
})
