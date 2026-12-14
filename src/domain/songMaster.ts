import type { Chart, ChartType, Difficulty } from './types'

/** arcade-songs (zetaraku) maimai data.json 의 필요한 부분만 */
export interface ZSheet {
  type: string // 'std' | 'dx' | 'utage'
  difficulty: string // 'basic' | 'advanced' | 'expert' | 'master' | 'remaster'
  level: string
  levelValue: number
  internalLevel: string | null
  internalLevelValue: number
  noteCounts?: { total?: number | null }
  regions?: Record<string, boolean>
  regionOverrides?: Record<string, Partial<Pick<ZSheet, 'level' | 'levelValue' | 'internalLevel' | 'internalLevelValue'>>>
  isSpecial?: boolean
}
export interface ZSong {
  songId: string
  title: string
  artist: string
  category: string
  bpm: number | null
  version: string
  sheets: ZSheet[]
}

export interface MasterChart extends Chart {
  artist: string
  category: string
  level: string
  /** 상수가 공개 전이라 레벨 표기로 추정한 값이면 true */
  estimated: boolean
  noteTotal: number | null
  bpm: number | null
}

const TYPE: Record<string, ChartType> = { std: 'STD', dx: 'DX' }
const DIFF: Record<string, Difficulty> = {
  basic: 'BASIC',
  advanced: 'ADVANCED',
  expert: 'EXPERT',
  master: 'MASTER',
  remaster: 'Re:MASTER',
}

/** INTL에 수록된 일반 채보만 남기고 INTL 상수 기준으로 변환 */
export function toIntlCharts(songs: ZSong[]): MasterChart[] {
  const out: MasterChart[] = []
  for (const song of songs) {
    for (const sh of song.sheets) {
      const type = TYPE[sh.type]
      const diff = DIFF[sh.difficulty]
      if (!type || !diff || sh.isSpecial) continue
      if (!sh.regions?.intl) continue
      const o = sh.regionOverrides?.intl ?? {}
      const internalLevel = o.internalLevel !== undefined ? o.internalLevel : sh.internalLevel
      const constant = o.internalLevelValue ?? sh.internalLevelValue
      out.push({
        songId: song.songId,
        title: song.title,
        artist: song.artist,
        category: song.category,
        type,
        diff,
        level: o.level ?? sh.level,
        constant,
        estimated: internalLevel == null,
        noteTotal: sh.noteCounts?.total ?? null,
        bpm: song.bpm,
      })
    }
  }
  return out
}
