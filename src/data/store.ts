import type { ChartMetricsFile } from '../analysis/detect'
import type { RawRecord } from '../domain/match'
import type { MasterChart } from '../domain/songMaster'

export interface RawSnapshot {
  player: string
  rating: number
  fetchedAt: string
  source: string
  records: RawRecord[]
}

const KEY = 'maimai-strength:snapshots'

export function loadSnapshots(): RawSnapshot[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

export function saveSnapshot(s: RawSnapshot): RawSnapshot[] {
  const all = loadSnapshots().filter((x) => x.fetchedAt !== s.fetchedAt)
  all.push(s)
  all.sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt))
  localStorage.setItem(KEY, JSON.stringify(all))
  return all
}

export function parseSnapshot(text: string): RawSnapshot {
  const s = JSON.parse(text)
  if (!Array.isArray(s?.records)) throw new Error('records 배열이 없는 JSON이에요')
  // 북마클릿 v1은 SYNC 아이콘을 fs 칸에 넣었다
  for (const r of s.records) {
    if (r.fs === 'sync') {
      r.sync = 'sync'
      delete r.fs
    }
  }
  return s
}

export async function loadSongMaster(): Promise<MasterChart[] | null> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/songs.json`)
    if (!res.ok) return null
    return (await res.json()).charts
  } catch {
    return null
  }
}

import type { ChartTag } from '../domain/types'
const TAG_KEY = 'maimai-strength:tags'

/** 리포의 tags.json 위에 덮어쓰는 로컬 편집분 */
export function loadTagEdits(): Record<string, ChartTag[]> {
  try {
    return JSON.parse(localStorage.getItem(TAG_KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function saveTagEdits(edits: Record<string, ChartTag[]>) {
  localStorage.setItem(TAG_KEY, JSON.stringify(edits))
}

export function downloadJson(name: string, data: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }))
  a.download = name
  a.click()
}

const DRAFT_KEY = 'maimai-strength:draftTags'
export function loadDraftTags(): Record<string, ChartTag[]> {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}')
  } catch {
    return {}
  }
}
export function saveDraftTags(d: Record<string, ChartTag[]>) {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
}

// 채보 지표 (mai-notes 수집기 결과). 원문 없이 숫자만이라 브라우저에 둬도 가볍다.
const METRICS_KEY = 'maimai-strength:chartMetrics'
export function loadChartMetrics(): ChartMetricsFile | null {
  try {
    return JSON.parse(localStorage.getItem(METRICS_KEY) ?? 'null')
  } catch {
    return null
  }
}
export function saveChartMetrics(f: ChartMetricsFile) {
  try {
    localStorage.setItem(METRICS_KEY, JSON.stringify(f))
  } catch {
    // 용량 초과 시 저장만 건너뛴다 (public/data 자동 로드로 대신)
  }
}
