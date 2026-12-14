import { useMemo, useState } from 'react'
import { TAG_BY_ID, TAG_GROUPS, TAGS } from '../domain/axes'
import type { Scored } from '../domain/scoring'
import { chartId, type ChartTag } from '../domain/types'

interface Props {
  scored: Scored[] // 레벨 필터가 적용된 내 기록
  tags: Record<string, ChartTag[]>
  onChange: (id: string, tags: ChartTag[]) => void
  onExport: () => void
  onImportDraft?: (text: string) => void
  draftMsg?: string
}

type Filter = 'all' | 'untagged' | 'tagged'

export function TagEditor({ scored, tags, onChange, onExport, onImportDraft, draftMsg }: Props) {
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
          return !q || s.chart.title.toLowerCase().includes(q.toLowerCase())
        }),
    [scored, tags, filter, q, open],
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
          </select>
          {onImportDraft && (
            <label className="btn">
              외부 태그 초안 가져오기
              <input type="file" accept="application/json" hidden onChange={async (e) => e.target.files?.[0] && onImportDraft(await e.target.files[0].text())} />
            </label>
          )}
          <button className="btn" onClick={onExport}>tags.json 내보내기</button>
        </span>
      </header>
      {draftMsg && <p className="small">{draftMsg}</p>}
      <p className="muted small">태그를 누를 때마다 강도가 1 → 2 → 3 → 제거 순으로 바뀌어요. 편집 내용은 이 브라우저에 저장되고, 내보낸 파일을 리포의 src/data/tags.json에 넣으면 고정돼요.</p>
      <ul className="editor-list">
        {rows.map((s) => {
          const id = chartId(s.chart)
          const cur = tags[id] ?? []
          const isOpen = open === id
          return (
            <li key={id} className={isOpen ? 'open' : ''}>
              <button className="editor-row" onClick={() => setOpen(isOpen ? null : id)}>
                <span className="c">{s.chart.constant.toFixed(1)}</span>
                <span className="t">{s.chart.title} <em>{s.chart.type} {s.chart.diff}</em></span>
                <span className="n">{s.record.achievement.toFixed(4)}%</span>
                <span className="chips">
                  {cur.map((t) => <span key={t.tag} className={`tag s${t.strength}`}>{TAG_BY_ID[t.tag]?.ko ?? t.tag}{'·'.repeat(t.strength)}</span>)}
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
                          <button key={t.id} title={t.ja} className={`tag ${sel ? `s${sel.strength}` : 'off'}`} onClick={() => cycle(id, t.id)}>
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
