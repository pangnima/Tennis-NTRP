import { actionButtonClass } from '@/components/common/action-button-class'
import { matchPayHref, payLinkLabel, type PayProvider } from '@/lib/profile/payout-account'

/**
 * 「참가자」 제목 오른쪽의 [토스로 보내기] · [카카오페이로 보내기](0140) — 받는 사람이 송금 링크를 적어 두었을 때만 선다.
 * 링크 주소는 화면에 없다: 이 버튼은 우리 주소(`/matches/<id>/pay`)를 **새 탭**으로 열고, 그 주소가 참가 회원 · 정산 중을 확인한 뒤
 * 토스 · 카카오페이로 넘긴다. 앱 안의 이동이 아니라서 `Link`가 아닌 `<a>`다(라우트 핸들러를 클라이언트 이동으로 열지 않는다).
 * 보낸 뒤의 표시는 그대로 받는 사람의 [정산 완료]다 — 자동으로 확인되지 않는다.
 */
export function PayLinkButton({ matchId, provider }: { matchId: string; provider: PayProvider }) {
    return (
        <a href={matchPayHref(matchId)} target="_blank" rel="noopener noreferrer" className={actionButtonClass({ size: 'sm', variant: 'outline' })}>
            {payLinkLabel(provider)}
        </a>
    )
}
