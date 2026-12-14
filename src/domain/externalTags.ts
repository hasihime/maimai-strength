import { TAGS } from './axes'
import { makeResolver } from './match'
import type { Chart, ChartTag, ChartType, Difficulty } from './types'
import { chartId } from './types'

/** 외부(mai-notes 등)에서 내보낸 채보별 태그. 곡명 기준이라 곡 마스터와 매칭이 필요하다. */
export interface ExternalTagFile {
  source: string
  fetchedAt: string
  charts: { title: string; type: ChartType; diff: Difficulty; level?: string; tags: string[] }[]
}

/** 외부 태그명 → 우리 태그. 기본값은 TAGS의 일본어 이름과 같은 것. 필요하면 여기 추가. */
export const EXTERNAL_TAG_MAP: Record<string, { tag: string; strength: 1 | 2 | 3 }> = Object.fromEntries(
  TAGS.map((t) => [t.ja, { tag: t.id, strength: 2 as const }]),
)

/** 외부 태그를 우리 태그 초안으로 바꾼다. 매핑 안 된 태그명은 빈도순으로 돌려준다. */
export function importExternalTags(file: ExternalTagFile, charts: (Chart & { level?: string })[], map = EXTERNAL_TAG_MAP) {
  const resolve = makeResolver(charts)
  const unknown = new Map<string, number>()
  const draft: Record<string, ChartTag[]> = {}
  let matched = 0
  let unmatched = 0
  for (const c of file.charts) {
    const hit = resolve(c)
    if (!hit) {
      unmatched++
      continue
    }
    matched++
    const tags: ChartTag[] = []
    for (const name of c.tags) {
      const m = map[name]
      if (!m) unknown.set(name, (unknown.get(name) ?? 0) + 1)
      else if (!tags.some((t) => t.tag === m.tag)) tags.push({ ...m })
    }
    if (tags.length) draft[chartId(hit)] = tags
  }
  return { draft, matched, unmatched, unknownTags: [...unknown].sort((a, b) => b[1] - a[1]) }
}
