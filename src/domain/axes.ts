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

/** 축을 골랐을 때 보여 주는 한 줄 설명 */
export const AXIS_DESC: Record<Axis, string> = {
  jack: '같은 버튼을 빠르게 연달아 치는 배치. 한 손(또는 번갈아) 연타 속도와 정확도를 봐요.',
  trill: '두 버튼을 양손으로 빠르게 번갈아 치는 배치. 한쪽을 고정하고 치는 축 트릴도 포함해요.',
  stream: '규칙 없이 흩어진 버튼을 빠르게 이어 치는 배치. 동시치기가 섞인 난타도 포함해요.',
  spin: '원을 따라 한 방향으로 도는 회전과, 짧게 훑는 쓸기·왕복 배치예요.',
  slide: '슬라이드 자체가 어려운 채보. 연속 슬라이드, 한붓그리기, 이름 붙은 슬라이드 배치를 모두 포함해요.',
  technical: '한 가지 패턴이 아니라 여러 동작을 동시에 처리해야 하는 배치예요. 홀드나 슬라이드를 잡은 채 다른 손으로 탭 치기, 양손이 다른 리듬을 치는 복합 리듬(混フレ), 손 교체, 오입력 주의 구간이 여기에 들어가요.',
  burst: '짧은 구간에 몰린 고밀도를 순간적으로 쳐내는 능력. 고속 트릴·종연타·국소난 채보로 재요.',
  stamina: '높은 밀도를 곡 끝까지 유지하는 능력. 물량·전체난 채보로 재요.',
  rhythm: '엇박, 셔플, 변속처럼 박자가 바뀌는 구간을 맞추는 능력이에요.',
  slideControl: '슬라이드를 제 타이밍에 따라가는 능력. 너무 빨리 지우거나(빠른 소거) 속도가 다른 슬라이드를 구분하는 채보로 재요.',
  reading: '노트와 슬라이드가 어디로 가는지 빨리 읽어내는 능력. 교차, 한붓그리기, 변속, 터치가 섞인 채보로 재요.',
  coordination: '양손이 서로 다른 일을 하게 만드는 능력. 축 트릴, 동시 회전, 손 교체, 복합 리듬 채보로 재요.',
}

/** 이 축 점수에 들어가는 태그 (기본 강도 2에서 가중치 0.3 이상), 비중 큰 순 */
export function tagsForAxis(axis: Axis): TagDef[] {
  return TAGS.filter((t) => ((t.axes[axis] ?? 0) * 2) / 3 >= 0.3).sort((a, b) => (b.axes[axis] ?? 0) - (a.axes[axis] ?? 0))
}

export type TagGroup = '傾向' | 'タップ' | 'スライド基礎' | 'スライド応用' | 'タッチノーツ'
export const TAG_GROUPS: TagGroup[] = ['タップ', 'スライド基礎', 'スライド応用', 'タッチノーツ', '傾向']

export interface TagDef {
  id: string
  group: TagGroup
  ko: string
  /** mai-notes 태그명과 정확히 같게 둔다 (외부 태그 매핑 키) */
  ja: string
  /** 이 태그가 강도 3일 때 각 축에 주는 가중치 (0~1) */
  axes: Partial<Record<Axis, number>>
}

/**
 * 상세 태그 → 육각형 축 매핑표. 태그 체계는 mai-notes(https://mai-notes.com/tag)를 따른다.
 * 숫자는 시작값이며 튜닝 대상. 매핑표만 고치면 모든 채보의 축 가중치가 다시 계산된다.
 */
