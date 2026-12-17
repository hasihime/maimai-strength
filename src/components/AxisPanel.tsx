import { AXIS_DESC, AXIS_LABEL, TAG_BY_ID, tagsForAxis, type Axis } from '../domain/axes'
import { AXIS_MEASURES, LOW_AUC } from '../analysis/measure'
import { AXIS_TOP_N, contributors, type AxisScore, type ScoreMode, type Scored } from '../domain/scoring'
import { Radar } from './Radar'

interface Props {
  title: string
  color: string
  axes: readonly Axis[]
  scores: AxisScore[]
  compare?: AxisScore[]
  /** 다른 방식으로 계산한 점수 (선택한 축 옆에 같이 보여 준다) */
  alt: AxisScore[]
  mode: ScoreMode
  scored: Scored[]
  selected: Axis
  onSelect: (a: Axis) => void
}

export function AxisPanel({ title, color, scores, compare, alt, mode, scored, selected, onSelect }: Props) {
  const best = [...scores].sort((a, b) => b.score - a.score)[0]
  const list = contributors(scored, selected)
  const top = list.slice(0, AXIS_TOP_N) // 점수에 들어간 채보
  const weak = [...list].sort((a, b) => a.residual - b.residual).slice(0, 5)
  const strong = [...list].sort((a, b) => b.residual - a.residual).slice(0, 5)
  const sel = scores.find((s) => s.axis === selected)
  const other = alt.find((s) => s.axis === selected)
  const residual = mode === 'residual'
  return (
    <section className="panel" style={{ ['--accent' as string]: color }}>
      <header className="panel-head">
        <h2><span className="bar" />{title}</h2>
        <span className="chip">{AXIS_LABEL[best.axis]} <b>{best.score.toFixed(1)}</b></span>
      </header>
      <Radar scores={scores} compare={compare} color={color} mode={mode} selected={selected} onSelect={onSelect} />
      <div className="contrib">
        <div className="contrib-head">
          <b>{AXIS_LABEL[selected]}</b> {sel && sel.support > 0 ? <b>{sel.score.toFixed(1)}</b> : null}
          <span className="muted">
            {residual
              ? ` · 해당 채보 ${list.length}개의 상수 대비 성과 평균 (50 = 이 레벨대 내 평균)`
              : ` · 해당 채보 ${list.length}개 중 곡 레이팅 상위 ${top.length}곡 평균`}
            {sel?.lowData ? ' (채보가 적어 참고용)' : ''}
            {other && other.support > 0 ? ` · ${residual ? `베스트 ${AXIS_TOP_N}곡 방식` : '잔차 평균 방식'}으로는 ${other.score.toFixed(1)}` : ''}
          </span>
        </div>
        <div className="axis-desc">
          <p>{AXIS_DESC[selected]}</p>
          <p className="muted small">포함 태그: {tagsForAxis(selected).map((t) => t.ko).join(' · ')}</p>
          <p className="muted small">
            {!AXIS_MEASURES[selected]
              ? '이 축은 태그가 붙은 채보만 넣어요.'
              : `태그가 없어도, 채보 데이터를 잰 값이 상위 ${Math.round((1 - AXIS_MEASURES[selected]!.from) * 100)}% 안이면 이 축에 넣어요.${AXIS_MEASURES[selected]!.auc < LOW_AUC ? ' 이 축의 측정은 태그와 덜 맞아서(신뢰도 낮음) 참고용으로 봐 주세요.' : ''}`}
          </p>
        </div>
        {list.length === 0 ? (
          <p className="muted small">
            {scored.some((s) => Object.keys(s.weights).length > 0)
              ? '이 축에 해당하는 태그가 붙은 채보가 없어요.'
              : '이 레벨대에 태그가 붙은 채보가 없어서 분석할 수 없어요. npm run fetch:mainotes 로 mai-notes 태그 초안을 받거나, 태그 편집 탭에서 채보 지표를 불러와 주세요.'}
          </p>
        ) : (
          <div className="contrib-cols">
            {residual
              ? <ContribList label="상수 대비 잘 친 채보" items={strong} axis={selected} />
              : <ContribList label={`점수에 들어간 상위 ${top.length}곡`} items={top} axis={selected} numbered />}
            <ContribList label="상수 대비 약한 채보 · 연습 추천" items={weak} axis={selected} />
          </div>
        )}
      </div>
    </section>
  )
}

function ContribList({ label, items, numbered, axis }: { label: string; items: Scored[]; numbered?: boolean; axis: Axis }) {
  return (
    <div>
      <div className="contrib-label">{label}</div>
      <ul>
        {items.map((s, i) => (
          <li key={`${s.chart.songId}${s.chart.type}${s.chart.diff}`}>
            <span className="t">{numbered ? `${i + 1}. ` : ''}{s.chart.title} <em>{s.chart.type} {s.chart.diff}</em></span>
            <span className="tags">
              {s.tags.map((t) => TAG_BY_ID[t.tag]?.ko).join(' · ')}
              {(s.measured[axis] ?? 0) > 0 && <span className="measured" title="태그가 아니라 채보 데이터를 재서 이 축에 넣은 채보예요">{s.tags.length ? ' · ' : ''}채보 측정</span>}
            </span>
            <span className="n"><b className="rt">{s.rating}</b> · {s.chart.constant.toFixed(1)} · {s.record.achievement.toFixed(4)}% · <span className={s.residual >= 0 ? 'pos' : 'neg'}>{s.residual >= 0 ? '+' : ''}{s.residual.toFixed(2)}</span></span>
          </li>
        ))}
      </ul>
    </div>
  )
}
