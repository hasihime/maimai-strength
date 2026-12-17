import { useEffect, useMemo, useState } from 'react'
import { AxisPanel } from './components/AxisPanel'
import { ImportBar } from './components/ImportBar'
import { TagEditor } from './components/TagEditor'
import { makeDummy } from './data/dummy'
import { detectAll, type ChartMetricsFile } from './analysis/detect'
import { measureAll } from './analysis/measure'
import { downloadJson, loadChartMetrics, saveChartMetrics, loadDraftTags, loadSnapshots, loadSongMaster, loadTagEdits, saveDraftTags, saveTagEdits, type RawSnapshot } from './data/store'
import { importExternalTags, type ExternalTagFile } from './domain/externalTags'
import tagFile from './data/tags.json'
import { matchRecords } from './domain/match'
import type { MasterChart } from './domain/songMaster'
import type { Chart, ChartTag } from './domain/types'
import { ABILITY_AXES, PATTERN_AXES, type AbilityAxis, type PatternAxis } from './domain/axes'
import { AXIS_TOP_N, axisScores, axisScoresResidual, joinData, levelLabel, rankCounts, scoreCharts, type ScoreMode, type Scored } from './domain/scoring'
import type { PlayerSnapshot } from './domain/types'

const LEVEL_FILTERS: { id: string; label: string; match: (lv: string) => boolean }[] = [
  { id: 'all', label: '전체 레벨', match: () => true },
  { id: '13all', label: 'Lv.13 전체', match: (l) => l === '13' || l === '13+' },
  { id: '13', label: 'Lv.13', match: (l) => l === '13' },
  { id: '13+', label: 'Lv.13+', match: (l) => l === '13+' },
  { id: '14all', label: 'Lv.14 전체', match: (l) => l === '14' || l === '14+' },
  { id: '14', label: 'Lv.14', match: (l) => l === '14' },
  { id: '14+', label: 'Lv.14+', match: (l) => l === '14+' },
]

const TEAL = '#6ee7c8'
const VIOLET = '#a78bfa'

interface Dataset {
  charts: Chart[]
  tags: Record<string, ChartTag[]>
  current: PlayerSnapshot
  previous?: PlayerSnapshot
  unmatched: number
}

function toPlayer(raw: RawSnapshot, charts: MasterChart[]) {
  const { matched, unmatched } = matchRecords(raw.records, charts)
  return { snap: { ...raw, fetchedAt: raw.fetchedAt.slice(0, 10), records: matched } as PlayerSnapshot, unmatched: unmatched.length }
}

