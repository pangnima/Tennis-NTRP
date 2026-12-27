import { Suspense } from 'react'
import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { SessionEnded } from '@/components/common/session-ended'
import { ProfileSettingsBody, ProfileSettingsSkeleton } from '@/components/profile/profile-settings-body'
import { getVerifiedViewer, getViewerAccount } from '@/lib/auth/viewer'
import { NAV_LABEL } from '@/lib/nav-items'

export const metadata = { title: NAV_LABEL.settings }

/** 휴대폰 알림(웹 푸시)을 켤 수 있는 배포인가 — 공개 키는 빌드 때 박힌다(가이드 화면과 같은 판정). 없으면 설명에서도 알림·앱 설치를 말하지 않는다 */
const PUSH = Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY)
const DESCRIPTION = `닉네임, 휴대폰 번호, 주력 라켓, 프로필 사진, 통계 공개 여부, 정산 계좌, ${PUSH ? '이 기기 알림, 앱 설치, ' : ''}쪽지 받기를 수정하고 로그인 정보를 확인해요.`

/**
 * 내 정보 — **제목이 먼저 뜨고 본문 카드가 스트리밍**된다(12-17 스트리밍 — `docs/perf/navigation-latency.md`).
 * 예전에는 카드 다섯의 조회(내 행 · 계정 · 정산 계좌 · 차단한 회원 · 이 기기 알림)를 다 기다린 뒤에야 첫 글자가 나갔다.
 * 로그인 정보의 재료는 토큰(`getViewerAccount`)이다 — 이 화면만 `auth.getUser()`로 Auth 서버를 한 번 더 다녀왔다.
 * 판정은 그대로다: 비밀번호(아이디) 로그인 계정인가 = 토큰의 `providers`에 `email`이 있나(`hasPasswordIdentity`).
 */
export default async function ProfileSettingsPage() {
    const viewer = await getViewerAccount()
    if (!viewer) redirect('/login')
    // 이메일 · 정산 계좌가 있는 화면이다 — Auth 서버에 한 번 더 묻는다(`getVerifiedViewer`, 12-27). 화면에 그리는 값은 여전히 토큰이다
    if (!(await getVerifiedViewer())) return <SessionEnded next="/profile/settings" />

    return (
        <PageContainer>
            {/* 폼 화면은 매칭 만들기와 같은 폭(max-w-2xl) — 전폭이면 입력 칸이 한 줄에 늘어져 읽기 어렵다 */}
            <PageHeader
                className="mx-auto w-full max-w-2xl"
                title="내 정보 수정"
                description={DESCRIPTION}
            />
            <div className="mx-auto w-full max-w-2xl space-y-6">
                <Suspense fallback={<ProfileSettingsSkeleton />}>
                    <ProfileSettingsBody viewer={viewer} />
                </Suspense>
            </div>
        </PageContainer>
    )
}
