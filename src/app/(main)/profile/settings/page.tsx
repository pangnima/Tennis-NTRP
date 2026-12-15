import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { fetchBlockedMembers } from '@/lib/queries/blocks'
import { ProfileSettingsForm } from '@/components/profile/profile-settings-form'
import { AccountLoginCard } from '@/components/profile/account-login-card'
import { BlockedMembersCard } from '@/components/profile/blocked-members-card'
import { MessagePolicyCard } from '@/components/profile/message-policy-card'
import { PushDeviceCard } from '@/components/profile/push-device-card'
import { InstallAppCard } from '@/components/profile/install-app-card'
import { readPushDevice } from '@/lib/notifications/push-device'
import { PayoutAccountCard } from '@/components/profile/payout-account-card'
import { PasswordChangeForm } from '@/components/profile/password-change-form'
import { SocialAccountNotice } from '@/components/profile/social-account-notice'
import { hasPasswordIdentity, PASSWORD_PROVIDER, socialProviderLabel } from '@/lib/auth/account-providers'
import { logoutAction } from '@/lib/actions/auth'
import { DeleteAccountButton } from '@/components/profile/delete-account-button'
import { ActionButton } from '@/components/common/action-button'
import { LogoutButton } from '@/components/common/logout-button'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { NAV_LABEL } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

export const metadata = { title: NAV_LABEL.settings }

/** 휴대폰 알림(웹 푸시)을 켤 수 있는 배포인가 — 공개 키는 빌드 때 박힌다(가이드 화면과 같은 판정). 없으면 설명에서도 알림·앱 설치를 말하지 않는다 */
const PUSH = Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY)
const DESCRIPTION = `닉네임, 휴대폰 번호, 주력 라켓, 프로필 사진, 통계 공개 여부, 정산 계좌, ${PUSH ? '이 기기 알림, 앱 설치, ' : ''}쪽지 받기를 수정하고 로그인 정보를 확인합니다.`

export default async function ProfileSettingsPage() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    // 연락처·아이디는 컬럼 권한으로 가려져 있어(0110) 본인 것도 RPC로 읽는다
    const [{ data: row }, { data: account }, { data: payout }, blockedMembers, pushDevice] = await Promise.all([
        supabase
            .from('users')
            .select('name, nickname, gender, dominant_hand, tennis_start_date, ntrp, racket_brand, racket_model, profile_image, stats_hidden, message_policy, role')
            .eq('id', user.id)
            .single(),
        supabase.rpc('get_my_account').maybeSingle(),
        // 정산 계좌(0120) — 정책 0개 테이블이라 본인 것도 RPC로만 읽는다
        supabase.rpc('get_my_payout_account').maybeSingle(),
        fetchBlockedMembers(),
        readPushDevice(user.id),
    ])

    if (!row) redirect('/login')
    const data = { ...row, phone: account?.phone ?? null }

    const signals = { identities: user.identities, providers: user.app_metadata?.providers }
    // 비밀번호로 로그인하는 계정인가 — 이메일·비밀번호 변경이 여기에 달렸다(판정은 이미 받아 둔 user에서, 쿼리 0 추가)
    const hasPassword = hasPasswordIdentity(signals)
    const providerLabel = socialProviderLabel(signals)

    return (
        <PageContainer>
            {/* 폼 화면은 매칭 만들기와 같은 폭(max-w-2xl) — 전폭이면 입력 칸이 한 줄에 늘어져 읽기 어렵다 */}
            <PageHeader
                className="mx-auto w-full max-w-2xl"
                title="내 정보 수정"
                description={DESCRIPTION}
            />
            <div className="mx-auto w-full max-w-2xl space-y-6">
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
                <ProfileSettingsForm initialProfile={data} userId={user.id} />
                <PayoutAccountCard initial={payout ? { bank: payout.bank, accountNumber: payout.account_number, holder: payout.holder } : null} />
                {/* 휴대폰 알림(PWA 2단계) — 공개 키가 없는 배포(출시 전 Production)에는 카드가 없다 */}
                {process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && <PushDeviceCard initialOn={pushDevice !== null} />}
                {/* 앱 설치(12-15) — 설치할 수 있는 기기·아이폰 사파리에만 카드가 선다(판정은 클라이언트) */}
                <InstallAppCard />
                <MessagePolicyCard initialOpen={data.message_policy !== 'none'} />
                <BlockedMembersCard members={blockedMembers} />
                <AccountLoginCard
                    loginId={account?.login_id ?? null} email={account?.email ?? user.email ?? null}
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
                {/* 탈퇴의 비밀번호 확인은 identity에 `email`이 **있을 때만** — 모르면 묻지 않는다(소셜 계정이 탈퇴하지 못하면 안 된다) */}
                <DeleteAccountButton hasPassword={(user.identities ?? []).some((i) => i.provider === PASSWORD_PROVIDER)} />
            </div>
        </PageContainer>
    )
}
