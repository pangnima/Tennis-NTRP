import { Suspense } from 'react'

import { Toaster } from '@/components/common/toaster'
import { redirect } from 'next/navigation'

import { ExitBackGuard } from '@/components/common/exit-back-guard'
import { Header } from '@/components/common/header'
import { MobileTabBar } from '@/components/common/mobile-tab-bar'
import { Sidebar } from '@/components/common/sidebar'
import { NavigationFeedbackProvider, NavigationProgress } from '@/components/common/navigation-feedback'
import { ShellHeader } from '@/components/common/shell-header'
import { ShellTabBar } from '@/components/common/shell-tab-bar'
import { SidebarProvider } from '@/components/common/sidebar-context'
import { needsProfileOnboarding, PROFILE_ONBOARDING_PATH } from '@/lib/profile/onboarding-gate'
import { readPushDevice } from '@/lib/notifications/push-device'
import { PushSync } from '@/components/pwa/push-sync'
import { getViewer } from '@/lib/auth/viewer'
import { createClient } from '@/lib/supabase/server'

/**
 * 로그인 후 셸 — PC는 사이드바, 모바일은 하단 탭(같은 메뉴, `lib/nav-items.ts`).
 *
 * **셸은 먼저 뜨고, 늦게 오는 것들은 `<Suspense>` 안에서 채운다**(12-17 2차 — 첫 진입 하얀 화면 제거).
 * 예전에는 로그인 확인 뒤 다섯 조회(알림 받은편지함 · 안 읽은 쪽지 · 이 기기 알림 · 지금 치는 매칭 · 내 프로필)를
 * 한꺼번에 기다린 뒤에야 첫 글자를 보냈다 — 서버가 1~3초 멈춘 것처럼 보였고, 그 시간은 다음 화면을 그리는
 * 일과 무관한 조회들이 앞을 막은 것이었다. 지금 이 렌더이 기다리는 것은 둘뿐이다:
 *   ① `getViewer` — 서명 검증이라 네트워크가 없다(`lib/auth/viewer.ts`)
 *   ② 프로필 한 행 — 아바타·이름과 **프로필 완성 게이트**(`ntrp`)가 이 값으로 정해진다. 게이트를 스트리밍 뒤로
 *      미루면 소셜 가입자에게 셸이 먼저 보였다가 화면이 통째로 바뀐다(리다이렉트는 스트리밍이 시작된 뒤에 못 한다).
 * 그 뒤 헤더의 종·쪽지 점(`ShellHeader`), 하단 탭의 「지금 치는 매칭」(`ShellTabBar`)은 도착하는 대로 채워진다.
 * 본문(`children`)은 원래 `loading.tsx` 경계 안이라 셸이 뜨는 즉시 스켈레톤이 함께 나간다.
 *
 * 프로필 완성 게이트가 여기 사는 까닭: 소셜 가입자는 테니스 정보(성별·주력손·NTRP) 없이 계정이 생기므로 (main)의
 * 어느 화면이든 들어오면 `/onboarding/profile`로 보낸다(그 페이지는 (main) 밖이라 루프가 없다).
 *
 * `/terms`·`/privacy`·`/guide`는 여기 없다(`(legal)` 그룹 — 쿠키를 읽지 않아 정적 프리렌더·CDN 캐시가 된다).
 * 12-17에 `/guide`가 이 레이아웃에서 빠졌다: 비로그인도 열리는 유일한 화면이었지만, 그 하나 때문에 가이드가
 * 매 요청 서버 렌더(미들웨어 + 함수)를 타고 콜드 스타트에 2.4초가 걸렸다(`docs/perf/navigation-latency.md`).
 *
 * **지금 치는 매칭**의 판정은 `/record`와 같은 함수 하나(`fetchMyLiveMatch` → `pickLiveMatch`) — 하단 탭 가운데
 * 시트가 「현재 진행 중인 매칭 기록」을 띄울지 정하는 값이다(12-15).
 * 뒤로가기 가드(`ExitBackGuard`, 12-15)도 여기 산다 — 로그인한 사람의 화면에서만, 탭의 뿌리에서만 뒤로가기를 붙잡는다.
 */
export default async function MainLayout({ children }: { children: React.ReactNode }) {
    const user = await getViewer()
    // 게이트·아바타가 이 한 행으로 정해진다 — 헤더 신원과 함께 읽어 왕복을 한 번으로 둔다
    const profile = user ? await fetchShellProfile(user.id) : null
    if (user && needsProfileOnboarding(profile)) redirect(PROFILE_ONBOARDING_PATH)

    const userDisplay = user && profile
        ? { id: user.id, name: profile.name, nickname: profile.nickname, role: profile.role, profileImage: profile.profile_image }
        : null
    // 이 기기 알림 구독은 쿠키에서만 읽는다(네트워크 0) — 기다릴 것이 없다
    const pushDevice = user ? await readPushDevice(user.id) : null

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
                        {user ? (
                            <Suspense fallback={<Header userDisplay={userDisplay} userId={user.id} />}>
                                <ShellHeader userId={user.id} userDisplay={userDisplay} />
                            </Suspense>
                        ) : (
                            <Header userDisplay={null} userId={null} />
                        )}
                        {/* 스크롤 막대 자리를 늘 비워 둔다 — 짧아서 스크롤이 없는 화면(매칭 리스트)만 15px 넓어져 페이지를 오갈 때 본문이 흔들렸다(12-10) */}
                        <main id="main-content" tabIndex={-1} className={user ? 'relative flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable] p-4 pb-7 outline-none md:p-6' : 'relative flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable] p-4 outline-none md:p-6'}>
                            {children}
                        </main>
                        {user && (
                            <Suspense fallback={<MobileTabBar userId={user.id} liveMatch={null} />}>
                                <ShellTabBar userId={user.id} />
                            </Suspense>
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