export default function App() {
  const dummy = useMemo(makeDummy, [])
  const [master, setMaster] = useState<MasterChart[] | null>(null)
  const [snaps, setSnaps] = useState<RawSnapshot[]>(loadSnapshots)
  const [compareIdx, setCompareIdx] = useState(1)
  const [tagEdits, setTagEdits] = useState(loadTagEdits)
  const [draftTags, setDraftTags] = useState(loadDraftTags)
  const [draftMsg, setDraftMsg] = useState('')
  const [view, setView] = useState<'analysis' | 'tags'>('analysis')
  const [metricsFile, setMetricsFile] = useState<ChartMetricsFile | null>(loadChartMetrics)
  const acceptMetrics = (f: ChartMetricsFile) => {
    setMetricsFile(f)
    saveChartMetrics(f)
  }
  // public/data/chart-metrics.json 이 있으면 자동으로 불러온다 (collector 북마클릿 결과)
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/chart-metrics.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((f: ChartMetricsFile | null) => f?.charts && acceptMetrics(f))
      .catch(() => {})
  }, [])
  useEffect(() => {
    loadSongMaster().then(setMaster)
  }, [])
  // public/data/mainotes-tags.json 이 있으면 태그 초안으로 자동 적용 (npm run fetch:mainotes)
  useEffect(() => {
    if (!master) return
    fetch(`${import.meta.env.BASE_URL}data/mainotes-tags.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((file: ExternalTagFile | null) => {
        if (!file) return
        const res = importExternalTags(file, master)
        setDraftTags(res.draft)
        saveDraftTags(res.draft)
        const unk = res.unknownTags.slice(0, 8).map(([n, c]) => `${n}(${c})`).join(', ')
        setDraftMsg(`mai-notes 초안 ${Object.keys(res.draft).length}채보 적용 · 곡 매칭 실패 ${res.unmatched}${unk ? ` · 매핑 없는 태그: ${unk}` : ''}`)
      })
      .catch(() => {})
  }, [master])

  const data: Dataset = useMemo(() => {
    const withEdits = (base: Record<string, ChartTag[]>) => {
      const merged = { ...base, ...draftTags, ...tagEdits }
      for (const k of Object.keys(merged)) if (merged[k].length === 0) delete merged[k]
      return merged
    }
    if (master && snaps.length > 0) {
      const cur = toPlayer(snaps[0], master)
      const prev = snaps[compareIdx] ? toPlayer(snaps[compareIdx], master).snap : undefined
      return { charts: master, tags: withEdits(tagFile as Record<string, ChartTag[]>), current: cur.snap, previous: prev, unmatched: cur.unmatched }
    }
    return { ...dummy, tags: withEdits(dummy.tags), unmatched: 0 }
  }, [master, snaps, compareIdx, dummy, tagEdits, draftTags])
  const detected = useMemo(
    () => (metricsFile && master ? detectAll(metricsFile, master, (id) => (data.tags[id] ?? []).map((t) => t.tag)) : null),
    [metricsFile, master, data.tags],
  )
  const measured = useMemo(() => (metricsFile && master ? measureAll(metricsFile, master) : {}), [metricsFile, master])
  const [levelId, setLevelId] = useState('14all')
  const [compareOn, setCompareOn] = useState(true)
  const [mode, setModeState] = useState<ScoreMode>(() => (localStorage.getItem('maimai-strength:scoreMode') === 'residual' ? 'residual' : 'best'))
  const setMode = (m: ScoreMode) => {
    setModeState(m)
    localStorage.setItem('maimai-strength:scoreMode', m)
  }
  const [selPattern, setSelPattern] = useState<PatternAxis>('jack')
  const [selAbility, setSelAbility] = useState<AbilityAxis>('rhythm')
  const filter = LEVEL_FILTERS.find((f) => f.id === levelId)!

  const analyze = (snap: PlayerSnapshot) => {
    const all = scoreCharts(joinData(data.charts, snap.records, data.tags), measured)
    const inLevel: Scored[] = all.filter((s) => filter.match(levelLabel(s.chart.constant)))
    return {
      inLevel,
      best: { pattern: axisScores(inLevel, PATTERN_AXES), ability: axisScores(inLevel, ABILITY_AXES) },
      residual: { pattern: axisScoresResidual(inLevel, PATTERN_AXES), ability: axisScoresResidual(inLevel, ABILITY_AXES) },
      ranks: rankCounts(inLevel.map((s) => s.record)),
      analyzed: inLevel.filter((s) => Object.keys(s.weights).length > 0).length,
    }
  }
  const cur = useMemo(() => analyze(data.current), [data, levelId, measured])
  const prev = useMemo(() => (data.previous ? analyze(data.previous) : undefined), [data, levelId, measured])
  const snap = data.current
  const other: ScoreMode = mode === 'best' ? 'residual' : 'best'

  return (
    <main className="page">
      <div className="crumb">MAIMAI DX / CiRCLE PLUS / INTL</div>
      <div className="title-row">
        <div>
          <h1>{snap.player.normalize('NFKC')}의 채보 강점</h1>
          <p className="sub">레이팅 <b>{snap.rating.toLocaleString()}</b> · {snap.source === 'dummy' ? '더미 데이터' : 'maimai DX NET'} {snap.fetchedAt.replaceAll('-', '.')} 기준</p>
        </div>
        <div className="controls">
          <label>
            <span>레벨</span>
            <select value={levelId} onChange={(e) => setLevelId(e.target.value)}>
              {LEVEL_FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </label>
          <label>
            <span>점수 방식</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as ScoreMode)}>
              <option value="best">베스트 {AXIS_TOP_N}곡 (레이팅 단위)</option>
              <option value="residual">잔차 평균 (50 = 내 평균)</option>
            </select>
          </label>
          <label>
            <span>비교할 기록</span>
            {snaps.length > 0 && master ? (
              <select value={compareIdx} onChange={(e) => setCompareIdx(Number(e.target.value))}>
                {snaps.slice(1).map((x, i) => <option key={x.fetchedAt} value={i + 1}>{x.fetchedAt.slice(0, 10).replaceAll('-', '.')} 기록</option>)}
                <option value={-1}>비교 안 함</option>
              </select>
            ) : (
              <select value={compareOn ? 'prev' : 'none'} onChange={(e) => setCompareOn(e.target.value === 'prev')}>
                <option value="prev">{data.previous?.fetchedAt.replaceAll('-', '.')} 기록</option>
                <option value="none">비교 안 함</option>
              </select>
            )}
          </label>
        </div>
      </div>

      <ImportBar
        hasMaster={!!master}
        snapshotCount={snaps.length}
        unmatched={data.unmatched}
        onImported={setSnaps}
      />

      <section className="stats">
        <Stat label="분석한 채보" value={cur.analyzed} total={cur.inLevel.length} accent />
        <Stat label="S 이상" value={cur.ranks.S} />
        <Stat label="SS 이상" value={cur.ranks.SS} />
        <Stat label="SSS 이상" value={cur.ranks.SSS} />
        <Stat label="SSS+" value={cur.ranks['SSS+']} />
      </section>

      <nav className="tabs">
        <button className={view === 'analysis' ? 'on' : ''} onClick={() => setView('analysis')}>강점 분석</button>
        <button className={view === 'tags' ? 'on' : ''} onClick={() => setView('tags')}>태그 편집</button>
      </nav>

      {view === 'tags' ? (
        <TagEditor
          scored={cur.inLevel}
          tags={data.tags}
          onChange={(id, t) => {
            const next = { ...tagEdits, [id]: t }
            setTagEdits(next)
            saveTagEdits(next)
          }}
          onExport={() => downloadJson('tags.json', data.tags)}
          draftMsg={draftMsg}
          detections={detected?.detections}
          metricsMsg={metricsFile ? `채보 지표 ${metricsFile.charts.length}개 (${metricsFile.collectedAt.slice(0, 10)}) · 곡 매칭 ${detected?.matched ?? 0}` : undefined}
          onImportMetrics={(text) => {
            try {
              const f = JSON.parse(text) as ChartMetricsFile
              if (!Array.isArray(f.charts)) throw new Error('chart-metrics.json 형식이 아니에요')
              acceptMetrics(f)
            } catch (e) {
              setDraftMsg(`지표 불러오기 실패: ${(e as Error).message}`)
            }
          }}
          onImportDraft={
            master
              ? (text) => {
                  try {
                    const res = importExternalTags(JSON.parse(text) as ExternalTagFile, master)
                    setDraftTags(res.draft)
                    saveDraftTags(res.draft)
                    const unk = res.unknownTags.slice(0, 8).map(([n, c]) => `${n}(${c})`).join(', ')
                    setDraftMsg(`초안 ${Object.keys(res.draft).length}채보 · 매칭 ${res.matched} · 실패 ${res.unmatched}${unk ? ` · 매핑 없는 태그: ${unk}` : ''}`)
                  } catch (e) {
                    setDraftMsg(`초안 가져오기 실패: ${(e as Error).message}`)
                  }
                }
              : undefined
          }
        />
      ) : (
      <div className="panels">
        <AxisPanel title="채보 패턴" color={TEAL} axes={PATTERN_AXES} scores={cur[mode].pattern} alt={cur[other].pattern} mode={mode} compare={compareOn ? prev?.[mode].pattern : undefined} scored={cur.inLevel} selected={selPattern} onSelect={(a) => setSelPattern(a as PatternAxis)} />
        <AxisPanel title="요구 능력" color={VIOLET} axes={ABILITY_AXES} scores={cur[mode].ability} alt={cur[other].ability} mode={mode} compare={compareOn ? prev?.[mode].ability : undefined} scored={cur.inLevel} selected={selAbility} onSelect={(a) => setSelAbility(a as AbilityAxis)} />
      </div>
      )}
      <p className="foot">
        {mode === 'best'
          ? `축 점수 = 그 패턴(능력)에 해당하는 채보 중 곡 레이팅 상위 ${AXIS_TOP_N}곡의 평균이에요. 곡 레이팅은 maimai와 같은 식(상수 × 달성률 × 랭크 계수, 15.0 SSS+가 337)이에요.`
          : '축 점수 = 그 패턴(능력)에 해당하는 채보 전부에서, 같은 상수대의 내 평균보다 얼마나 잘 쳤는지를 평균낸 값이에요. 50이 이 레벨대의 내 평균이고, 10점이 내 기록 편차 1개만큼의 차이예요.'}
        {' '}축 이름을 누르면 해당 채보를 볼 수 있고, 점선은 비교할 기록입니다.
      </p>
    </main>
  )
}

function Stat({ label, value, total, accent }: { label: string; value: number; total?: number; accent?: boolean }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className={`stat-value${accent ? ' accent' : ''}`}>{value}{total !== undefined && <small> / {total}</small>}</div>
    </div>
  )
}
