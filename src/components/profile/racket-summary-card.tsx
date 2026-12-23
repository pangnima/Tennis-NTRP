import { ActionButton } from '@/components/common/action-button'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { formatShortDate } from '@/lib/format'
import type { Racket } from '@/lib/rackets/racket'
import { cn } from '@/lib/utils'

/**
 * 내 정보의 「내 라켓 · 스트링」 카드(0143) — 라켓 화면(`/profile/rackets`)으로 들어가는 문.
 * 주력 라켓과 줄을 간 날만 말한다(줄 상태는 경기 기록을 세야 해서 그 화면이 계산한다).
 */
export function RacketSummaryCard({ rackets }: { rackets: Racket[] }) {
    const primary = rackets.find((r) => r.primary) ?? rackets[0]
    return (
        <div id="rackets" className={cn(CARD_BASE, 'flex scroll-mt-4 items-center justify-between gap-3 p-5 sm:p-6')}>
            <div className="min-w-0">
                <h2 className={TYPO.h4}>내 라켓 · 스트링</h2>
                <p className={cn(TYPO.caption, 'mt-1 break-keep wrap-anywhere')}>
                    {primary
                        ? `주력 ${primary.name} · 줄 간 날 ${formatShortDate(primary.lastStrungAt)}${rackets.length > 1 ? ` · 모두 ${rackets.length}자루` : ''}`
                        : '라켓과 줄을 간 날을 적어 두면 스트링을 교체할 때를 알려 줍니다. 나만 봅니다.'}
                </p>
            </div>
            <ActionButton href="/profile/rackets" size="sm" className="shrink-0">{primary ? '관리' : '라켓 추가'}</ActionButton>
        </div>
    )
}
