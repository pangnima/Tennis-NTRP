import { CircleCheck } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { EmptyState } from '@/components/common/empty-state'
import { Notice } from '@/components/common/notice'
import { PageContainer } from '@/components/common/page-container'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { NAV_LABEL } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

/** 없는 매칭 — 막다른 화면을 두지 않는다. 목록으로 나가는 버튼이 없으면 뒤로 가기밖에 길이 없다(12-14 QA) */
export function MatchNotFound() {
    return (
        <PageContainer>
            <EmptyState
                size="md" title="없는 매칭입니다" description="삭제됐거나 주소가 잘못됐습니다"
                actions={<ActionButton href="/matches" size="md" variant="outline">{NAV_LABEL.matches}로</ActionButton>}
            />
        </PageContainer>
    )
}

/** 초대 링크에서 비회원 자리를 내 계정으로 승계하고 돌아왔다(0130) — 명단에서 이름이 바뀐 이유를 한 줄로 */
export function GuestClaimedNotice() {
    return (
        <Notice tone="win" icon={<CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-win" />} className="mb-4">
            초대 링크에서 참가했던 비회원 기록을 내 계정으로 가져왔습니다. 대진·스코어가 내 전적과 통계에 쌓입니다.
        </Notice>
    )
}

/** 송금 링크로 넘기지 못하고 돌아왔다(0140) — 정산이 끝났거나 · 받는 사람이 링크를 지웠거나 · 잠시 너무 많이 눌렀을 때 */
export function PayUnavailableNotice() {
    return (
        <Notice tone="spot" className="mb-4">
            송금 링크를 열지 못했습니다. 정산이 끝났거나 받는 분이 링크를 지웠을 수 있습니다. 잠시 후 다시 누르거나 [계좌 복사]로 보내 주세요.
        </Notice>
    )
}

/** 확정된 매칭의 머리 아래 한 줄 — 잠긴 까닭과 되돌릴 수 없다는 것(0118) */
export function MatchConfirmedNote() {
    return (
        <p className={cn(CARD_BASE, TYPO.body2Muted, 'p-4 break-keep')}>
            최종 확정된 매칭입니다. 게임을 추가하거나 고칠 수 없고, 확정은 되돌릴 수 없습니다.
        </p>
    )
}
