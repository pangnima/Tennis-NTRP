import { ActionButton } from '@/components/common/action-button'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { FRIENDS_PATH, FRIENDS_RECEIVED_PATH } from '@/lib/friends/friend'
import { cn } from '@/lib/utils'

/**
 * 내 정보의 「친구」 카드(0144) — 친구 화면으로 들어가는 문. 받은 요청이 있으면 그 탭으로 바로 간다.
 */
export function FriendsSummaryCard({ friendCount, receivedCount }: { friendCount: number; receivedCount: number }) {
    const waiting = receivedCount > 0
    return (
        <div id="friends" className={cn(CARD_BASE, 'flex scroll-mt-4 items-center justify-between gap-3 p-5 sm:p-6')}>
            <div className="min-w-0">
                <h2 className={TYPO.h4}>친구</h2>
                <p className={cn(TYPO.caption, 'mt-1 break-keep')}>
                    {waiting
                        ? `받은 요청 ${receivedCount}건이 기다리고 있습니다. 친구 ${friendCount}명`
                        : friendCount > 0
                            ? `친구 ${friendCount}명 — 매칭에 초대하거나 통계를 바로 볼 수 있습니다.`
                            : '자주 함께 치는 회원을 친구로 두면 매칭에 초대하기 쉽습니다.'}
                </p>
            </div>
            <ActionButton href={waiting ? FRIENDS_RECEIVED_PATH : FRIENDS_PATH} size="sm" className="shrink-0">{waiting ? '요청 보기' : '친구 목록'}</ActionButton>
        </div>
    )
}
