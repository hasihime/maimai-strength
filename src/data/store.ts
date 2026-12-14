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
