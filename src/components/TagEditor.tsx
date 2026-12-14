import { useMemo, useState } from 'react'
import { TAG_BY_ID, TAG_GROUPS, TAGS } from '../domain/axes'
import type { Scored } from '../domain/scoring'
import { chartId, type ChartTag } from '../domain/types'
import type { Detection } from '../analysis/detect'

interface Props {
  scored: Scored[] // 레벨 필터가 적용된 내 기록
  tags: Record<string, ChartTag[]>
  onChange: (id: string, tags: ChartTag[]) => void
  onExport: () => void
  onImportDraft?: (text: string) => void
  draftMsg?: string
  detections?: Record<string, Detection[]> // 채보 지표로 본 판정 (지표가 있는 채보만)
  metricsMsg?: string
  onImportMetrics?: (text: string) => void
}

type Filter = 'all' | 'untagged' | 'tagged' | 'mismatch'

const pctText = (d: Detection) => `채보 분석: 같은 지표 기준 상위 ${Math.max(1, Math.round((1 - d.pct) * 100))}%`
const isMismatch = (ds?: Detection[]) => !!ds?.some((d) => d.verdict !== 'ok')

export function TagEditor({ scored, tags, onChange, onExport, onImportDraft, draftMsg, detections, metricsMsg, onImportMetrics }: Props) {
  const [filter, setFilter] = useState<Filter>('untagged')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const rows = useMemo(
    () =>
      [...scored]
        .sort((a, b) => b.chart.constant - a.chart.constant || a.chart.title.localeCompare(b.chart.title))
        .filter((s) => {
          const id = chartId(s.chart)
          if (id === open) return true // 편집 중인 채보는 필터와 무관하게 유지
          const has = (tags[id] ?? []).length > 0
          if (filter === 'untagged' && has) return false
          if (filter === 'tagged' && !has) return false
          if (filter === 'mismatch' && !isMismatch(detections?.[id])) return false
          return !q || s.chart.title.toLowerCase().includes(q.toLowerCase())
        }),
    [scored, tags, filter, q, open, detections],
  )
  const done = scored.filter((s) => (tags[chartId(s.chart)] ?? []).length > 0).length

  // 클릭할 때마다 강도 1 → 2 → 3 → 제거
  const cycle = (id: string, tagId: string) => {
    const cur = tags[id] ?? []
    const t = cur.find((x) => x.tag === tagId)
    const next: ChartTag[] = !t
      ? [...cur, { tag: tagId, strength: 1 }]
      : t.strength === 3
        ? cur.filter((x) => x.tag !== tagId)
        : cur.map((x) => (x.tag === tagId ? { ...x, strength: (x.strength + 1) as 1 | 2 | 3 } : x))
    onChange(id, next)
  }

  return (
    <section className="panel editor">
      <header className="panel-head">
        <h2><span className="bar" />태그 편집 <span className="muted small">{done} / {scored.length} 채보 태깅됨</span></h2>
        <span className="import-actions">
          <input className="search" placeholder="곡명 검색" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
            <option value="untagged">태그 없는 채보</option>
            <option value="tagged">태그 있는 채보</option>
            <option value="all">전체</option>
            {detections && <option value="mismatch">채보 분석과 다른 채보</option>}
          </select>
          {onImportDraft && (
            <label className="btn">
              외부 태그 초안 가져오기
              <input type="file" accept="application/json" hidden onChange={async (e) => e.target.files?.[0] && onImportDraft(await e.target.files[0].text())} />
            </label>
          )}
          {onImportMetrics && (
            <label className="btn">
              채보 지표 불러오기
              <input type="file" accept="application/json" hidden onChange={async (e) => e.target.files?.[0] && onImportMetrics(await e.target.files[0].text())} />
            </label>
          )}
          <button className="btn" onClick={onExport}>tags.json 내보내기</button>
        </span>
      </header>
      {draftMsg && <p className="small">{draftMsg}</p>}
      {metricsMsg && (
        <p className="small">
          {metricsMsg} · <span className="det ok">✓</span> 채보에서 확인됨 <span className="det weak">?</span> 태그는 있는데 패턴이 약함 <span className="tag suggest">+태그</span> 패턴이 강한데 태그 없음
        </p>
      )}
      <p className="muted small">태그를 누를 때마다 강도가 1 → 2 → 3 → 제거 순으로 바뀌어요. 편집 내용은 이 브라우저에 저장되고, 내보낸 파일을 리포의 src/data/tags.json에 넣으면 고정돼요.</p>
      <ul className="editor-list">
        {rows.map((s) => {
          const id = chartId(s.chart)
          const cur = tags[id] ?? []
          const isOpen = open === id
          const ds = detections?.[id] ?? []
          const det = new Map(ds.map((d) => [d.tag, d]))
          return (
            <li key={id} className={isOpen ? 'open' : ''}>
              <button className="editor-row" onClick={() => setOpen(isOpen ? null : id)}>
                <span className="c">{s.chart.constant.toFixed(1)}</span>
                <span className="t">{s.chart.title} <em>{s.chart.type} {s.chart.diff}</em></span>
                <span className="n">{s.record.achievement.toFixed(4)}%</span>
                <span className="chips">
                  {cur.map((t) => {
                    const d = det.get(t.tag)
                    return (
                      <span key={t.tag} className={`tag s${t.strength}`} title={d ? pctText(d) : undefined}>
                        {TAG_BY_ID[t.tag]?.ko ?? t.tag}{'·'.repeat(t.strength)}
                        {d && <span className={`det ${d.verdict}`}>{d.verdict === 'ok' ? '✓' : '?'}</span>}
                      </span>
                    )
                  })}
                  {ds.filter((d) => d.verdict === 'suggest').map((d) => (
                    <span key={d.tag} className="tag suggest" title={pctText(d)}>+{TAG_BY_ID[d.tag]?.ko ?? d.tag}</span>
                  ))}
                </span>
              </button>
              {isOpen && (
                <div className="palette">
                  {TAG_GROUPS.map((g) => (
                    <div key={g} className="palette-group">
                      <span className="muted small">{g}</span>
                      {TAGS.filter((t) => t.group === g).map((t) => {
                        const sel = cur.find((x) => x.tag === t.id)
                        return (
                          <button key={t.id} title={det.get(t.id) ? `${t.ja} · ${pctText(det.get(t.id)!)}` : t.ja} className={`tag ${sel ? `s${sel.strength}` : det.get(t.id)?.verdict === 'suggest' ? 'off suggest' : 'off'}`} onClick={() => cycle(id, t.id)}>
                            {t.ko}{sel ? ` ${sel.strength}` : ''}
                          </button>
                        )
                      })}
                    </div>
                  ))}
                </div>
              )}
            </li>
          )
        })}
        {rows.length === 0 && <li className="muted small">조건에 맞는 채보가 없어요.</li>}
      </ul>
    </section>
  )
}
