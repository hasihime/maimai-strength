export type ChartType = 'STD' | 'DX'
export type Difficulty = 'BASIC' | 'ADVANCED' | 'EXPERT' | 'MASTER' | 'Re:MASTER'

/** 채보 식별자: 곡 + STD/DX + 난이도 */
export interface ChartKey {
  songId: string
  type: ChartType
  diff: Difficulty
}

export function chartId(k: ChartKey): string {
  return `${k.songId}|${k.type}|${k.diff}`
}

/** 곡 마스터의 채보 1개 (INTL 상수 기준) */
export interface Chart extends ChartKey {
  title: string
  constant: number
}

/** 북마클릿이 가져온 플레이 기록 1개 */
export interface PlayRecord extends ChartKey {
  achievement: number // 0 ~ 101.0000
  dxScore?: number
  fc?: 'fc' | 'fcp' | 'ap' | 'app'
  fs?: 'fs' | 'fsp' | 'fsd' | 'fsdp' | 'fdx' | 'fdxp'
  sync?: 'sync'
}

/** 채보에 붙인 상세 태그와 강도(1~3) */
export interface ChartTag {
  tag: string
  strength: 1 | 2 | 3
}

export interface PlayerSnapshot {
  player: string
  rating: number
  fetchedAt: string // ISO date
  source: string
  records: PlayRecord[]
}
