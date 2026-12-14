import { AXIS_LABEL, TAG_BY_ID, type Axis } from '../domain/axes'
import { contributors, type AxisScore, type Scored } from '../domain/scoring'
import { Radar } from './Radar'

interface Props {
  title: string
  color: string
  axes: readonly Axis[]
  scores: AxisScore[]
  compare?: AxisScore[]
  scored: Scored[]
  selected: Axis
  onSelect: (a: Axis) => void
}

export function AxisPanel({ title, color, scores, compare, scored, selected, onSelect }: Props) {
  const best = [...scores].sort((a, b) => b.score - a.score)[0]
  const list = contributors(scored, selected)
  const top = list.slice(0, 5)
  const bottom = list.slice(-5).reverse()
  const sel = scores.find((s) => s.axis === selected)
  return (
    <section className="panel" style={{ ['--accent' as string]: color }}>
      <header className="panel-head">
        <h2><span className="bar" />{title}</h2>
        <span className="chip">{AXIS_LABEL[best.axis]} <b>{Math.round(best.score)}</b></span>
      </header>
      <Radar scores={scores} compare={compare} color={color} selected={selected} onSelect={onSelect} />
      <div className="contrib">
        <div className="contrib-head">
          <b>{AXIS_LABEL[selected]}</b> 기여 채보 {list.length}개
          {sel && <span className="muted"> · 유효 표본 {sel.support.toFixed(1)}{sel.lowData ? ' (데이터 부족)' : ''}</span>}
        </div>
        <div className="contrib-cols">
          <ContribList label="상수 대비 잘 친 채보" items={top} />
          <ContribList label="상수 대비 약한 채보 · 연습 추천" items={bottom} />
        </div>
      </div>
    </section>
  )
}

function ContribList({ label, items }: { label: string; items: Scored[] }) {
  return (
    <div>
      <div className="contrib-label">{label}</div>
      <ul>
        {items.map((s) => (
          <li key={`${s.chart.songId}${s.chart.type}${s.chart.diff}`}>
            <span className="t">{s.chart.title} <em>{s.chart.type} {s.chart.diff}</em></span>
            <span className="tags">{s.tags.map((t) => TAG_BY_ID[t.tag]?.ko).join(' · ')}</span>
            <span className="n">{s.chart.constant.toFixed(1)} · {s.record.achievement.toFixed(4)}% · <span className={s.residual >= 0 ? 'pos' : 'neg'}>{s.residual >= 0 ? '+' : ''}{s.residual.toFixed(2)}</span></span>
          </li>
        ))}
      </ul>
    </div>
  )
}
