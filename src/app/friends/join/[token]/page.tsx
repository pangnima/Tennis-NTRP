import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { PageHeader } from '@/components/common/page-header'
import { UserAvatar } from '@/components/common/user-avatar'
import { FriendInviteAccept } from '@/components/friends/friend-invite-accept'
import { getViewer } from '@/lib/auth/viewer'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { FRIENDS_PATH } from '@/lib/friends/friend'
import { FRIEND_INVITE_CLOSED, FRIEND_INVITE_GUIDE, FRIEND_INVITE_TITLE, friendJoinPath } from '@/lib/friends/invite'
import { needsProfileOnboarding, PROFILE_ONBOARDING_PATH } from '@/lib/profile/onboarding-gate'
import { fetchFriendInvite } from '@/lib/queries/friends'
import { fetchViewerProfile } from '@/lib/queries/users'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: '친구 초대', robots: { index: false, follow: false } }

const CARD_WIDTH = 'mx-auto w-full max-w-xl space-y-5'

type Props = { params: Promise<{ token: string }> }

/**
 * 친구 초대 링크(0158) — **로그인한 회원만 연다**(비로그인은 미들웨어가 로그인으로 보내고, 마치면 이 주소로 돌아온다).
 * 보이는 것은 링크 주인의 사진과 이름(「닉네임(김*수)」)뿐이다. [친구 맺기]를 누르면 요청 · 승인 없이 바로 서로 친구가 되고 친구 화면으로 간다.
 *   · 내 링크 · 이미 친구: 한 줄 안내와 돌아갈 곳
 *   · 프로필을 아직 완성하지 않은 소셜 가입자: 완성 화면으로(`next`를 싣고) — 완성 뒤 여기로 돌아온다
 * 없는 · 꺼진 · 다시 만들어진 링크와 탈퇴 · 차단한 사이는 가르지 않고 「초대 링크를 열 수 없습니다」.
 */
export default async function FriendJoinPage({ params }: Props) {
    const { token } = await params
    const back = friendJoinPath(token)
    const user = await getViewer()
    if (!user) redirect(`/login?next=${encodeURIComponent(back)}`)
    const [profile, invite] = await Promise.all([fetchViewerProfile(user.id), fetchFriendInvite(token)])
    if (needsProfileOnboarding(profile)) redirect(`${PROFILE_ONBOARDING_PATH}?next=${encodeURIComponent(back)}`)

    if (!invite) {
        return (
            <div className={CARD_WIDTH}>
                <PageHeader title={FRIEND_INVITE_CLOSED.title} description={FRIEND_INVITE_CLOSED.description} />
                <ActionButton href={FRIENDS_PATH} size="lg">친구 화면으로</ActionButton>
            </div>
        )
    }

    return (
        <div className={CARD_WIDTH}>
            <PageHeader eyebrow="친구 초대" title={FRIEND_INVITE_TITLE[invite.state]} />
            <section aria-label="친구 초대" className={cn(CARD_BASE, 'space-y-4 p-5')}>
                <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar name={invite.label} nickname={invite.nickname} image={invite.profileImage} userId={invite.userId} size="lg" />
                    <p className={cn(TYPO.h4, 'min-w-0 break-keep wrap-anywhere')}>{invite.label}</p>
                </div>
                <p className={cn(TYPO.body2, 'break-keep')}>{FRIEND_INVITE_GUIDE[invite.state]}</p>
                {invite.state === 'open' ? <FriendInviteAccept token={token} /> : (
                    <div className="flex flex-wrap gap-2">
                        <ActionButton href={FRIENDS_PATH} size="lg" variant="solid">친구 화면으로</ActionButton>
                        {invite.state === 'friends' && <ActionButton href={`/profile/${invite.userId}`} size="lg">통계 보기</ActionButton>}
                    </div>
                )}
            </section>
        </div>
    )
}
