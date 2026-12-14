/**
 * 더미 데이터. 실제 곡·기록이 아니며, 화면과 공식을 확인하기 위한 가상의 값이다.
 * 숨은 실력 벡터(SKILL)로 기록을 만들어, 육각형이 그 벡터를 되찾는지 볼 수 있다.
 */
import { TAGS, type Axis } from '../domain/axes'
import type { Chart, ChartTag, PlayerSnapshot, PlayRecord } from '../domain/types'
import { chartId } from '../domain/types'

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

const SKILL: Partial<Record<Axis, number>> = { trill: 0.6, jack: 0.2, slide: -0.3, reading: -0.4, stamina: 0.3, burst: -0.2 }

const PREV_SKILL: Partial<Record<Axis, number>> = { ...SKILL, trill: 0.3, slide: -0.5, coordination: -0.2 }

export function makeDummy() {
  const r = rng(42)
  const charts: Chart[] = []
  const tags: Record<string, ChartTag[]> = {}
  for (let i = 0; i < 420; i++) {
    const constant = Math.round((12 + r() * 2.95) * 10) / 10
    const c: Chart = {
      songId: `dummy-${String(i + 1).padStart(3, '0')}`,
      title: `Dummy Song ${String(i + 1).padStart(3, '0')}`,
      type: r() < 0.6 ? 'DX' : 'STD',
      diff: r() < 0.85 ? 'MASTER' : r() < 0.5 ? 'EXPERT' : 'Re:MASTER',
      constant,
    }
    charts.push(c)
    if (r() < 0.97) {
      const n = 1 + Math.floor(r() * 3)
      const picked = new Set<string>()
      while (picked.size < n) picked.add(TAGS[Math.floor(r() * TAGS.length)].id)
      tags[chartId(c)] = [...picked].map((tag) => ({ tag, strength: (1 + Math.floor(r() * 3)) as 1 | 2 | 3 }))
    }
  }

  const play = (skill: Partial<Record<Axis, number>>, skillShift: number, seed: number): PlayRecord[] => {
    const rr = rng(seed)
    return charts
      .filter(() => rr() < 0.85)
      .map((c) => {
        let bonus = 0
        for (const t of tags[chartId(c)] ?? []) {
          const def = TAGS.find((d) => d.id === t.tag)!
          for (const [ax, v] of Object.entries(def.axes) as [Axis, number][]) bonus += (skill[ax] ?? 0) * v * (t.strength / 3)
        }
        // 상수 13.0에서 약 101.0, 상수 +1당 약 −1.3%
        const base = 101.0 - (c.constant - 13) * 1.3 + skillShift
        const noise = (rr() + rr() + rr() - 1.5) * 0.9
        const ach = Math.min(101, Math.max(80, base + bonus * 0.8 + noise))
        return { songId: c.songId, type: c.type, diff: c.diff, achievement: Math.round(ach * 1e4) / 1e4 }
      })
  }

  const current: PlayerSnapshot = { player: 'HASI', rating: 15612, fetchedAt: '2026-12-08', source: 'dummy', records: play(SKILL, 0, 7) }
  const previous: PlayerSnapshot = { player: 'HASI', rating: 15480, fetchedAt: '2026-11-08', source: 'dummy', records: play(PREV_SKILL, -0.25, 7) }
  return { charts, tags, current, previous }
}
