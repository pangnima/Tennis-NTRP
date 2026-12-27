import { fetchBlockedMembers } from '@/lib/queries/blocks'
import { ProfileSettingsForm } from '@/components/profile/profile-settings-form'
import { AccountLoginCard } from '@/components/profile/account-login-card'
import { BlockedMembersCard } from '@/components/profile/blocked-members-card'
import { MessagePolicyCard } from '@/components/profile/message-policy-card'
import { PushDeviceCard } from '@/components/profile/push-device-card'
import { NotificationPrefsCard } from '@/components/profile/notification-prefs-card'
import { InstallAppCard } from '@/components/profile/install-app-card'
import { readPushDevice } from '@/lib/notifications/push-device'
import { fetchMyPushMutedGroups } from '@/lib/queries/notifications'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { PayoutAccountCard } from '@/components/profile/payout-account-card'
import { RacketSummaryCard } from '@/components/profile/racket-summary-card'
import { fetchRackets } from '@/lib/queries/rackets'
import { FriendsSummaryCard } from '@/components/friends/friends-summary-card'
import { FriendPolicyCard } from '@/components/friends/friend-policy-card'
import { fetchFriendIds, fetchReceivedRequestCount } from '@/lib/queries/friends'
import { PasswordChangeForm } from '@/components/profile/password-change-form'
import { SocialAccountNotice } from '@/components/profile/social-account-notice'
import { hasPasswordIdentity, PASSWORD_PROVIDER, socialProviderLabel } from '@/lib/auth/account-providers'
import { DeleteAccountButton } from '@/components/profile/delete-account-button'
import { ActionButton } from '@/components/common/action-button'
import { LogoutButton } from '@/components/common/logout-button'
import { logoutAction } from '@/lib/actions/auth'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import type { ViewerAccount } from '@/lib/auth/viewer'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'

/**
 * 내 정보의 본문 카드들 — **제목이 먼저 뜨고 이것이 도착하는 대로** 채워진다(12-17 스트리밍).
 * 조회 여덟(내 행 · 계정 · 정산 계좌 · 차단한 회원 · 이 기기 알림 · 내 라켓 · 친구 · 받을 알림)을 한 물결에 받는다.
 * 로그인 정보(이메일·연결된 로그인)의 재료는 토큰에서 온 `viewer`다 — Auth 서버 왕복이 없다(`getViewerAccount`).
 */
