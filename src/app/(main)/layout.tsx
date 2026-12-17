import { Toaster } from '@/components/common/toaster'
import { redirect } from 'next/navigation'

import { ExitBackGuard } from '@/components/common/exit-back-guard'
import { Header } from '@/components/common/header'
import { MobileTabBar } from '@/components/common/mobile-tab-bar'
import { Sidebar } from '@/components/common/sidebar'
import { NavigationFeedbackProvider, NavigationProgress } from '@/components/common/navigation-feedback'
import { SidebarProvider } from '@/components/common/sidebar-context'
import { formatCourt } from '@/lib/matches/court'
import { displayMatchTitle } from '@/lib/matches/title'
import { formatMatchWhen } from '@/lib/matches/when'
import { needsProfileOnboarding, PROFILE_ONBOARDING_PATH } from '@/lib/profile/onboarding-gate'
import { fetchMyLiveMatch } from '@/lib/queries/matches'
import { fetchHasUnreadMessages } from '@/lib/queries/messages'
import { fetchNotificationInbox } from '@/lib/queries/notifications'
import { readPushDevice } from '@/lib/notifications/push-device'
import { PushSync } from '@/components/pwa/push-sync'
import { getViewer } from '@/lib/auth/viewer'
import { createClient } from '@/lib/supabase/server'

/**
 * 로그인 후 셸 — PC는 사이드바, 모바일은 하단 탭(같은 메뉴, `lib/nav-items.ts`).
 *
 * 프로필 완성 게이트가 여기 산다: 소셜 가입자는 테니스 정보(성별·주력손·NTRP) 없이 계정이 생기므로 (main)의 어느
 * 화면이든 들어오면 `/onboarding/profile`로 보낸다(그 페이지는 (main) 밖이라 루프가 없다). 헤더용 프로필 조회에
 * `ntrp` 한 컬럼만 더 실어 게이트가 쿼리를 늘리지 않는다.
 *
 * /guide는 보호 라우트가 아니라 비로그인도 이 레이아웃으로 들어온다 — 그때는 메뉴가 비고 탭이 없다.
 * /terms·/privacy는 여기 없다(`(legal)` 그룹, 12-01) — 게이트에 걸린 소셜 가입자도 동의 전에 읽을 수 있어야 한다.
 *
 * **지금 치는 매칭**을 여기서 한 번 읽는다(12-15) — 하단 탭 가운데 시트가 「현재 진행 중인 매칭 기록」을 띄울지 정하려면 셸이 알아야 하고,
 * 그 판정은 `/record`와 같은 함수 하나(`fetchMyLiveMatch` → `pickLiveMatch`)다. 헤더·탭에 쓰는 다른 조회와 나란히 한 번에 던진다.
 *
 * 뒤로가기 가드(`ExitBackGuard`, 12-15)도 여기 산다 — 로그인한 사람의 화면에서만, 탭의 뿌리에서만 뒤로가기를 붙잡는다.
 */
export default async function MainLayout({ children }: { children: React.ReactNode }) {
    const user = await getViewer()
    // 헤더용 내 행도 같은 묶음에 — 따로 기다리면 왕복이 한 단계 늘어난다(12-17)
    const [inbox, unreadMessages, pushDevice, liveMatch, profile] = user
        ? await Promise.all([fetchNotificationInbox(user.id), fetchHasUnreadMessages(), readPushDevice(user.id), fetchMyLiveMatch(user.id), fetchShellProfile(user.id)])
        : [null, false, null, null, null]

    let userDisplay: { id: string; name: string; nickname: string; role: string; profileImage: string | null } | null = null
    if (user) {
        if (needsProfileOnboarding(profile)) redirect(PROFILE_ONBOARDING_PATH)
        if (profile) {
            userDisplay = { id: user.id, name: profile.name, nickname: profile.nickname, role: profile.role, profileImage: profile.profile_image }
        }
    }

    return (
        <NavigationFeedbackProvider>
            <SidebarProvider>
                {/* 누르는 즉시 반응(12-17) — 다음 화면을 기다리는 동안 맨 위 진행 막대, 같은 링크 연타는 무시(navigation-feedback.tsx) */}
                <NavigationProgress />
                {/*
                  * 스크롤은 <main> 하나만 한다 — 문서(페이지 전체)는 스크롤되지 않는다. 그래서 두 가지를 지킨다:
                  *  ① <main>은 `relative` — 없으면 안의 `sr-only`(position: absolute)가 <body>를 기준으로 잡혀 스크롤된 깊이만큼
                  *     문서 높이를 늘리고, 페이지 전체가 스크롤되어 헤더(햄버거)가 화면 밖으로 밀린다(12-01, 폴드 커버 화면에서 발견).
                  *  ② 하단 탭은 `fixed`가 아니라 이 세로 틀의 마지막 칸 — 브라우저 툴바·뷰포트 계산과 무관하게 늘 바닥에 붙고,
                  *     본문에 탭 높이만큼 여백을 손으로 맞출 필요가 없다(가운데 원이 솟는 만큼만 `pb-7`).
                  */}
                {/* 키보드로 메뉴 14칸을 건너 본문으로(RS-8) — 포커스를 받을 때만 보인다 */}
                <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-body2 focus:font-medium focus:text-foreground">본문으로 건너뛰기</a>
                <div className="flex h-dvh overflow-hidden bg-background">
                    <Sidebar userId={user?.id ?? null} />
                    <div className="flex flex-col flex-1 min-w-0">
                        <Header userDisplay={userDisplay} userId={user?.id ?? null} inbox={inbox} unreadMessages={unreadMessages} />
                        {/* 스크롤 막대 자리를 늘 비워 둔다 — 짧아서 스크롤이 없는 화면(매칭 리스트)만 15px 넓어져 페이지를 오갈 때 본문이 흔들렸다(12-10) */}
                        <main id="main-content" tabIndex={-1} className={user ? 'relative flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable] p-4 pb-7 outline-none md:p-6' : 'relative flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable] p-4 outline-none md:p-6'}>
                            {children}
                        </main>
                        {user && (
                            <MobileTabBar
                                userId={user.id}
                                liveMatch={liveMatch
                                    ? { title: displayMatchTitle(liveMatch), when: [formatMatchWhen(liveMatch), formatCourt(liveMatch.courtName, liveMatch.courtNo)].filter(Boolean).join(' · ') }
                                    : null}
                            />
                        )}
                    </div>
                </div>
                <Toaster />
                {user && <ExitBackGuard userId={user.id} />}
                {/* 이 기기에서 휴대폰 알림을 켠 회원만 — 구독이 아직 살아 있는지 앱을 열 때 한 번 맞춘다 */}
                {user && pushDevice && process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && <PushSync userId={user.id} />}
            </SidebarProvider>
        </NavigationFeedbackProvider>
    )
}

/** 헤더의 내 이름·사진·역할 + 프로필 완성 게이트가 보는 `ntrp` 한 컬럼 */
async function fetchShellProfile(userId: string) {
    const supabase = await createClient()
    const { data } = await supabase.from('users').select('name, nickname, role, profile_image, ntrp').eq('id', userId).single()
    return data
}
