import { Info } from 'lucide-react'
import { Link } from '@/components/common/app-link'

import { Notice } from '@/components/common/notice'
import { InviteClaimPrompt } from '@/components/matches/invite/invite-claim-prompt'
import { NOTICE_LINK } from '@/lib/design/tokens'
import { INVITE_BLOCKED_TEXT, INVITE_RETRY_TEXT, type InviteBlockedReason } from '@/lib/matches/invite'

type Props = {
    token: string
    /** 막힌 까닭(`inviteBlockedReason`) — 없으면 잠깐의 실패라 [다시 참가하기]를 세운다 */
    reason: InviteBlockedReason | null
    /** 명단의 비회원 이름 — 승계가 열려 있을 때만 넘긴다(`inviteClaimOpen`). 비면 이름 고르기를 그리지 않는다 */
    claimNames: string[]
    claimDeadline: string
}

/**
 * 초대 화면의 **회원 보기**(12-16 오너 결정) — 초대 링크로 참가하지 못하고 돌아온 **로그인 회원**에게 참가 패널 대신 선다.
 * 비로그인용 패널([회원으로 참가]·[비회원으로 참가]·「가입하고 내 기록 가져오기」)은 이미 회원인 사람에게 뜻이 없다 —
 * 로그인한 채로 비회원 등록을 하는 길도 열려 있었다. 그래서 여기서는 둘만 한다:
 *   ① 맨 위 한 줄로 **막힌 까닭**을 하나로 말한다(확정 · 모집 마감 · 정원 — 까닭이 없으면 다시 시도)
 *   ② 명단에 비회원이 있고 승계가 열려 있으면 **「명단에 내 이름이 있나요?」** — 고르면 그 자리를 바로 이 계정으로 가져온다
 *      (참가자가 대신 올려 둔 「철수」가 그사이 가입해 로그인한 채 링크를 연 경우 — 4/4 만석에서도 된다)
 * 명단·대진은 화면이 그대로 보여 준다(이름은 초대 화면의 「김*수」).
 */
export function InviteMemberBlocked({ token, reason, claimNames, claimDeadline }: Props) {
    return (
        <>
            <Notice tone="spot" icon={<Info aria-hidden className="mt-0.5 size-4 shrink-0 text-spot" />} title="초대 링크로 참가하지 못했습니다">
                {reason ? INVITE_BLOCKED_TEXT[reason] : INVITE_RETRY_TEXT}{' '}
                {reason
                    ? <>아래에서 매칭 내용을 확인하고, 자리가 필요하면 호스트에게 알려 주세요. <Link href="/matches" className={NOTICE_LINK}>매칭 리스트로</Link></>
                    // 착지는 라우트 핸들러(참가시키는 주소)다 — 앱 `Link`면 보이기만 해도 프리패치가 참가를 시도하고,
                    // 눌러서 가면 주소창에 핸들러 주소가 남는다. 문서 이동(`<a>`)으로 한 번만 부른다(12-24)
                    : <a href={`/matches/join/${encodeURIComponent(token)}`} className={NOTICE_LINK}>다시 참가하기</a>}
            </Notice>
            {claimNames.length > 0 && <InviteClaimPrompt token={token} guestNames={claimNames} deadline={claimDeadline} member />}
        </>
    )
}