export const TAGS: TagDef[] = [
  // タップ
  { id: 'stream', group: 'タップ', ko: '난타', ja: '乱打', axes: { stream: 1, reading: 0.5, burst: 0.5 } },
  { id: 'jack', group: 'タップ', ko: '종연타', ja: '縦連', axes: { jack: 1, burst: 0.7, stamina: 0.3 } },
  { id: 'microJack', group: 'タップ', ko: '미세 연타', ja: '微縦連', axes: { jack: 0.8, burst: 0.5 } },
  { id: 'trill', group: 'タップ', ko: '트릴', ja: 'トリル', axes: { trill: 1, burst: 0.6, coordination: 0.4 } },
  { id: 'fastTrill', group: 'タップ', ko: '고속 트릴', ja: '速いトリル', axes: { trill: 1, burst: 1 } },
  { id: 'axisTrill', group: 'タップ', ko: '축 트릴', ja: '軸押しトリル', axes: { trill: 1, coordination: 0.7 } },
  { id: 'each', group: 'タップ', ko: '동시치기 난', ja: 'イーチ難', axes: { stream: 0.5, coordination: 0.8, reading: 0.3 } },
  { id: 'spin', group: 'タップ', ko: '고속 회전', ja: '速い回転', axes: { spin: 1, burst: 0.6 } },
  { id: 'slowSpin', group: 'タップ', ko: '저속 회전', ja: '遅い回転', axes: { spin: 0.8, rhythm: 0.3 } },
  { id: 'accelSpin', group: 'タップ', ko: '가감속 회전', ja: '加減速回転', axes: { spin: 1, rhythm: 0.6 } },
  { id: 'eachSpin', group: 'タップ', ko: '동시 회전', ja: 'イーチ回転', axes: { spin: 1, coordination: 0.8 } },
  { id: 'zigzag', group: 'タップ', ko: '왕복 쓸기', ja: '折り返し', axes: { spin: 1, reading: 0.5 } },
  { id: 'sweep', group: 'タップ', ko: '고속 쓸기', ja: '速い流し', axes: { spin: 1, burst: 0.6 } },
  { id: 'slowSweep', group: 'タップ', ko: '저속 쓸기', ja: '遅い流し', axes: { spin: 0.8, rhythm: 0.3 } },
  { id: 'gekishou', group: 'タップ', ko: '격창 배치', ja: '激唱配置', axes: { spin: 0.7, coordination: 0.8 } },
  { id: 'rhythm', group: 'タップ', ko: '박자난', ja: 'リズム難', axes: { rhythm: 1 } },
  { id: 'swing', group: 'タップ', ko: '엇박·셔플', ja: 'ハネリズム', axes: { rhythm: 1 } },
  { id: 'touchMix', group: 'タップ', ko: '터치 복합', ja: 'タッチ複合', axes: { technical: 0.8, reading: 0.6 } },
  { id: 'amemaiRed', group: 'タップ', ko: '아메마이 빨강 배치', ja: 'アメマイ赤配置', axes: { stream: 0.6, coordination: 0.6 } },
  { id: 'hoshizora', group: 'タップ', ko: '호시조라 배치', ja: 'ほしぞらスペクタクル配置', axes: { stream: 0.8, coordination: 0.8 } },
  { id: 'outlaw', group: 'タップ', ko: '아웃로 배치', ja: 'アウトロー配置', axes: { spin: 0.7, coordination: 0.6 } },
  // スライド基礎
  { id: 'tapLaunch', group: 'スライド基礎', ko: '탭 발사', ja: 'タップで発射', axes: { slide: 0.6, slideControl: 0.6 } },
  { id: 'handSwap', group: 'スライド基礎', ko: '손 교체', ja: '持ち替え', axes: { slide: 0.5, technical: 1, coordination: 1 } },
  { id: 'oneStroke', group: 'スライド基礎', ko: '한붓그리기', ja: '一筆書き', axes: { slide: 0.8, reading: 0.8 } },
  { id: 'linkedSlide', group: 'スライド基礎', ko: '연결 슬라이드', ja: '連結スライド', axes: { slide: 0.8, reading: 0.6 } },
  { id: 'crossing', group: 'スライド基礎', ko: '교차', ja: '交差', axes: { slide: 0.6, technical: 0.6, reading: 0.8 } },
  { id: 'futureWhite', group: 'スライド基礎', ko: 'Future 흰색 배치', ja: 'Future白配置', axes: { slide: 0.8, technical: 0.6, coordination: 0.6 } },
  { id: 'umiyuri', group: 'スライド基礎', ko: '우미유리 배치', ja: 'ウミユリ配置', axes: { slide: 1, slideControl: 0.6 } },
  { id: 'magicCircle', group: 'スライド基礎', ko: '마법진', ja: '魔法陣', axes: { slide: 1, reading: 0.6 } },
  { id: 'sameStartFast', group: 'スライド基礎', ko: '연속 동일 시작점 (8분 미만)', ja: '連続同始点(8分未満)', axes: { slide: 1, slideControl: 0.8 } },
  { id: 'sameStartSlow', group: 'スライド基礎', ko: '연속 동일 시작점 (8분 이상)', ja: '連続同始点(8分以上)', axes: { slide: 0.8, slideControl: 1 } },
  // スライド応用
  { id: 'slideChain', group: 'スライド応用', ko: '연속 슬라이드 (교대)', ja: '連続（交互）', axes: { slide: 1, slideControl: 0.8, stamina: 0.3 } },
  { id: 'returnSlide', group: 'スライド応用', ko: '왕복 슬라이드', ja: '往復スライド', axes: { slide: 1, slideControl: 0.6 } },
  { id: 'earlyRelease', group: 'スライド応用', ko: '빠른 소거', ja: '早消し', axes: { slide: 0.6, slideControl: 1 } },
  { id: 'speedDiff', group: 'スライド応用', ko: '이속 슬라이드', ja: '速度違い', axes: { slide: 0.8, slideControl: 1, coordination: 0.5 } },
  { id: 'stopSlide', group: 'スライド応用', ko: '정지 슬라이드', ja: '停止', axes: { slide: 0.6, slideControl: 1, rhythm: 0.4 } },
  { id: 'cycles', group: 'スライド応用', ko: '사이클 배치', ja: 'サイクル配置', axes: { slide: 1, coordination: 0.8 } },
  { id: 'slipFlip', group: 'スライド応用', ko: '슬립플립 배치', ja: 'スリップフリップ配置', axes: { slide: 1, coordination: 0.8, reading: 0.5 } },
  { id: 'deathScythe', group: 'スライド応用', ko: '데스사이즈 배치', ja: 'デスサ配置', axes: { slide: 0.8, spin: 0.6, coordination: 0.6 } },
  { id: 'sugabita', group: 'スライド応用', ko: '슈가비타 배치', ja: 'シュガビタ配置', axes: { slide: 1, coordination: 0.6 } },
  // タッチノーツ
  { id: 'touchStream', group: 'タッチノーツ', ko: '터치 난타', ja: 'タッチ乱打', axes: { stream: 0.8, reading: 0.7 } },
  { id: 'touchSweep', group: 'タッチノーツ', ko: '터치 쓸기', ja: 'タッチ流し', axes: { spin: 0.6, reading: 0.6 } },
  { id: 'touchSpin', group: 'タッチノーツ', ko: '터치 회전', ja: 'タッチ回転', axes: { spin: 0.8, reading: 0.5 } },
  { id: 'touchCatch', group: 'タッチノーツ', ko: '터치 오입력 주의', ja: 'タッチ巻き込み', axes: { technical: 0.8, reading: 0.6 } },
  { id: 'touchHold', group: 'タッチノーツ', ko: '구속 터치 홀드', ja: '拘束タッチホールド', axes: { technical: 1, coordination: 1 } },
  // 傾向
  { id: 'local', group: '傾向', ko: '국소난', ja: '局所難', axes: { burst: 0.8 } },
  { id: 'overall', group: '傾向', ko: '전체난', ja: '全体難', axes: { stamina: 0.8 } },
  { id: 'scoreHard', group: '傾向', ko: '스코어난', ja: 'スコア難', axes: {} },
  { id: 'independent', group: '傾向', ko: '복합 리듬', ja: '混フレ', axes: { technical: 1, coordination: 1, rhythm: 0.6 } },
  { id: 'volume', group: '傾向', ko: '물량', ja: '物量', axes: { stamina: 1 } },
  { id: 'holdHard', group: '傾向', ko: '홀드난', ja: 'ホールド難', axes: { technical: 0.8, coordination: 0.6 } },
  { id: 'slideHard', group: '傾向', ko: '슬라이드난', ja: 'スライド難', axes: { slide: 1, slideControl: 0.6, reading: 0.4 } },
  { id: 'soflan', group: '傾向', ko: '변속', ja: 'ソフラン', axes: { rhythm: 0.8, reading: 0.5 } },
  { id: 'catchWarn', group: '傾向', ko: '오입력 주의', ja: '巻き込み注意', axes: { technical: 0.6, reading: 0.6 } },
]

export const TAG_BY_ID: Record<string, TagDef> = Object.fromEntries(TAGS.map((t) => [t.id, t]))
