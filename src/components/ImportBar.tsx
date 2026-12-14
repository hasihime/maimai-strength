import { useState } from 'react'
import { parseSnapshot, saveSnapshot, type RawSnapshot } from '../data/store'

interface Props {
  hasMaster: boolean
  snapshotCount: number
  unmatched: number
  onImported: (all: RawSnapshot[]) => void
}

export function ImportBar({ hasMaster, snapshotCount, unmatched, onImported }: Props) {
  const [msg, setMsg] = useState('')
  const importText = (text: string) => {
    try {
      const snap = parseSnapshot(text)
      onImported(saveSnapshot(snap))
      setMsg(`기록 ${snap.records.length}개를 가져왔어요.`)
    } catch (e) {
      setMsg(`가져오기 실패: ${(e as Error).message}`)
    }
  }
  const status = !hasMaster
    ? '곡 데이터(songs.json)가 없어 더미 데이터를 보여주고 있어요. npm run build:songs 로 만들 수 있어요.'
    : snapshotCount === 0
      ? '아직 내 기록이 없어 더미 데이터를 보여주고 있어요.'
      : `저장된 기록 ${snapshotCount}개${unmatched ? ` · 곡 마스터와 못 맞춘 기록 ${unmatched}개` : ''}`
  return (
    <section className="import">
      <span className="muted">{status}</span>
      <span className="import-actions">
        {msg && <span>{msg}</span>}
        <label className="btn">
          JSON 파일 가져오기
          <input type="file" accept="application/json" hidden onChange={async (e) => e.target.files?.[0] && importText(await e.target.files[0].text())} />
        </label>
        <button className="btn" onClick={async () => importText(await navigator.clipboard.readText())}>클립보드에서 붙여넣기</button>
      </span>
    </section>
  )
}
