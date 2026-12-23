import { formatNtrp } from '@/lib/rating/display'

/**
 * 홈 NTRP 칸 아래 한 줄 — 마지막 게임이 내 NTRP를 얼마나 움직였는지(「최근 게임 ▲0.04」). 홈은 숫자(NTRP)로 말하는 자리라
 * 점수(P)가 아니라 NTRP 차이를 2자리로 보인다. 둘째 자리에서 0이 되는 변동은 「그대로」.
 * 좁은 화면(640px 미만)은 이름 줄의 자리가 좁아 「최근 게임」을 읽어 주는 이름으로만 둔다 — 화살표와 값만 보인다(12-23).
 */
export function NtrpLastChange({ delta }: { delta: number }) {
    const shown = formatNtrp(Math.abs(delta), 2)
    if (shown === formatNtrp(0, 2)) return <><span className="max-sm:sr-only">최근 게임 </span>그대로</>
    const up = delta > 0
    return (
        <>
            <span className="max-sm:sr-only">최근 게임 </span><span className={up ? 'text-win' : 'text-loss'}>{up ? '▲' : '▼'}{shown}</span>
        </>
    )
}
