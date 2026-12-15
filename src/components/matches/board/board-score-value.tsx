import { setWinner, type ScorePair } from '@/lib/games/board'
import { cn } from '@/lib/utils'

/**
 * 보기 모드의 숫자 하나 — 입력 칸과 같은 폭(w-11)이라 모드를 바꿔도 숫자가 제자리다.
 * **이긴 숫자 = 승 색 + 굵게**(화면 낭독기에는 「승」), 진 숫자·무승부는 보통 굵기의 기본색.
 * 진 쪽에 패 색을 쓰지 않는다 — 보드는 두 팀을 나란히 놓은 절대 좌표라 「보는 사람의 패」가 아니다.
 * 비어 있으면(예정 게임) 「-」.
 * `compact` = 좁은 자리의 입력 칸(w-10)과 같은 폭 — 늘 w-11이면 390px에서 저장하고 보기로 바뀔 때 숫자가 2px씩 밀렸다(12-15).
 */
export function BoardScoreValue({ pair, side, compact = false }: { pair: ScorePair; side: 't1' | 't2'; compact?: boolean }) {
    const won = setWinner(pair) === (side === 't1' ? 1 : 2)
    return (
        <span className={cn(compact ? 'w-10' : 'w-11', 'text-center text-body2 tabular-nums', won ? 'font-bold text-win' : 'font-normal text-foreground')}>
            {pair[side] === '' ? '-' : pair[side]}
            {won && <span className="sr-only">승</span>}
        </span>
    )
}