export async function ProfileSettingsBody({ viewer }: { viewer: ViewerAccount }) {
    const supabase = await createClient()
    // 연락처·아이디는 컬럼 권한으로 가려져 있어(0110) 본인 것도 RPC로 읽는다
    const [{ data: row }, { data: account }, { data: payout }, { data: payLink }, blockedMembers, pushDevice, { rackets }, friendIds, receivedCount, mutedGroups] = await Promise.all([
        supabase
            .from('users')
            .select('name, nickname, gender, dominant_hand, tennis_start_date, ntrp, racket_brand, racket_model, profile_image, stats_hidden, message_policy, friend_policy, role')
            .eq('id', viewer.id)
            .single(),
        supabase.rpc('get_my_account').maybeSingle(),
        // 정산 계좌(0120) — 정책 0개 테이블이라 본인 것도 RPC로만 읽는다
        supabase.rpc('get_my_payout_account').maybeSingle(),
        // 송금 링크(0140) — 계좌와 같은 행의 선택 칸. 본인 것만 돌아온다
        supabase.rpc('get_my_pay_link'),
        fetchBlockedMembers(),
        readPushDevice(viewer.id),
        // 내 라켓(0143) — 카드는 주력 라켓과 줄을 간 날만 말한다
        fetchRackets(),
        // 친구(0144) — 카드는 수만 말한다
        fetchFriendIds(viewer.id),
        fetchReceivedRequestCount(viewer.id),
        // 받을 알림(0162) — 끈 묶음. 그 칸은 본인도 테이블에서 못 읽어 RPC로 받는다
        fetchMyPushMutedGroups(),
    ])
    if (!row) return null
    const data = { ...row, phone: account?.phone ?? null }

    // 비밀번호로 로그인하는 계정인가 — 이메일·비밀번호 변경이 여기에 달렸다(판정은 토큰의 providers에서, 쿼리 0 추가)
    const signals = { providers: viewer.providers }
    const hasPassword = hasPasswordIdentity(signals)
    const providerLabel = socialProviderLabel(signals)
    // 탈퇴의 비밀번호 확인은 비밀번호 identity가 **있을 때만** — 모르면 묻지 않는다(소셜 계정이 탈퇴하지 못하면 안 된다)
    const passwordIdentity = viewer.providers.includes(PASSWORD_PROVIDER)

    return (
        <>
            {/* 관리자 화면은 메뉴에 없다 — 관리자에게만 여기 한 줄(PC·모바일 모두 헤더의 아바타가 이 화면으로 온다) */}
            {data.role === 'admin' && (
                <div className={cn(CARD_BASE, 'flex items-center justify-between gap-3 p-5 sm:p-6')}>
                    <div>
                        <h2 className={TYPO.h4}>관리자</h2>
                        <p className={cn(TYPO.caption, 'mt-1 break-keep')}>코트명을 정식 명칭으로 합치고, 신고된 글·댓글·쪽지를 처리합니다.</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-2">
                        <ActionButton href="/admin/courts" size="sm">코트명 정리</ActionButton>
                        <ActionButton href="/admin/reports" size="sm">신고 관리</ActionButton>
                    </div>
                </div>
            )}
            {/* 내 라켓 · 스트링은 맨 위에(12-24 실기기 — 긴 프로필 폼과 정산 계좌 아래에 묻혀 찾지 못했다) */}
            <RacketSummaryCard rackets={rackets} />
            <FriendsSummaryCard friendCount={friendIds.size} receivedCount={receivedCount} />
            <ProfileSettingsForm initialProfile={data} userId={viewer.id} />
            <PayoutAccountCard initial={payout ? { bank: payout.bank, accountNumber: payout.account_number, holder: payout.holder, payLink: payLink ?? '' } : null} />
            {/* 휴대폰 알림(PWA 2단계) — 공개 키가 없는 배포(출시 전 Production)에는 카드가 없다 */}
            {process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && <PushDeviceCard initialOn={pushDevice !== null} />}
            {/* 받을 알림(0162) — 휴대폰 알림을 묶음마다 끈다. 계정의 설정이라 이 기기가 꺼져 있어도 선다(다른 기기에 적용된다) */}
            {process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && <NotificationPrefsCard initialMuted={mutedGroups} clubsOpen={CLUBS_OPEN} />}
            {/* 앱 설치(12-15) — 설치할 수 있는 기기·아이폰 사파리에만 카드가 선다(판정은 클라이언트) */}
            <InstallAppCard />
            <MessagePolicyCard initialOpen={data.message_policy !== 'none'} />
            <FriendPolicyCard initialOpen={data.friend_policy !== 'none'} />
            <BlockedMembersCard members={blockedMembers} />
            <AccountLoginCard
                loginId={account?.login_id ?? null} email={account?.email ?? viewer.email ?? null}
                hasPassword={hasPassword} providerLabel={providerLabel}
            />
            {/* 비밀번호가 없는 계정에는 폼 대신 이유를 말한다 */}
            {hasPassword
                ? <PasswordChangeForm />
                : <SocialAccountNotice providerLabel={providerLabel ?? '소셜'} />}
            {/* 로그아웃 — 모바일은 「내 정보」 탭이 이 화면이라 여기 있어야 찾는다(서랍 맨 아래에만 있었다) */}
            <form action={logoutAction} className={cn(CARD_BASE, 'flex items-center justify-between gap-3 p-5 sm:p-6')}>
                <div>
                    <h2 className={TYPO.h4}>로그아웃</h2>
                    <p className={cn(TYPO.caption, 'mt-1 break-keep')}>이 기기에서 로그아웃합니다.</p>
                </div>
                <LogoutButton />
            </form>
            <DeleteAccountButton hasPassword={passwordIdentity} />
        </>
    )
}

/** 본문이 도착하기 전의 자리 — 제목이 먼저 서고 카드 자리만 회색으로(짧게) */
export function ProfileSettingsSkeleton() {
    return (
        <div className="animate-pulse space-y-6" aria-hidden>
            {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-3 rounded-xl border border-border p-5 sm:p-6">
                    <div className="h-5 w-28 rounded-md bg-muted" />
                    <div className="h-10 rounded-md bg-muted" />
                    <div className="h-10 rounded-md bg-muted" />
                </div>
            ))}
        </div>
    )
}
