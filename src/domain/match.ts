import type { Chart, PlayRecord } from './types'

/** 북마클릿 원본 기록 (곡 ID 없이 곡명만 있음) */
export interface RawRecord extends Omit<PlayRecord, 'songId'> {
  title: string
  level: string
}

const norm = (s: string) => {
  const n = s.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase()
  return n === '' ? s : n // 공백뿐인 곡명은 원문으로 비교
}

/**
 * 곡명 + STD/DX + 난이도로 곡 마스터와 맞춘다.
 * 동명 곡(예: Link)이 여러 개면 레벨 표기가 같은 쪽을 고른다.
 */
export function matchRecords(raw: RawRecord[], charts: Chart[] & { level?: string }[]) {
  const index = new Map<string, (Chart & { level?: string })[]>()
  for (const c of charts) {
    const k = `${norm(c.title)}|${c.type}|${c.diff}`
    index.set(k, [...(index.get(k) ?? []), c])
  }
  const matched: PlayRecord[] = []
  const unmatched: RawRecord[] = []
  for (const r of raw) {
    const cands = index.get(`${norm(r.title)}|${r.type}|${r.diff}`) ?? []
    const hit = cands.length === 1 ? cands[0] : cands.find((c) => c.level === r.level)
    if (!hit) {
      unmatched.push(r)
      continue
    }
    const { title: _t, level: _l, ...rest } = r
    matched.push({ ...rest, songId: hit.songId })
  }
  return { matched, unmatched }
}
