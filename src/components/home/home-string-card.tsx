import { Link } from '@/components/common/app-link'
import { StringMeter, StringStatusChip } from '@/components/rackets/string-status'
import { CARD_BASE, CARD_HOVER, TYPO } from '@/lib/design/tokens'
import { healthLine } from '@/lib/rackets/string-health'
import type { RacketView } from '@/lib/rackets/view'
import { cn } from '@/lib/utils'

/**
 * 홈의 스트링 줄(0143) — **주력 라켓이 있으면 늘 선다**(12-24 오너 요청 — 숫자 셋 「게임 · 승률 · NTRP」 바로 아래의 슬림한 한 줄.
 * 그 전에는 임박 · 권장일 때만 맨 위에 떴다). 「스트링 18 / 40게임 · 12 / 90일」 + 상태 칩 + 얇은 막대(둘 가운데 더 찬 쪽).
 * 숫자 칸을 넷으로 늘리지 않는다 — 360px에서 세 칸이 좁아진다. 주력 라켓이 없으면 줄도 없다. 누르면 내 라켓 화면으로 간다.
 */
export function HomeStringCard({ view }: { view: RacketView }) {
    return (
        <Link href="/profile/rackets" aria-label={`${view.racket.name} 스트링 — 내 라켓 보기`} className={cn(CARD_BASE, CARD_HOVER, 'block space-y-2 px-3.5 py-3 sm:px-4')}>
            <span className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-baseline gap-2">
                    <span className={cn(TYPO.label, 'shrink-0')}>스트링</span>
                    <span className={cn(TYPO.body2Strong, 'truncate tabular-nums')}>{healthLine(view.health)}</span>
                </span>
                <StringStatusChip status={view.health.status} />
            </span>
            <StringMeter health={view.health} />
        </Link>
    )
}
