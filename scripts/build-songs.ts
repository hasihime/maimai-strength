/**
 * arcade-songs (zetaraku) 데이터로 public/data/songs.json 을 만든다.
 * 실행: npm run build:songs   (Node 22.18+ 필요: TypeScript 직접 실행)
 * 출처: https://arcade-songs.zetaraku.dev/maimai/ (lxns 노트 수는 추후)
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { toIntlCharts, type ZSong } from '../src/domain/songMaster.ts'

const SOURCE = 'https://dp4p6x0xfi5o9.cloudfront.net/maimai/data.json'

const res = await fetch(SOURCE, { headers: { 'user-agent': 'maimai-strength-build' } })
if (!res.ok) throw new Error(`fetch failed: ${res.status}`)
const data = (await res.json()) as { songs: ZSong[] }
const charts = toIntlCharts(data.songs)

await mkdir('public/data', { recursive: true })
await writeFile(
  'public/data/songs.json',
  JSON.stringify({ source: 'arcade-songs (zetaraku)', sourceUrl: 'https://arcade-songs.zetaraku.dev/maimai/', builtAt: new Date().toISOString(), charts }),
)
const est = charts.filter((c) => c.estimated).length
console.log(`songs.json: ${charts.length} INTL charts (${est} estimated constants)`)
