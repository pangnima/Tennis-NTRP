import { OutcomeStrip } from '@/components/common/outcome-cell'

type Streak = { type: 'W' | 'L' | 'D'; length: number } | null

type Props = {
    /** 최근 N게임 결과 (과거→최신, 왼쪽=과거) */
    last10: ('W' | 'L' | 'D')[]
    /** 현재 연속 기록 (없으면 null) */
    currentStreak?: Streak
}

// 연승/연패 라벨 메타 (무는 라벨 미표기) — 글자 + 결과색만, 이모지는 쓰지 않는다(design-system §6.4 · `no-emoji.test.ts`)
const STREAK_META: Record<'W' | 'L', { label: string; cls: string }> = {
    W: { label: '연승', cls: 'text-win' },
    L: { label: '연패', cls: 'text-loss' },
}

// 헤더용 최근 폼(승/패/무 칸) + 현재 연승/연패 라벨.
export function RecentFormStrip({ last10, currentStreak }: Props) {
    if (last10.length === 0) return null

    const streakMeta =
        currentStreak && currentStreak.type !== 'D' && currentStreak.length > 0
            ? STREAK_META[currentStreak.type]
            : null

    return (
        <div className="flex items-center gap-2.5 flex-wrap">
            <OutcomeStrip outcomes={last10} />
            {streakMeta && currentStreak && (
                <span className={`text-caption font-medium ${streakMeta.cls}`}>
                    현재 {currentStreak.length}{streakMeta.label}
                </span>
            )}
        </div>
    )
}
