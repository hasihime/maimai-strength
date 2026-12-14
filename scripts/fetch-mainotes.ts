/**
 * mai-notes(https://mai-notes.com) 공개 manifest에서 채보별 태그를 받아
 * public/data/mainotes-tags.json (ExternalTagFile 형식)으로 저장한다.
 * 개인 분석용. 공개 배포 전에는 mai-notes 운영자에게 이용 허락을 받을 것.
 * 실행: npm run fetch:mainotes
 */
import { mkdir, writeFile } from 'node:fs/promises'

const SRC = 'https://mai-notes.com/data/manifest.json'
const SKIP_GROUPS = new Set(['おすすめ']) // 추천 태그는 패턴이 아니므로 제외

interface M {
  generated_at: string
  songs: Record<string, { title: string; type: 'deluxe' | 'standard' }>
  charts: { id: string; song_id: string; difficulty: string; level: string; tags: number[]; has_chart_data: boolean }[]
  tags: { id: number; name: string; tag_group: string }[]
}

const res = await fetch(SRC, { headers: { 'user-agent': 'maimai-strength-personal' } })
if (!res.ok) throw new Error(`fetch failed: ${res.status}`)
const m = (await res.json()) as M
const tagName = new Map(m.tags.filter((t) => !SKIP_GROUPS.has(t.tag_group)).map((t) => [t.id, t.name]))

const charts = m.charts
  .map((c) => {
    const s = m.songs[c.song_id]
    const tags = c.tags.map((id) => tagName.get(id)).filter((x): x is string => !!x)
    return { title: s.title, type: s.type === 'deluxe' ? 'DX' : 'STD', diff: c.difficulty, level: c.level, tags, mainotesId: c.id }
  })
  .filter((c) => c.tags.length > 0)

await mkdir('public/data', { recursive: true })
await writeFile(
  'public/data/mainotes-tags.json',
  JSON.stringify({ source: 'mai-notes', sourceUrl: 'https://mai-notes.com/tag', fetchedAt: m.generated_at, charts }),
)
console.log(`mainotes-tags.json: ${charts.length} tagged charts / ${m.charts.length} total, ${m.charts.filter((c) => c.has_chart_data).length} with chart data`)
