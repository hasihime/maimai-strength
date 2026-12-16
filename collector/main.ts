/**
 * mai-notes.com 페이지에서 실행하는 채보 지표 수집기 (개인용).
 * 플레이어 페이지를 숨은 iframe으로 하나씩 열어 simai를 읽고, 원문은 버리고 지표만 저장한다.
 * 진행 상황은 localStorage에 남으므로 중간에 닫아도 다시 실행하면 이어서 한다.
 * 결과: chart-metrics.json → 앱의 public/data/ 에 두거나 태그 편집기에서 불러오기.
 */
import { analyze } from '../src/analysis/patterns'
import { parseSimai } from '../src/analysis/simai'
import { flattenMetrics, type ChartMetricsFile } from '../src/analysis/detect'

const KEY = 'maimai-strength:collect:v2' // 지표가 바뀌면 버전을 올려 처음부터 다시 수집한다
const DELAY = 1500 // 사이트 부담을 줄이려고 채보 사이에 쉰다

interface Manifest {
  songs: Record<string, { title: string; type: 'deluxe' | 'standard' }>
  charts: { id: string; song_id: string; difficulty: string; level: string; has_chart_data: boolean }[]
}
type Entry = ChartMetricsFile['charts'][number]

const lvNum = (l: string) => parseFloat(l) + (l.endsWith('+') ? 0.6 : 0)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function load(): Record<string, Entry | null> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

async function readSimai(id: string): Promise<string | null> {
  const f = document.createElement('iframe')
  f.style.cssText = 'width:10px;height:10px;opacity:0;position:fixed;left:-50px'
  f.src = `/player/${id}`
  document.body.append(f)
  try {
    for (let i = 0; i < 60; i++) {
      await sleep(250)
      const ta = f.contentDocument?.getElementById('simaiInput') as HTMLTextAreaElement | null
      if (ta && ta.value.length > 50) return ta.value
    }
    return null
  } finally {
    f.remove()
  }
}

function download(done: Record<string, Entry | null>) {
  const file: ChartMetricsFile = {
    source: 'mai-notes',
    collectedAt: new Date().toISOString(),
    charts: Object.values(done).filter((x): x is Entry => !!x),
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }))
  a.download = 'chart-metrics.json'
  a.click()
}

async function main() {
  if (!location.hostname.endsWith('mai-notes.com')) {
    alert('mai-notes.com 페이지에서 실행해 주세요.')
    return
  }
  // window.maimaiStrengthMinLevel 을 미리 정해 두면 묻지 않는다
  const preset = (window as unknown as { maimaiStrengthMinLevel?: number }).maimaiStrengthMinLevel
  const min = preset ?? Number(prompt('몇 레벨 이상 채보를 수집할까요? (예: 13 → 13·13+·14…)', '13'))
  if (!Number.isFinite(min)) return
  const m: Manifest = await fetch('/data/manifest.json').then((r) => r.json())
  const targets = m.charts.filter((c) => c.has_chart_data && lvNum(c.level) >= min)
  const done = load()

  const box = document.createElement('div')
  box.style.cssText =
    'position:fixed;right:12px;bottom:12px;z-index:99999;background:#111;color:#eee;padding:10px 12px;border-radius:8px;font:13px sans-serif;box-shadow:0 2px 12px #0008'
  const msg = document.createElement('div')
  const stopBtn = document.createElement('button')
  const dlBtn = document.createElement('button')
  stopBtn.textContent = '멈추기'
  dlBtn.textContent = 'chart-metrics.json 받기'
  for (const b of [stopBtn, dlBtn]) b.style.cssText = 'margin:6px 6px 0 0;padding:3px 8px'
  box.append(msg, stopBtn, dlBtn)
  document.body.append(box)
  let stop = false
  stopBtn.onclick = () => (stop = true)
  dlBtn.onclick = () => download(load())

  let fails = 0
  for (const c of targets) {
    if (stop) break
    const n = Object.keys(done).length
    msg.textContent = `수집 중 ${n} / ${targets.length} (실패 ${fails})`
    if (c.id in done) continue
    const src = await readSimai(c.id)
    const s = m.songs[c.song_id]
    if (src && s) {
      const metrics = flattenMetrics(analyze(parseSimai(src)))
      done[c.id] = { title: s.title, type: s.type === 'deluxe' ? 'DX' : 'STD', diff: c.difficulty as Entry['diff'], level: c.level, metrics }
    } else {
      fails++
      done[c.id] = null // 다음 실행 때 다시 시도하려면 localStorage 항목을 지우면 된다
    }
    localStorage.setItem(KEY, JSON.stringify(done))
    await sleep(DELAY)
  }
  msg.textContent = `${stop ? '멈춤' : '완료'}: ${Object.values(done).filter(Boolean).length}채보 (실패 ${fails})`
  if (!stop && preset === undefined) download(done)
}

main()
