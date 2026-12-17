import { AXIS_LABEL, type Axis } from '../domain/axes'
import type { AxisScore, ScoreMode } from '../domain/scoring'

interface Props {
  scores: AxisScore[]
  compare?: AxisScore[]
  color: string
  /** best: 곡 레이팅 단위(축 평균을 가운데로), residual: 0~100 그대로 */
  mode?: ScoreMode
  selected?: Axis
  onSelect?: (a: Axis) => void
}

const SIZE = 420
const C = SIZE / 2
const R = 120
const RINGS = 4

function point(i: number, v: number, n: number): [number, number] {
  const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n
  const r = (v / 100) * R
  return [C + r * Math.cos(ang), C + r * Math.sin(ang)]
}

const path = (vals: number[]) =>
  vals.map((v, i) => point(i, v, vals.length)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('') + 'Z'

/** 축 스킬(곡 레이팅 단위)을 그림용 0~100으로: 축들의 평균이 50, 레이팅 1점 차이가 4칸 */
const SCALE = 4

export function Radar({ scores, compare, color, mode = 'best', selected, onSelect }: Props) {
  const n = scores.length
  const valid = scores.filter((s) => s.support > 0)
  const base = valid.length ? valid.reduce((a, s) => a + s.score, 0) / valid.length : 0
  const plot = (s: AxisScore) => (s.support > 0 ? Math.max(8, Math.min(100, mode === 'residual' ? s.score : 50 + (s.score - base) * SCALE)) : 8)
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="radar" role="img" aria-label="육각형 레이더 차트">
      {Array.from({ length: RINGS }, (_, k) => (
        <path key={k} d={path(Array(n).fill(((k + 1) / RINGS) * 100))} className="radar-ring" />
      ))}
      {scores.map((_, i) => {
        const [x, y] = point(i, 100, n)
        return <line key={i} x1={C} y1={C} x2={x} y2={y} className="radar-spoke" />
      })}
      {compare && <path d={path(compare.map(plot))} fill="none" stroke={color} strokeOpacity={0.55} strokeDasharray="4 4" strokeWidth={1.5} />}
      <path d={path(scores.map(plot))} fill={color} fillOpacity={0.28} stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
      {scores.map((s, i) => {
        const [x, y] = point(i, plot(s), n)
        return <circle key={s.axis} cx={x} cy={y} r={5} fill={color} />
      })}
      {scores.map((s, i) => {
        const [x, y] = point(i, 100, n)
        const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n
        const lx = x + Math.cos(ang) * 52
        const ly = y + Math.sin(ang) * 40
        const isSel = selected === s.axis
        const delta = compare && compare[i].support > 0 && s.support > 0 ? s.score - compare[i].score : 0
        return (
          <g key={s.axis} transform={`translate(${lx},${ly})`} className="radar-label" onClick={() => onSelect?.(s.axis)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
            {isSel && <rect x={-44} y={-34} width={88} height={78} rx={8} fill={color} fillOpacity={0.12} stroke={color} strokeOpacity={0.6} />}
            <text y={-10} textAnchor="middle" className="radar-label-name">{AXIS_LABEL[s.axis]}</text>
            <text y={20} textAnchor="middle" className="radar-label-value" fill={color} opacity={s.lowData ? 0.4 : 1}>
              {s.support > 0 ? s.score.toFixed(1) : '–'}
            </text>
            {compare && Math.abs(delta) >= 0.05 && (
              <text x={0} y={36} textAnchor="middle" className="radar-delta" fill={delta > 0 ? color : '#f87171'}>
                {delta > 0 ? '▲' : '▼'}{Math.abs(delta).toFixed(1)}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
