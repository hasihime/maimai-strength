import type { Chart, ChartType, Difficulty, PlayRecord } from './types'

/** 북마클릿 원본 기록 (곡 ID 없이 곡명만 있음) */
export interface RawRecord extends Omit<PlayRecord, 'songId'> {
  title: string
  level: string
}

/**
 * 곡명 정규화. 전각/반각, 공백, 보이지 않는 문자(LRM 등)를 정리한다.
 * 곡명이 비어 보이는 곡(제목이 공백·LRM뿐인 곡)은 '__blank__' 로 모은다.
 */
const norm = (s: string) => {
  const n = s.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase()
  return n === '' ? '__blank__' : n
}

type LeveledChart = Chart & { level?: string }

/**
 * 곡명 + STD/DX + 난이도 → 곡 마스터 채보.
 * 동명 곡(예: Link)이 여러 개면 레벨 표기가 같은 쪽을 고른다.
 */
export function makeResolver(charts: LeveledChart[]) {
  const index = new Map<string, LeveledChart[]>()
  for (const c of charts) {
    const k = `${norm(c.title)}|${c.type}|${c.diff}`
    index.set(k, [...(index.get(k) ?? []), c])
  }
  return (q: { title: string; type: ChartType; diff: Difficulty; level?: string }): LeveledChart | undefined => {
    const cands = index.get(`${norm(q.title)}|${q.type}|${q.diff}`) ?? []
    return cands.length === 1 ? cands[0] : cands.find((c) => c.level === q.level)
  }
}

export function matchRecords(raw: RawRecord[], charts: LeveledChart[]) {
  const resolve = makeResolver(charts)
  const matched: PlayRecord[] = []
  const unmatched: RawRecord[] = []
  for (const r of raw) {
    const hit = resolve(r)
    if (!hit) {
      unmatched.push(r)
      continue
    }
    const { title: _t, level: _l, ...rest } = r
    matched.push({ ...rest, songId: hit.songId })
  }
  return { matched, unmatched }
}
