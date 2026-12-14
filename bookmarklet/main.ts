import { DIFFS, parsePlayer, parseRecordPage, type RawRecord } from './scrape'

const BASE = '/maimai-mobile/'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function getDoc(path: string) {
  const res = await fetch(BASE + path, { credentials: 'include' })
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`)
  return new DOMParser().parseFromString(await res.text(), 'text/html')
}

function overlay() {
  const el = document.createElement('div')
  el.style.cssText = 'position:fixed;inset:auto 12px 12px 12px;z-index:99999;background:#151821;color:#eef0f4;padding:14px 16px;border-radius:12px;font:14px/1.5 system-ui;box-shadow:0 8px 30px #0008'
  document.body.append(el)
  return (html: string) => (el.innerHTML = html)
}

;(async () => {
  if (!location.hostname.includes('maimaidx')) {
    alert('maimai DX NET에 로그인한 뒤 실행해 주세요.')
    return
  }
  const show = overlay()
  try {
    show('플레이어 정보 읽는 중…')
    const p = parsePlayer(await getDoc('playerData/'))
    const records: RawRecord[] = []
    for (let i = 0; i < DIFFS.length; i++) {
      show(`${DIFFS[i]} 기록 읽는 중… (${i + 1}/${DIFFS.length})`)
      records.push(...parseRecordPage(await getDoc(`record/musicGenre/search/?genre=99&diff=${i}`), DIFFS[i]))
      await sleep(800)
    }
    const snapshot = { ...p, fetchedAt: new Date().toISOString(), source: 'maimaidx-eng bookmarklet v2', records }
    const json = JSON.stringify(snapshot)
    const blob = new Blob([json], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `maimai-records-${new Date().toISOString().slice(0, 10)}.json`
    a.textContent = 'JSON 다운로드'
    a.style.cssText = 'color:#6ee7c8;font-weight:700;margin-right:12px'
    show(`기록 <b>${records.length}</b>개를 읽었어요. `)
    const box = document.body.lastElementChild as HTMLElement
    box.append(a)
    const copy = document.createElement('button')
    copy.textContent = '클립보드에 복사'
    copy.onclick = async () => {
      await navigator.clipboard.writeText(json)
      copy.textContent = '복사됨 ✓'
    }
    box.append(copy)
    a.click()
  } catch (e) {
    show(`실패했어요: ${(e as Error).message}`)
  }
})()
