/**
 * maimai DX NET(INTL) 기록 수집 로직. 브라우저 DOM만 쓰며 북마클릿으로 번들된다.
 * 로그인된 maimaidx-eng.com 에서 실행 → 같은 출처로 난이도별 기록 페이지를 받아 파싱.
 */
export interface RawRecord {
  title: string
  type: 'STD' | 'DX'
  diff: 'BASIC' | 'ADVANCED' | 'EXPERT' | 'MASTER' | 'Re:MASTER'
  level: string
  achievement: number
  dxScore?: number
  dxScoreMax?: number
  fc?: string
  fs?: string
  sync?: string
}

export const DIFFS = ['BASIC', 'ADVANCED', 'EXPERT', 'MASTER', 'Re:MASTER'] as const

const FC = new Set(['fc', 'fcp', 'ap', 'app'])
const FS = new Set(['fs', 'fsp', 'fsd', 'fsdp', 'fdx', 'fdxp'])
const SYNC = new Set(['sync'])

function chartType(el: Element): 'STD' | 'DX' | undefined {
  for (let cur: Element | null = el; cur; cur = cur.parentElement) {
    const img = cur.querySelector('img.music_kind_icon, img[src*="music_dx"], img[src*="music_standard"]')
    if (img) {
      const src = img.getAttribute('src') ?? ''
      if (/music_dx/.test(src)) return 'DX'
      if (/music_standard/.test(src)) return 'STD'
    }
    if (cur.matches?.('form, body')) break
  }
  return undefined
}

export function parseRecordPage(doc: Document, diff: RawRecord['diff']): RawRecord[] {
  const out: RawRecord[] = []
  for (const nameEl of Array.from(doc.querySelectorAll('.music_name_block'))) {
    const box = nameEl.closest('[class*="_score_back"]') ?? nameEl.parentElement
    if (!box) continue
    const blocks = Array.from(box.querySelectorAll('.music_score_block')).map((b) => b.textContent?.trim() ?? '')
    const achText = blocks.find((t) => t.includes('%'))
    if (!achText) continue // 미플레이
    const type = chartType(box)
    if (!type) continue
    const rec: RawRecord = {
      // 곡명이 공백뿐인 곡도 있으므로 trim 결과가 비면 원문 유지
      title: nameEl.textContent?.trim() || nameEl.textContent || '',
      type,
      diff,
      level: box.querySelector('.music_lv_block')?.textContent?.trim() ?? '',
      achievement: parseFloat(achText.replace(/[^\d.]/g, '')),
    }
    const dx = blocks.map((t) => t.match(/([\d,]+)\s*\/\s*([\d,]+)/)).find(Boolean)
    if (dx) {
      rec.dxScore = parseInt(dx[1].replace(/,/g, ''), 10)
      rec.dxScoreMax = parseInt(dx[2].replace(/,/g, ''), 10)
    }
    for (const img of Array.from(box.querySelectorAll('img[src*="music_icon_"]'))) {
      const m = (img.getAttribute('src') ?? '').match(/music_icon_(\w+?)\.png/)
      if (!m) continue
      if (FC.has(m[1])) rec.fc = m[1]
      if (FS.has(m[1])) rec.fs = m[1]
      if (SYNC.has(m[1])) rec.sync = m[1]
    }
    out.push(rec)
  }
  return out
}

export function parsePlayer(doc: Document) {
  return {
    player: doc.querySelector('.name_block')?.textContent?.trim() ?? '',
    rating: parseInt(doc.querySelector('.rating_block')?.textContent?.replace(/\D/g, '') ?? '0', 10),
  }
}
