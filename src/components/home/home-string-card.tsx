import { Link } from '@/components/common/app-link'
import { StringStatusChip } from '@/components/rackets/string-status'
import { CARD_BASE, CARD_HOVER, TYPO } from '@/lib/design/tokens'
import { healthLine } from '@/lib/rackets/string-health'
import type { RacketView } from '@/lib/rackets/view'
import { cn } from '@/lib/utils'

/**
 * 홈의 스트링 한 줄(0143) — **주력 라켓의 줄이 교체 임박(80%) · 교체 권장(100%)일 때만** 선다(양호하면 섹션이 없다).
 * 조용한 한 줄 카드다 — 꼭 봐야 하는 강조 면(`CARD_EMPHASIS`)은 지금 치는 매칭의 몫이다. 누르면 내 라켓 화면으로 간다.
 */
export function HomeStringCard({ view }: { view: RacketView }) {
    return (
        <Link href="/profile/rackets" className={cn(CARD_BASE, CARD_HOVER, 'flex min-h-14 items-center gap-3 px-4 py-3')}>
            <StringStatusChip status={view.health.status} />
            <span className="min-w-0 flex-1">
                <span className={cn(TYPO.body2Strong, 'block truncate')}>{view.racket.name} 스트링</span>
                <span className={cn(TYPO.caption, 'block truncate tabular-nums')}>{healthLine(view.health)}</span>
            </span>
            <span className={cn(TYPO.body2, 'shrink-0 text-primary')} aria-hidden>보기</span>
        </Link>
    )
}
