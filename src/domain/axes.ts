export const PATTERN_AXES = ['jack', 'trill', 'stream', 'spin', 'slide', 'technical'] as const
export const ABILITY_AXES = ['burst', 'stamina', 'rhythm', 'slideControl', 'reading', 'coordination'] as const

export type PatternAxis = (typeof PATTERN_AXES)[number]
export type AbilityAxis = (typeof ABILITY_AXES)[number]
export type Axis = PatternAxis | AbilityAxis

export const AXIS_LABEL: Record<Axis, string> = {
  jack: '종연타',
  trill: '트릴',
  stream: '난타',
  spin: '회전·쓸기',
  slide: '슬라이드',
  technical: '복합 처리',
  burst: '순간 처리',
  stamina: '지구력',
  rhythm: '박자 변화',
  slideControl: '슬라 완급',
  reading: '경로 인식',
  coordination: '양손 협응',
}

export type TagGroup = 'TAP' | 'SLIDE' | 'TOUCH·HOLD·복합' | '성향'
export const TAG_GROUPS: TagGroup[] = ['TAP', 'SLIDE', 'TOUCH·HOLD·복합', '성향']

export interface TagDef {
  id: string
  group: TagGroup
  ko: string
  ja: string
  /** 이 태그가 강도 3일 때 각 축에 주는 가중치 (0~1) */
  axes: Partial<Record<Axis, number>>
}

/**
 * 상세 태그 → 육각형 축 매핑표. 숫자는 시작값이며 튜닝 대상.
 * 매핑표만 고치면 모든 채보의 축 가중치가 다시 계산된다.
 */
export const TAGS: TagDef[] = [
  { id: 'jack', group: 'TAP', ko: '종연타', ja: '縦連', axes: { jack: 1, burst: 0.7, stamina: 0.3 } },
  { id: 'microJack', group: 'TAP', ko: '미세 연타', ja: '微縦連', axes: { jack: 0.8, burst: 0.5 } },
  { id: 'trill', group: 'TAP', ko: '트릴', ja: 'トリル', axes: { trill: 1, burst: 0.6, coordination: 0.4 } },
  { id: 'fastTrill', group: 'TAP', ko: '고속 트릴', ja: '高速トリル', axes: { trill: 1, burst: 1 } },
  { id: 'axisTrill', group: 'TAP', ko: '축 트릴', ja: '軸押しトリル', axes: { trill: 1, coordination: 0.7 } },
  { id: 'movingTrill', group: 'TAP', ko: '이동 트릴', ja: '移動トリル', axes: { trill: 1, reading: 0.4, coordination: 0.5 } },
  { id: 'stream', group: 'TAP', ko: '난타', ja: '乱打', axes: { stream: 1, reading: 0.5, burst: 0.5 } },
  { id: 'touchStream', group: 'TOUCH·HOLD·복합', ko: '터치 난타', ja: 'タッチ乱打', axes: { stream: 0.8, reading: 0.7 } },
  { id: 'spin', group: 'TAP', ko: '회전', ja: '回転', axes: { spin: 1, burst: 0.4, reading: 0.3 } },
  { id: 'sweep', group: 'TAP', ko: '쓸기', ja: '流し', axes: { spin: 1, burst: 0.4 } },
  { id: 'zigzag', group: 'TAP', ko: '왕복 쓸기', ja: '折り返し', axes: { spin: 1, reading: 0.5 } },
  { id: 'each', group: 'TAP', ko: '동시치기', ja: '同時押し', axes: { stream: 0.4, coordination: 0.6 } },
  { id: 'slideChain', group: 'SLIDE', ko: '연속 슬라이드', ja: '連続スライド', axes: { slide: 1, slideControl: 1, stamina: 0.3 } },
  { id: 'slowSlide', group: 'SLIDE', ko: '저속 슬라이드', ja: '低速スライド', axes: { slide: 0.8, slideControl: 1 } },
  { id: 'speedDiff', group: 'SLIDE', ko: '이속 슬라이드', ja: '速度違い', axes: { slide: 0.8, slideControl: 1, coordination: 0.5 } },
  { id: 'oneStroke', group: 'SLIDE', ko: '한붓그리기', ja: '一筆書き', axes: { slide: 0.6, technical: 0.6, reading: 0.8 } },
  { id: 'crossing', group: 'SLIDE', ko: '교차', ja: '交差', axes: { slide: 0.6, technical: 0.6, reading: 0.8 } },
  { id: 'brainSlide', group: 'SLIDE', ko: '뇌지컬 슬라이드', ja: '脳トレ', axes: { slide: 0.6, technical: 0.6, reading: 1 } },
  { id: 'handSwap', group: 'TOUCH·HOLD·복합', ko: '손 교체', ja: '持ち替え', axes: { technical: 1, coordination: 1 } },
  { id: 'touchHold', group: 'TOUCH·HOLD·복합', ko: '구속 터치 홀드', ja: '拘束タッチホールド', axes: { technical: 1, coordination: 1 } },
  { id: 'independent', group: 'TOUCH·HOLD·복합', ko: '양손 독립', ja: '混フレ', axes: { technical: 1, coordination: 1, rhythm: 0.5 } },
  { id: 'volume', group: '성향', ko: '물량', ja: '物量', axes: { stamina: 1 } },
  { id: 'stamina', group: '성향', ko: '체력', ja: '体力譜面', axes: { stamina: 1 } },
  { id: 'rhythm', group: '성향', ko: '박자난', ja: 'リズム難', axes: { rhythm: 1 } },
  { id: 'swing', group: '성향', ko: '엇박·셔플', ja: 'ハネリズム', axes: { rhythm: 1 } },
  { id: 'soflan', group: '성향', ko: '변속', ja: 'ソフラン', axes: { rhythm: 0.8, reading: 0.5 } },
]

export const TAG_BY_ID: Record<string, TagDef> = Object.fromEntries(TAGS.map((t) => [t.id, t]))
