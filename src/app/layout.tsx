import type { Metadata, Viewport } from 'next'
import './globals.css'
// Pretendard dynamic subset(12-16) — 통짜 2,010KB를 unicode-range 92조각으로 나눈 공식 배포본.
// 화면에 나온 글자에 걸린 조각만 받는다. `--font-pretendard`는 globals.css가 'Pretendard Variable'로 잇는다.
import './fonts/pretendard-dynamic-subset.css'
import { AppSplash } from '@/components/pwa/app-splash'
import { PerfProbe } from '@/components/pwa/perf-probe'
import { ServiceWorkerRegister } from '@/components/pwa/service-worker-register'
import { ThemeColorSync } from '@/components/theme/theme-color-sync'
import { ThemeProvider } from '@/components/theme/theme-provider'
import { DEFAULT_SITE_URL } from '@/lib/site-url'

export const metadata: Metadata = {
    // 배포 도메인. NEXT_PUBLIC_SITE_URL 미설정/빈 값이면 기본 도메인으로 폴백.
    // (|| 사용: .env.local에 빈 문자열로 존재해도 안전하게 폴백)
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL),
    title: {
        default: 'ntrp.me — 테니스 매칭·경기 기록',
        template: '%s · ntrp.me',
    },
    description: '친 게임의 스코어를 적으면 상대와 결과에 맞춰 내 NTRP가 게임마다 조정되고, 승률·강약점·랭킹이 쌓이는 테니스 기록 서비스',
    // 정본 주소(canonical)는 여기 두지 않는다(12-16) — 두면 로그인·가입·초대처럼 제 값이 없는 **모든 화면**이 「/」을 물려받아
    // 「이 화면의 정본은 랜딩」이라고 말하게 된다. 검색에 서는 공개 화면 다섯(`/`·`/guide`·`/bracket`·`/terms`·`/privacy`)이 제 metadata에 제 주소를 적는다
    // (`metadataBase`가 배포 도메인이라 프리뷰 주소 `*.vercel.app`으로 갈라지지 않는다).
    // 홈 화면에서 앱처럼 열린다(PWA 1단계). 매니페스트는 app/manifest.ts가 만들고 Next가 자동으로 링크한다.
    applicationName: 'ntrp.me',
    appleWebApp: {
        capable: true,
        title: 'ntrp.me',
        statusBarStyle: 'default',
    },
    openGraph: {
        // images는 src/app/opengraph-image.tsx(파일 컨벤션)가 자동 주입한다.
        siteName: 'ntrp.me',
        title: 'ntrp.me — 테니스 매칭·경기 기록',
        description: '친 게임의 스코어를 적으면 상대와 결과에 맞춰 내 NTRP가 게임마다 조정되고, 승률·강약점·랭킹이 쌓이는 테니스 기록 서비스',
        url: '/',
        locale: 'ko_KR',
        type: 'website',
    },
    twitter: {
        // twitter:image는 og:image로 폴백된다. 카카오/슬랙/페북은 og:image 사용.
        card: 'summary_large_image',
        title: 'ntrp.me — 테니스 매칭·경기 기록',
        description: '친 게임의 스코어를 적으면 상대와 결과에 맞춰 내 NTRP가 게임마다 조정되고, 승률·강약점·랭킹이 쌓이는 테니스 기록 서비스',
    },
}

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    // 화면은 기기 폭보다 넓어지지 않는다(12-24 실기기 — 확대는 그대로 된다, 막는 것은 축소뿐). 이 값이 없으면 휴대폰은 화면 밖으로 나간
    // 요소에 맞춰 화면을 넓힌다: 셀렉트 팝업이 다시 열릴 때 한 프레임 밖으로 나가자 셸(`fixed inset-0`)이 360 → 818px로 넓어졌고,
    // 팝업은 넓어진 칸 폭을 따라가 서로를 밀었다(라켓 폼의 「스트링 종류」를 다시 고르면 화면이 깨진다는 신고)
    minimumScale: 1,
    // 노치/홈 인디케이터 영역까지 활용 + safe-area-inset env() 값 활성화
    viewportFit: 'cover',
    //
    // 모바일 브라우저 크롬 색 — 기본 테마(다크)의 --background와 같은 값(globals.css L1 `--palette-ink-950`).
    // `prefers-color-scheme`로 라이트·다크를 가르지 않는다: 이 앱의 테마는 OS가 아니라 사용자가 고르는 것이라
    // (ThemeProvider defaultTheme="dark" + [라이트 모드] 버튼) 라이트 OS + 다크 앱에서 상단 바만 밝게 떴다(12-14 QA).
    // 사용자가 테마를 바꾸면 `ThemeColorSync`가 --background를 다시 읽어 맞춘다.
    themeColor: '#0b120f',
}

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    return (
        <html
            lang="ko"
            suppressHydrationWarning
            className="h-full antialiased"
        >
            <body className="min-h-full bg-background">
                {/* 맨 앞 — 본문보다 먼저 파싱돼 첫 그림부터 덮고, CSS만으로 걷힌다(12-23, lib/pwa/splash.ts) */}
                <AppSplash />
                <ThemeProvider attribute="class" defaultTheme="dark" disableTransitionOnChange>
                    {children}
                    <ThemeColorSync />
                    <ServiceWorkerRegister />
                    {/* 실기기 속도 진단 — 주소에 `?perf=1`을 붙여 연 기기에서만 숫자 판을 띄운다(그 밖에는 아무것도 하지 않는다) */}
                    <PerfProbe />
                </ThemeProvider>
            </body>
        </html>
    )
}
